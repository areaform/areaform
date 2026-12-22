// The sides of a Zone and what lies along and beyond each: a Wall, a neighbouring Zone, or a
// walkway (ADR-0043). Furnish places by it; a stand's open sides start from it, in 2D and in 3D,
// so the three never disagree about where a booth opens. Pure.
import { boundingBox, locateInShape, ringCentre, signedArea, type Box } from './geometry.ts';
import { resolveOpening, wallSegments } from './queries.ts';
import {
    walksThrough,
    WALKWAY_CATEGORIES,
    type Level,
    type OpeningKind,
    type Vec2,
    type Zone,
} from '../model.ts';

/** One side of a Zone's outer ring. */
export interface ZoneSide {
    /** The index in `shape.outer` of the point it starts at. */
    index: number;
    a: Vec2;
    b: Vec2;
    length: number;
    /** Along the side, unit. */
    along: Vec2;
    /** Into the Zone, unit. */
    inward: Vec2;
    /**
     * What it backs onto: a Wall along at least half of it; else a neighbouring Zone, or Walls and
     * neighbours together, along at least half of it; else open to a walkway.
     */
    kind: 'wall' | 'neighbour' | 'open';
    /** How far in from the side a Wall's face stands, metres (0 without one). */
    face: number;
    /** The doors and entrances in it: how far along from `a` each is, metres, and how wide. */
    doors: { t: number; width: number; kind: OpeningKind }[];
}

/** Sides shorter than this, metres, are left out: a slip of the pen, not a side. */
const SHORTEST_SIDE = 0.05;
/**
 * How far apart a side and its neighbour may be and still touch, metres: booths drawn by hand
 * rarely meet exactly (ADR-0043).
 */
export const NEIGHBOUR_GAP = 0.15;
/** How far beyond a side each probe looks for a neighbour, metres: just past the gap. */
const PROBE = NEIGHBOUR_GAP + 0.05;
/** At most how far apart the probes along a side are, metres; at least three per side. */
const PROBE_STEP = 0.25;
/** How far a Wall may stand from a side, beyond half its thickness, and still be along it. */
const WALL_REACH = 0.2;

const dot = (p: Vec2, q: Vec2) => p[0] * q[0] + p[1] * q[1];

/** Each side of `zone`'s outer ring on `level`, with what is along it and beyond it. */
export function zoneSides(level: Level, zone: Zone): ZoneSide[] {
    const walls = wallSegments(level);
    const doors = level.openings.filter(walksThrough).flatMap((opening) => {
        const at = resolveOpening(level, opening);
        return at ? [{ position: at.position, width: opening.width, kind: opening.kind }] : [];
    });
    const neighbours = nearbyNeighbours(level, zone);

    const ring = zone.shape.outer;
    const ccw = signedArea(ring) > 0;
    return ring.flatMap((a, index): ZoneSide[] => {
        const b = ring[(index + 1) % ring.length]!;
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (length < SHORTEST_SIDE) return [];
        const along: Vec2 = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
        const inward: Vec2 = ccw ? [-along[1], along[0]] : [along[1], -along[0]];

        // The stretches of the side a Wall runs along, and where the Wall's face is.
        const walled: [number, number][] = [];
        let face = 0;
        for (const wall of walls) {
            const wallLength = Math.hypot(wall.b[0] - wall.a[0], wall.b[1] - wall.a[1]);
            if (wallLength < 1e-6) continue;
            const wallDir: Vec2 = [
                (wall.b[0] - wall.a[0]) / wallLength,
                (wall.b[1] - wall.a[1]) / wallLength,
            ];
            if (Math.abs(Math.abs(dot(wallDir, along)) - 1) > 0.004) continue; // not parallel (~5°)
            const offA = dot([wall.a[0] - a[0], wall.a[1] - a[1]], inward);
            const offB = dot([wall.b[0] - a[0], wall.b[1] - a[1]], inward);
            if (Math.max(Math.abs(offA), Math.abs(offB)) > wall.thickness / 2 + WALL_REACH)
                continue;
            const t0 = dot([wall.a[0] - a[0], wall.a[1] - a[1]], along);
            const t1 = dot([wall.b[0] - a[0], wall.b[1] - a[1]], along);
            const from = Math.max(0, Math.min(t0, t1));
            const to = Math.min(length, Math.max(t0, t1));
            if (to <= from) continue;
            walled.push([from, to]);
            face = Math.max(face, (offA + offB) / 2 + wall.thickness / 2);
        }
        const wallCover = walled.reduce((sum, [from, to]) => sum + to - from, 0);

        let kind: ZoneSide['kind'] = 'wall';
        if (wallCover < length * 0.5) {
            // Probes along the side, just beyond it: is each against a Wall or a neighbour?
            const count = Math.max(3, Math.ceil(length / PROBE_STEP));
            let closed = 0;
            for (let i = 0; i < count; i++) {
                const t = ((i + 0.5) / count) * length;
                if (walled.some(([from, to]) => t >= from && t <= to)) closed++;
                else if (backsOnto(level, neighbours, a, along, inward, t)) closed++;
            }
            kind = closed >= count * 0.5 ? 'neighbour' : 'open';
        }

        const inSide = doors.flatMap((d) => {
            const rel: Vec2 = [d.position[0] - a[0], d.position[1] - a[1]];
            const t = dot(rel, along);
            return t > -0.2 && t < length + 0.2 && Math.abs(dot(rel, inward)) < 0.4
                ? [{ t, width: d.width, kind: d.kind }]
                : [];
        });
        return [
            { index, a, b, length, along, inward, kind, face: Math.max(face, 0), doors: inSide },
        ];
    });
}

/**
 * The Zones near `zone` that count as its neighbours: not walkways, and not a Zone it lies inside
 * (the hall round a booth). Only those within reach of a probe, so a mall's thousands cost little.
 */
function nearbyNeighbours(level: Level, zone: Zone): { zone: Zone; box: Box }[] {
    const centre = ringCentre(zone.shape.outer);
    const own = boundingBox(zone.shape.outer);
    const reach: Box = {
        minX: own.minX - PROBE,
        minY: own.minY - PROBE,
        maxX: own.maxX + PROBE,
        maxY: own.maxY + PROBE,
    };
    return level.zones.flatMap((other) => {
        if (other.id === zone.id || WALKWAY_CATEGORIES.has(other.category ?? '')) return [];
        const box = boundingBox(other.shape.outer);
        if (box.maxX < reach.minX || box.minX > reach.maxX) return [];
        if (box.maxY < reach.minY || box.minY > reach.maxY) return [];
        if (locateInShape(centre, other.shape) !== 'outside') return [];
        return [{ zone: other, box }];
    });
}

/** Whether the point `t` metres along a side, just beyond it, lies in a neighbour. */
function backsOnto(
    level: Level,
    neighbours: { zone: Zone; box: Box }[],
    a: Vec2,
    along: Vec2,
    inward: Vec2,
    t: number,
): boolean {
    const probe: Vec2 = [
        a[0] + along[0] * t - inward[0] * PROBE,
        a[1] + along[1] * t - inward[1] * PROBE,
    ];
    // Beyond the building's edge with no Wall drawn: nothing to back onto.
    if (locateInShape(probe, level.outline) === 'outside') return false;
    return neighbours.some(
        ({ zone, box }) =>
            probe[0] >= box.minX &&
            probe[0] <= box.maxX &&
            probe[1] >= box.minY &&
            probe[1] <= box.maxY &&
            locateInShape(probe, zone.shape) !== 'outside',
    );
}

/** One side of a stand: a side of its Zone, and whether the stand is open there. */
export interface StandSide extends ZoneSide {
    open: boolean;
}

/**
 * The sides of `zone`'s stand (ADR-0043), or none when it has no stand: each open where it gives
 * onto a walkway, closed against a Wall or a neighbour, unless switched by hand in `stand.sides`.
 * The 2D plan reads it, and 3D and Furnish will too, so they never disagree where a booth opens.
 */
export function standSides(level: Level, zone: Zone): StandSide[] {
    if (!zone.stand) return [];
    const byHand = zone.stand.sides ?? {};
    return zoneSides(level, zone).map((side) => ({
        ...side,
        open: byHand[side.index] ?? side.kind === 'open',
    }));
}
