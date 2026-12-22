// Stands in 3D (ADR-0043): a booth's shell scheme stand, built from its outline as plain boxes,
// with the booths, so its fascia takes the booth's colour as drawn. Pure, like meshes.ts.
import {
    STAND_DEPTH,
    rectangle,
    standSides,
    STAND_HEIGHT,
    type Level,
    type Ring,
    type StandSide,
    type Vec2,
    type Zone,
} from '@areaform/core';
import {
    measureLabel,
    zoneLabelText,
    type LabelMeasure,
    type LabelResolver,
} from '@areaform/render-2d';
import type { FloorLabel } from './floorLabels.ts';
import { ZONE_LIFT, type MeshBuilder, type Rgba, type WallFoot } from './meshes.ts';
import { zoneBase } from './plinths.ts';

/** How thick a panel is, metres. */
export const PANEL_THICKNESS = 0.04;
/** A post's square, metres: as deep as core says a stand reaches in, what Furnish keeps clear. */
export const POST_SIZE = STAND_DEPTH;
/** How far apart posts stand along a closed side at most, metres. */
const POST_SPACING = 1.5;
/** The beam along the top of every side: its height and depth, metres. */
export const BEAM_HEIGHT = 0.05;
/** The fascia board under the beam over an open side: its height and thickness, metres. */
export const FASCIA_HEIGHT = 0.3;
const FASCIA_THICKNESS = 0.03;
/** The name on a fascia: its largest and smallest letters, and the room left at each end, metres. */
export const FASCIA_FONT = 0.24;
export const FASCIA_MIN_FONT = 0.05;
const FASCIA_MARGIN = 0.1;
/** How far in front of its fascia a name stands, metres: on its face, never inside it. */
const FASCIA_TEXT_GAP = 0.002;
/**
 * How far the panels, beams and fasciae stand back from the booth's edge, metres, behind the posts'
 * outer faces: faces never share a plane, so they never flicker.
 */
export const RECESS = 0.005;

/** The colours a stand is drawn in. */
export interface StandLook {
    panel: Rgba;
    post: Rgba;
    /** The booth's colour as drawn, for its fasciae. */
    fascia: Rgba;
    /** How the panels darken at their foot, as Walls do; none without contact shadows. */
    foot?: WallFoot;
}

/** Each stand's sides by Level, worked out once: a Level is a new object whenever it changes. */
const sidesByLevel = new WeakMap<Level, Map<string, StandSide[]>>();

function sidesOf(level: Level, zone: Zone): StandSide[] {
    let byZone = sidesByLevel.get(level);
    if (!byZone) sidesByLevel.set(level, (byZone = new Map()));
    let sides = byZone.get(zone.id);
    if (!sides) byZone.set(zone.id, (sides = standSides(level, zone)));
    return sides;
}

/** One box of a stand: what it is, its footprint, how high it reaches, and its side's anchor. */
export interface StandPart {
    kind: 'panel' | 'post' | 'beam' | 'fascia';
    shape: Ring;
    bottom: number;
    top: number;
    /** The plan point the cutaway lowers it by: its side's middle. */
    anchor: Vec2;
}

/** Where a booth's stand stands: on its plinth, or on the floor without plinths, as drawn. */
export const standBase = (zone: Zone, plinths: boolean): number =>
    zoneBase(zone, plinths) + ZONE_LIFT;

/**
 * The boxes of one stand standing on its booth (`standBase`): a beam along the top of every
 * side, a panel and posts on each closed side, a fascia over each open one, and a post at each
 * corner. Each is anchored at its side's middle, a corner post with the side that starts there,
 * so the side between the camera and the booth goes down in the cutaway as a Wall does.
 */
export function standParts(level: Level, zone: Zone, plinths: boolean): StandPart[] {
    if (!zone.stand) return [];
    const base = standBase(zone, plinths);
    const crown = base + (zone.stand.height ?? STAND_HEIGHT);
    // Posts and panels stop under the beam, which caps them.
    const under = crown - BEAM_HEIGHT;
    const sides = sidesOf(level, zone);
    const parts: StandPart[] = [];
    /** The centre of a part `depth` deep, at `t` along a side, its outer face `back` inside it. */
    const onSide = (side: StandSide, t: number, depth: number, back = 0): Vec2 => {
        const x = side.a[0] + (side.b[0] - side.a[0]) * t;
        const y = side.a[1] + (side.b[1] - side.a[1]) * t;
        const inwards = back + depth / 2;
        return [x + side.inward[0] * inwards, y + side.inward[1] * inwards];
    };
    const deep = BEAM_HEIGHT - RECESS;

    const ring = zone.shape.outer;
    sides.forEach((side, i) => {
        const anchor: Vec2 = [(side.a[0] + side.b[0]) / 2, (side.a[1] + side.b[1]) / 2];
        const add = (
            kind: StandPart['kind'],
            centre: Vec2,
            length: number,
            depth: number,
            bottom: number,
            top: number,
        ) =>
            parts.push({
                kind,
                shape: rectangle(centre, side.along, length, depth),
                bottom,
                top,
                anchor,
            });
        add('beam', onSide(side, 0.5, deep, RECESS), side.length, deep, under, crown);
        if (side.open) {
            const fascia = onSide(side, 0.5, FASCIA_THICKNESS, RECESS);
            add('fascia', fascia, side.length, FASCIA_THICKNESS, under - FASCIA_HEIGHT, under);
        } else {
            const thick = PANEL_THICKNESS - RECESS;
            add('panel', onSide(side, 0.5, thick, RECESS), side.length, thick, base, under);
            // Posts between the corners, about every 1.5 m.
            const count = Math.round(side.length / POST_SPACING);
            for (let k = 1; k < count; k++)
                add('post', onSide(side, k / count, POST_SIZE), POST_SIZE, POST_SIZE, base, under);
        }
        // The post at the corner where this side starts, inside both sides that meet there; only
        // where two sides meet: a side skipped as too short leaves the corner to its neighbours.
        const before = sides[(i + sides.length - 1) % sides.length]!;
        if (before.index !== (side.index + ring.length - 1) % ring.length) return;
        const corner: Vec2 = [
            side.a[0] + ((side.inward[0] + before.inward[0]) * POST_SIZE) / 2,
            side.a[1] + ((side.inward[1] + before.inward[1]) * POST_SIZE) / 2,
        ];
        add('post', corner, POST_SIZE, POST_SIZE, base, under);
    });
    return parts;
}

/** One stand's parts into `out`, each anchored for the cutaway, in the stand's colours. */
export function buildStand(
    level: Level,
    zone: Zone,
    plinths: boolean,
    look: StandLook,
    out: MeshBuilder,
) {
    const colours = { panel: look.panel, post: look.post, beam: look.post, fascia: look.fascia };
    for (const part of standParts(level, zone, plinths)) {
        out.anchor = part.anchor;
        const colour = colours[part.kind];
        const foot = part.kind === 'panel' ? look.foot : undefined;
        out.prism({ outer: part.shape }, part.bottom, part.top, colour, colour, undefined, foot);
    }
}

export interface FasciaLabelOptions {
    /** The names' colour: a Zone's `labelColor` wins. */
    color: string;
    measure?: LabelMeasure;
    /** A host's runtime names, as on the floor; a stand's own `fascia` text comes first. */
    labelResolver?: LabelResolver;
    /** Walk-around Zones stand on plinths (default on), their stands on top. */
    plinths?: boolean;
}

/**
 * The name on each open side of every stand on a Level (ADR-0043): the stand's `fascia` text, else
 * the booth's name as on the floor (a host's runtime name, else its label), one line in the middle
 * of the board, as large as fits between its posts; dark on the board in the booth's colour.
 */
export function buildFasciaLabels(level: Level, options: FasciaLabelOptions): FloorLabel[] {
    const measure = options.measure ?? measureLabel;
    return level.zones.flatMap((zone) => {
        if (!zone.stand) return [];
        const override = options.labelResolver?.(zone);
        const text = zone.stand.fascia ?? zoneLabelText(zone, override);
        if (!text) return [];
        const width = measure(text);
        if (!(width > 0)) return [];
        const base = standBase(zone, options.plinths !== false);
        const middle = base + (zone.stand.height ?? STAND_HEIGHT) - BEAM_HEIGHT - FASCIA_HEIGHT / 2;
        return sidesOf(level, zone).flatMap((side): FloorLabel[] => {
            if (!side.open) return [];
            const room = side.length - 2 * (POST_SIZE + FASCIA_MARGIN);
            const size = Math.min(FASCIA_FONT, room / width);
            if (size < FASCIA_MIN_FONT) return [];
            const inwards = RECESS - FASCIA_TEXT_GAP;
            const anchor: Vec2 = [(side.a[0] + side.b[0]) / 2, (side.a[1] + side.b[1]) / 2];
            const [x, y] = [
                anchor[0] + side.inward[0] * inwards,
                anchor[1] + side.inward[1] * inwards,
            ];
            return [
                {
                    id: zone.id,
                    lines: [text],
                    position: [x, middle, -y],
                    size,
                    width,
                    height: 1,
                    color: zone.labelColor ?? options.color,
                    ...(override?.opacity !== undefined && { opacity: override.opacity }),
                    // Read from outside: facing into the booth, the text runs to the right.
                    upright: { right: [side.inward[1], -side.inward[0]], anchor },
                },
            ];
        });
    });
}
