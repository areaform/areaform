import type { ElementRef } from '../elements.ts';
import {
    boundingBox,
    boxesOverlap,
    collinearOverlap,
    distance,
    EPSILON,
    inBox,
    locateInShape,
    overlappingBoxPairs,
    ringsOverlap,
    ringWithinShape,
    signedArea,
    type Box,
} from '../geometry/geometry.ts';
import { doorClearArea, WALKWAY_CATEGORIES, WALKWAY_OBJECT_GROUPS } from './clearance.ts';
import type { AreaformDocument, Level, PlacedObject, Shape, Vec2 } from '../model.ts';
import { exclusiveCategories, presetFor, type Preset } from '../presets.ts';
import { holesOverlap } from '../geometry/queries.ts';
import {
    MAX_OBJECTS_PER_LEVEL,
    objectRing,
    UNKNOWN_OBJECT_FOOTPRINT,
} from '../geometry/objects.ts';

/** A non-blocking problem; the Document stays valid and can always be saved. */
export type Diagnostic =
    | { code: 'outside-outline'; ref: ElementRef }
    | { code: 'opening-off-wall'; ref: ElementRef }
    | { code: 'zones-overlap'; ref: ElementRef; other: ElementRef }
    | { code: 'walls-overlap'; ref: ElementRef; other: ElementRef }
    | { code: 'hole-outside-outer'; ref: ElementRef }
    /** An Outline, Zone or Obstacle with two holes that overlap. */
    | { code: 'holes-overlap'; ref: ElementRef }
    /** A Stop that does not overlap the Stop of the same Connection on the Level below. */
    | { code: 'stop-misaligned'; ref: ElementRef; other: ElementRef }
    /** A Zone whose id holds `/`, which joins the Zones of a link inside (`?inside=`, ADR-0034). */
    | { code: 'zone-id-slash'; ref: ElementRef }
    /** An Object not wholly on the floor: past the Outline or over one of its holes (ADR-0040). */
    | { code: 'object-off-floor'; ref: ElementRef }
    /** An Object overlapping a Wall, a Stop or another Object; one that `tucks` may stand over another. */
    | { code: 'object-overlap'; ref: ElementRef; other: ElementRef }
    /** An Object in a Restricted Zone, where nothing may be placed. */
    | { code: 'object-in-restricted'; ref: ElementRef; other: ElementRef }
    /** An Object in the clear area of a door, entrance or exit (`doorClearArea`, as Furnish keeps). */
    | { code: 'object-blocks-door'; ref: ElementRef; other: ElementRef }
    /**
     * An Object, other than a plant or a small piece that may stand where people pass (`walkway`),
     * whose centre is in a walkway Zone (corridor, aisle, hall…) and in no smaller Zone inside it.
     */
    | { code: 'object-in-walkway'; ref: ElementRef; other: ElementRef }
    /** More Objects on a Level than `MAX_OBJECTS_PER_LEVEL`: likely a mistake, and heavy. */
    | { code: 'too-many-objects'; ref: ElementRef; count: number };

export interface DiagnoseOptions {
    /** The Presets to look the Space Kind up in; the built-in `defaultPresets` when absent. */
    presets?: Record<string, Preset>;
    /**
     * An Object Type's footprint, whether it `tucks` and its group, from the catalogue (`objectType` in
     * `@areaform/objects`); unknown Types, or all without it, are `UNKNOWN_OBJECT_FOOTPRINT` boxes.
     */
    objectTypes?: (type: string) => ObjectTypeInfo | undefined;
}

/** What the Problems need to know of an Object Type. */
export interface ObjectTypeInfo {
    footprint: [number, number];
    tucks?: boolean;
    /** The catalogue group; `plants` may stand in a walkway. */
    group?: string;
    /** Small enough to stand where people pass (a pile of gifts): no Problem in a walkway. */
    walkway?: boolean;
    /** How long an Object of it may be (ADR-0044); without it, its own length is ignored. */
    stretch?: { min: number; max: number };
}

/**
 * An Object's footprint: its Type's, with its own length for the width where the Type stretches,
 * kept within the Type's range (ADR-0044), as `footprintOf` in `@areaform/objects` gives it.
 */
export function objectFootprint(
    object: PlacedObject,
    info: ObjectTypeInfo | undefined,
): [number, number] {
    const [width, depth] = info?.footprint ?? UNKNOWN_OBJECT_FOOTPRINT;
    const { length } = object;
    if (length === undefined || !info?.stretch) return [width, depth];
    return [Math.min(Math.max(length, info.stretch.min), info.stretch.max), depth];
}

export function diagnose(
    doc: AreaformDocument,
    { presets, objectTypes }: DiagnoseOptions = {},
): Diagnostic[] {
    const exclusive = new Set(exclusiveCategories(presetFor(doc.kind, presets)));
    const diagnostics = doc.levels.flatMap((level) => [
        ...outsideOutline(level),
        ...openingsOffWall(level),
        ...zonesOverlap(level, exclusive),
        ...wallsOverlap(level),
        ...holesOutsideOuter(level),
        ...holesOverlapping(level),
        ...zoneIdsWithSlash(level),
        ...objectProblems(doc, level, objectTypes),
    ]);
    return [...diagnostics, ...stopsMisaligned(doc)];
}

/** Objects closer than this to touching are not an overlap: a run of shelves, a desk at a Wall. */
const OBJECT_SLACK = 0.01;

function objectProblems(
    doc: AreaformDocument,
    level: Level,
    objectTypes: DiagnoseOptions['objectTypes'],
): Diagnostic[] {
    const objects = level.objects ?? [];
    if (objects.length === 0) return [];
    const levelId = level.id;
    const ref = (id: string): ElementRef => ({ kind: 'object', id, levelId });
    const info = (type: string) => objectTypes?.(type) ?? { footprint: UNKNOWN_OBJECT_FOOTPRINT };
    const rings = objects.map((o) =>
        objectRing(o, objectFootprint(o, objectTypes?.(o.type)), OBJECT_SLACK),
    );
    const boxes = rings.map(boundingBox);
    const diagnostics: Diagnostic[] = [];

    if (objects.length > MAX_OBJECTS_PER_LEVEL)
        diagnostics.push({
            code: 'too-many-objects',
            ref: { kind: 'level', id: levelId },
            count: objects.length,
        });

    const nodes = new Map(level.wallNodes.map((n) => [n.id, n.position]));
    const walls = level.walls.flatMap((wall) => {
        const a = nodes.get(wall.a);
        const b = nodes.get(wall.b);
        return a && b ? [boxed(wall.id, segmentRing(a, b, wall.thickness))] : [];
    });
    const stops = doc.connections.flatMap((c) =>
        c.stops.filter((s) => s.levelId === levelId).map((s) => boxed(c.id, s.shape.outer)),
    );
    // Each Zone with its box, so a point is tested exactly only against the Zones it may be in.
    const zones = level.zones.map((zone) => ({ zone, box: boundingBox(zone.shape.outer) }));
    const restricted = zones.filter(({ zone }) => zone.restricted);
    const doors = level.openings.flatMap((opening) => {
        const ring = doorClearArea(level, opening);
        return ring ? [boxed(opening.id, ring)] : [];
    });
    const zonesSmallestFirst = zones
        .map((z) => ({ ...z, area: Math.abs(signedArea(z.zone.shape.outer)) }))
        .sort((x, y) => x.area - y.area);
    const holds = ({ zone, box }: { zone: Level['zones'][number]; box: Box }, p: Vec2) =>
        inBox(p, box) && locateInShape(p, zone.shape) !== 'outside';
    const outlineBox = boundingBox(level.outline.outer);

    objects.forEach((object, i) => {
        const ring = rings[i]!;
        const box = boxes[i]!;
        // Within the Outline's box costs nothing to check; the exact test only when it is.
        const offFloor =
            !inBox([box.minX, box.minY], outlineBox) ||
            !inBox([box.maxX, box.maxY], outlineBox) ||
            !ringWithinShape(ring, level.outline);
        if (offFloor) diagnostics.push({ code: 'object-off-floor', ref: ref(object.id) });
        const near = <T extends { box: Box }>(list: T[]) =>
            list.filter((other) => boxesOverlap(box, other.box));
        for (const wall of near(walls))
            if (ringsOverlap(ring, wall.ring))
                diagnostics.push({
                    code: 'object-overlap',
                    ref: ref(object.id),
                    other: { kind: 'wall', id: wall.id, levelId },
                });
        for (const stop of near(stops))
            if (ringsOverlap(ring, stop.ring))
                diagnostics.push({
                    code: 'object-overlap',
                    ref: ref(object.id),
                    other: { kind: 'stop', id: stop.id, levelId },
                });
        const zone = restricted.findLast((z) => holds(z, object.position))?.zone;
        if (zone)
            diagnostics.push({
                code: 'object-in-restricted',
                ref: ref(object.id),
                other: { kind: 'zone', id: zone.id, levelId },
            });
        for (const door of near(doors))
            if (ringsOverlap(ring, door.ring))
                diagnostics.push({
                    code: 'object-blocks-door',
                    ref: ref(object.id),
                    other: { kind: 'opening', id: door.id, levelId },
                });
        const holder = zonesSmallestFirst.find((z) => holds(z, object.position))?.zone;
        if (
            holder?.category !== undefined &&
            WALKWAY_CATEGORIES.has(holder.category) &&
            !WALKWAY_OBJECT_GROUPS.has(info(object.type).group ?? '') &&
            info(object.type).walkway !== true
        )
            diagnostics.push({
                code: 'object-in-walkway',
                ref: ref(object.id),
                other: { kind: 'zone', id: holder.id, levelId },
            });
    });

    for (const [i, j] of overlappingBoxPairs(boxes)) {
        const [a, b] = [objects[i]!, objects[j]!];
        if (info(a.type).tucks || info(b.type).tucks) continue;
        if (ringsOverlap(rings[i]!, rings[j]!))
            diagnostics.push({ code: 'object-overlap', ref: ref(a.id), other: ref(b.id) });
    }
    return diagnostics;
}

/** A ring with its id and its box, for the cheap box test before the exact one. */
function boxed(id: string, ring: Vec2[]) {
    return { id, ring, box: boundingBox(ring) };
}

/** A Wall's body on the plan: its centre line widened by its thickness. */
function segmentRing(a: Vec2, b: Vec2, thickness: number): Vec2[] {
    const length = distance(a, b) || 1;
    const nx = (-(b[1] - a[1]) / length) * (thickness / 2);
    const ny = ((b[0] - a[0]) / length) * (thickness / 2);
    return [
        [a[0] + nx, a[1] + ny],
        [a[0] - nx, a[1] - ny],
        [b[0] - nx, b[1] - ny],
        [b[0] + nx, b[1] + ny],
    ];
}

function zoneIdsWithSlash(level: Level): Diagnostic[] {
    return level.zones
        .filter((zone) => zone.id.includes('/'))
        .map((zone) => ({
            code: 'zone-id-slash',
            ref: { kind: 'zone', id: zone.id, levelId: level.id },
        }));
}

function outsideOutline(level: Level): Diagnostic[] {
    const levelId = level.id;
    const nodes = new Map(level.wallNodes.map((n) => [n.id, n.position]));
    const outside = (ref: ElementRef): Diagnostic => ({ code: 'outside-outline', ref });
    const diagnostics: Diagnostic[] = [];

    for (const wall of level.walls) {
        const a = nodes.get(wall.a);
        const b = nodes.get(wall.b);
        if (a && b && !ringWithinShape([a, b], level.outline)) {
            diagnostics.push(outside({ kind: 'wall', id: wall.id, levelId }));
        }
    }
    for (const opening of level.openings) {
        if (
            opening.host === 'free' &&
            locateInShape(opening.position, level.outline) === 'outside'
        ) {
            diagnostics.push(outside({ kind: 'opening', id: opening.id, levelId }));
        }
    }
    for (const zone of level.zones) {
        if (!ringWithinShape(zone.shape.outer, level.outline)) {
            diagnostics.push(outside({ kind: 'zone', id: zone.id, levelId }));
        }
    }
    for (const obstacle of level.obstacles) {
        if (!ringWithinShape(obstacle.shape.outer, level.outline)) {
            diagnostics.push(outside({ kind: 'obstacle', id: obstacle.id, levelId }));
        }
    }
    return diagnostics;
}

function openingsOffWall(level: Level): Diagnostic[] {
    const nodes = new Map(level.wallNodes.map((n) => [n.id, n.position]));
    const lengths = new Map(
        level.walls.map((w) => [w.id, distance(nodes.get(w.a)!, nodes.get(w.b)!)]),
    );
    return level.openings.flatMap((opening): Diagnostic[] => {
        if (opening.host !== 'wall') return [];
        const length = lengths.get(opening.wallId) ?? 0;
        const half = opening.width / 2;
        const fits = opening.offset - half >= -EPSILON && opening.offset + half <= length + EPSILON;
        return fits
            ? []
            : [
                  {
                      code: 'opening-off-wall',
                      ref: { kind: 'opening', id: opening.id, levelId: level.id },
                  },
              ];
    });
}

function zonesOverlap(level: Level, exclusive: Set<string>): Diagnostic[] {
    const zones = level.zones.filter((z) => z.category !== undefined && exclusive.has(z.category));
    const pairs = overlappingBoxPairs(zones.map((z) => boundingBox(z.shape.outer)));
    return pairs.flatMap(([i, j]): Diagnostic[] => {
        const a = zones[i]!;
        const b = zones[j]!;
        if (!ringsOverlap(a.shape.outer, b.shape.outer)) return [];
        return [
            {
                code: 'zones-overlap',
                ref: { kind: 'zone', id: a.id, levelId: level.id },
                other: { kind: 'zone', id: b.id, levelId: level.id },
            },
        ];
    });
}

function wallsOverlap(level: Level): Diagnostic[] {
    const nodes = new Map(level.wallNodes.map((n) => [n.id, n.position]));
    const segments = level.walls.map((w) => [nodes.get(w.a)!, nodes.get(w.b)!] as [Vec2, Vec2]);
    const pairs = overlappingBoxPairs(segments.map((s) => boundingBox(s)));
    return pairs.flatMap(([i, j]): Diagnostic[] => {
        const [a1, a2] = segments[i]!;
        const [b1, b2] = segments[j]!;
        if (collinearOverlap(a1, a2, b1, b2) <= EPSILON) return [];
        return [
            {
                code: 'walls-overlap',
                ref: { kind: 'wall', id: level.walls[i]!.id, levelId: level.id },
                other: { kind: 'wall', id: level.walls[j]!.id, levelId: level.id },
            },
        ];
    });
}

function holesOutsideOuter(level: Level): Diagnostic[] {
    const misplaced = (shape: Shape) =>
        (shape.holes ?? []).some((hole) => !ringWithinShape(hole, { outer: shape.outer }));
    return shapesWhere(level, misplaced).map((ref) => ({ code: 'hole-outside-outer', ref }));
}

function holesOverlapping(level: Level): Diagnostic[] {
    return shapesWhere(level, holesOverlap).map((ref) => ({ code: 'holes-overlap', ref }));
}

/** The Outline, Zones and Obstacles of a Level whose shape fails `test`. */
function shapesWhere(level: Level, test: (shape: Shape) => boolean): ElementRef[] {
    const levelId = level.id;
    return [
        ...(test(level.outline) ? [{ kind: 'level' as const, id: levelId }] : []),
        ...level.zones
            .filter((z) => test(z.shape))
            .map((z) => ({ kind: 'zone' as const, id: z.id, levelId })),
        ...level.obstacles
            .filter((o) => test(o.shape))
            .map((o) => ({ kind: 'obstacle' as const, id: o.id, levelId })),
    ];
}

function stopsMisaligned(doc: AreaformDocument): Diagnostic[] {
    const elevation = new Map(doc.levels.map((l) => [l.id, l.elevation]));
    return doc.connections.flatMap((connection) => {
        const stops = [...connection.stops].sort(
            (a, b) => (elevation.get(a.levelId) ?? 0) - (elevation.get(b.levelId) ?? 0),
        );
        return stops.slice(1).flatMap((stop, i): Diagnostic[] => {
            const below = stops[i]!;
            if (ringsOverlap(stop.shape.outer, below.shape.outer)) return [];
            return [
                {
                    code: 'stop-misaligned',
                    ref: { kind: 'stop', id: connection.id, levelId: stop.levelId },
                    other: { kind: 'stop', id: connection.id, levelId: below.levelId },
                },
            ];
        });
    });
}
