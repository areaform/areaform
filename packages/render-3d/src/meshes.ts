// What the 3D view draws for one Level, as plain vertex arrays (ADR-0007). Pure: no Three.js, no
// WebGL, so it is tested like render-2d's scene. The Three.js adapter only uploads the arrays.
import {
    resolveOpening,
    walksThrough,
    wallOutlines,
    WINDOW_SILL,
    WINDOW_TOP,
    type AreaformDocument,
    type Level,
    type Opening,
    type Ring,
    type Shape,
    type Vec2,
} from '@areaform/core';
import { mergeStyles, type Theme } from '@areaform/render-2d';
import earcut from 'earcut';
import { oriented, area, turn } from './rings.ts';
import { floorHeights, zoneBase } from './plinths.ts';
import {
    buildShadows,
    shadowShades,
    SHADOW_STRENGTH,
    wallFoot,
    type ShadowSink,
} from './shadows.ts';
import type { Theme3D } from './theme3d.ts';

/** A colour's red, green and blue, 0–1, in the space the vertex colours are drawn in. */
export type Rgb = [number, number, number];

/** Turns a CSS colour into vertex colour components. */
export type ColorParser = (css: string) => Rgb;

/**
 * Triangles in world space: x east, y up, z south (plan `[x, y]` at height `h` is `[x, h, −y]`),
 * so a Level seen from above reads like its plan. Every triangle has its own three vertices.
 */
export interface MeshData {
    /** x, y, z per vertex. */
    positions: Float32Array;
    /** x, y, z per vertex: the triangle's face normal, for flat shading. */
    normals: Float32Array;
    /** r, g, b, a per vertex. */
    colors: Float32Array;
    /** World x, z per vertex of the Element it belongs to, where a builder was given anchors. */
    anchors?: Float32Array;
}

export interface LevelMeshes {
    /**
     * Everything but Zones and Walls. Zones are drawn apart (`buildZoneLayer`) so a new look
     * rebuilds only them.
     */
    opaque: MeshData;
    /** Obstacles (shafts, columns), drawn apart: a little see-through. */
    obstacles: MeshData;
    /**
     * Strips that lie on the floor, a hair above it: each Opening's threshold. Drawn apart, with a
     * depth bias, so the floor never shows through them however far the camera is.
     */
    marks: MeshData;
    /**
     * Walls, each vertex anchored at the middle of its Wall, so the view can lower a whole Wall
     * that stands between the camera and the plan.
     */
    walls: Required<MeshData>;
    /** The Walls' solid parts the `walls` mesh was built from, e.g. for picking. */
    wallPieces: WallPiece[];
    /** Window glass, see-through, anchored as `walls` so it goes down with its Wall (ADR-0037). */
    glass: Required<MeshData>;
    /**
     * Contact shadows (ADR-0039): bands on the floor whose colours multiply what is under them.
     * `walls` is anchored as the Walls, to fade as they go down; `solids` never moves.
     */
    shadows: { walls: Required<MeshData>; solids: MeshData };
    /** World-space bounds of everything drawn, Zones included; empty (min > max) for an empty Level. */
    bounds: { min: [number, number, number]; max: [number, number, number] };
}

export interface MeshOptions {
    theme: Theme;
    theme3d: Theme3D;
    /** Height of the top of a door or passage, metres; the Wall above it is drawn as a lintel. */
    doorHeight: number;
    color: ColorParser;
    /** Contact shadows at the foot of Walls, Obstacles and Stops (default on). */
    shadows?: boolean;
    /** Walk-around Zones stand on plinths (default on); the shadows lie on them too. */
    plinths?: boolean;
}

/** How far the floor slab reaches below the floor, metres. */
export const SLAB_DEPTH = 0.15;
/** Zones and door thresholds float this far above the floor, so they never fight with it. */
export const ZONE_LIFT = 0.01;
export const THRESHOLD_LIFT = 0.012;

/** Every triangle for one Level but its Zones, standing on y = 0. */
export function buildLevelMeshes(
    doc: AreaformDocument,
    level: Level,
    options: MeshOptions,
): LevelMeshes {
    const { theme, theme3d, color } = options;
    const opaque = new MeshBuilder();
    const obstacles = new MeshBuilder();
    const marks = new MeshBuilder();
    const walls = new MeshBuilder();
    const rgba = (css: string | undefined, fallback: string, alpha = 1): Rgba => [
        ...color(css ?? fallback),
        alpha,
    ];

    // The floor: a slab under the Outline, open where the Outline has holes or a void goes down.
    const voids = level.obstacles.filter((o) => o.kind === 'void').map((o) => o.shape.outer);
    const floor: Shape = {
        outer: level.outline.outer,
        holes: [...(level.outline.holes ?? []), ...voids],
    };
    const floorColor = rgba(theme3d.floor, theme.outline.fill ?? '#f7f6f2');
    if (level.outline.outer.length >= 3) {
        opaque.prism(floor, -SLAB_DEPTH, 0, rgba(theme3d.slab, '#cfcfca'), floorColor);
    }
    const shadowed = options.shadows !== false && level.outline.outer.length >= 3;
    const strength = theme3d.shadow?.strength ?? SHADOW_STRENGTH;
    const solids: Shape[] = [];

    // Zones are drawn by buildZoneLayer; they count towards the bounds, so framing never depends
    // on their look.
    const plinths = options.plinths !== false;
    for (const zone of level.zones) opaque.include(zone.shape, zoneBase(zone, plinths) + ZONE_LIFT);

    for (const obstacle of level.obstacles) {
        if (obstacle.kind === 'void') continue;
        const fill = rgba(theme.obstacle.fill, '#8f8f8a');
        obstacles.prism(obstacle.shape, 0, level.height, rgba(theme3d.obstacle, '#d2d1cb'), fill);
        solids.push(obstacle.shape);
    }

    for (const connection of doc.connections) {
        const look = theme3d.connections[connection.kind];
        const fill = rgba(look.color, '#e6dcf3');
        for (const stop of connection.stops) {
            if (stop.levelId !== level.id) continue;
            opaque.prism(stop.shape, 0, look.height ?? level.height, fill, fill);
            solids.push(stop.shape);
        }
    }

    const side = rgba(theme3d.wall, '#d9d8d2');
    const top = rgba(theme3d.wallTop, theme.wall.fill ?? '#3b3b38');
    const pieces = wallPieces(level, options.doorHeight);
    const foot = shadowed ? wallFoot(side, strength) : undefined;
    for (const piece of pieces) {
        walls.anchor = piece.anchor;
        // A lintel's underside shows; a piece standing on the floor has none.
        const under = piece.bottom > 0 ? side : undefined;
        // A Wall is a shade darker at its foot, as the band beside it.
        walls.prism({ outer: piece.shape }, piece.bottom, piece.top, side, top, under, foot);
    }
    const wallBands = new MeshBuilder();
    const solidBands = new MeshBuilder();
    if (shadowed) {
        const tint = theme3d.shadow?.color ? color(theme3d.shadow.color) : floorColor;
        // Over a plinth the band lies on its top, or the plinth would hide it.
        const heights = floorHeights(level, plinths);
        buildShadows(
            {
                level,
                floor,
                pieces,
                solids,
                shades: shadowShades([tint[0], tint[1], tint[2]], strength),
            },
            onFloor(wallBands, heights.at),
            onFloor(solidBands, heights.at),
        );
    }
    const glass = new MeshBuilder();
    const pane = rgba(theme3d.glass.color, '#bcd3e0', theme3d.glass.opacity);
    for (const piece of windowPanes(level)) {
        glass.anchor = piece.anchor;
        glass.prism({ outer: piece.shape }, piece.bottom, piece.top, pane, pane, pane);
    }

    // A strip across the floor of every Opening: thresholds in Walls, and free Openings that have
    // no Wall to cut.
    const thickness = new Map(level.walls.map((w) => [w.id, w.thickness]));
    for (const opening of level.openings) {
        // A window has no threshold: nobody walks through it.
        if (!walksThrough(opening)) continue;
        const placement = resolveOpening(level, opening);
        if (!placement) continue;
        const style = mergeStyles(
            theme.opening,
            opening.kind === 'emergency-exit' ? theme.emergencyExit : undefined,
        );
        const depth =
            opening.host === 'wall'
                ? (thickness.get(opening.wallId) ?? theme.freeOpeningDepth)
                : theme.freeOpeningDepth;
        const strip = rectangle(placement.position, placement.angle, opening.width, depth);
        const lift = THRESHOLD_LIFT;
        marks.cap({ outer: strip }, lift, rgba(style.stroke, '#3b3b38'), 'up');
    }

    const bounds = opaque.bounds();
    const wallBounds = walls.bounds();
    const markBounds = marks.bounds();
    const obstacleBounds = obstacles.bounds();
    for (let i = 0; i < 3; i++) {
        bounds.min[i] = Math.min(
            bounds.min[i]!,
            wallBounds.min[i]!,
            markBounds.min[i]!,
            obstacleBounds.min[i]!,
        );
        bounds.max[i] = Math.max(
            bounds.max[i]!,
            wallBounds.max[i]!,
            markBounds.max[i]!,
            obstacleBounds.max[i]!,
        );
    }
    return {
        opaque: opaque.build(),
        obstacles: obstacles.build(),
        marks: marks.build(),
        walls: walls.buildAnchored(),
        wallPieces: pieces,
        glass: glass.buildAnchored(),
        shadows: {
            walls: wallBands.buildAnchored(),
            solids: solidBands.build(),
        },
        bounds,
    };
}

/** A sink that lays each corner of a band on the floor's height there (a plinth's top). */
function onFloor(builder: MeshBuilder, height: (point: Vec2) => number): ShadowSink {
    return {
        get anchor() {
            return builder.anchor;
        },
        set anchor(anchor) {
            builder.anchor = anchor;
        },
        floorTriangle(a, b, c, y, ca, cb, cc) {
            builder.floorTriangleAt(
                a,
                y + height(a),
                b,
                y + height(b),
                c,
                y + height(c),
                ca,
                cb,
                cc,
            );
        },
    };
}

/** A solid part of a Wall between its Openings, or a lintel above a door. */
export interface WallPiece {
    wallId: string;
    /** The middle of the whole Wall, plan metres: every piece of a Wall goes down together. */
    anchor: Vec2;
    shape: Ring;
    bottom: number;
    top: number;
    /** Where along the Wall the piece runs, metres from its `a` node, within the Wall's length. */
    from: number;
    to: number;
}

/** Every solid part of the Level's Walls, as drawn: doors leave a lintel, entrances nothing,
 * windows the Wall below their sill and above their top. */
export function wallPieces(level: Level, doorHeight: number): WallPiece[] {
    return wallStretches(level).flatMap(({ wall, run, shape, anchor, height }) => {
        const piece = (bottom: number, top: number): WallPiece[] =>
            bottom < top
                ? [{ wallId: wall, anchor, shape, bottom, top, from: run.from, to: run.to }]
                : [];
        switch (run.gap) {
            case 'none':
                return piece(0, height);
            case 'door':
                return piece(Math.min(doorHeight, height), height);
            case 'full':
                return [];
            case 'window': {
                const sill = Math.min(run.sill, height);
                return [...piece(0, sill), ...piece(Math.min(run.top, height), height)];
            }
        }
    });
}

/** How thick window glass is drawn, metres. */
const GLASS_THICKNESS = 0.02;

/** The glass of every window: a thin pane on its Wall's centre line, from sill to top. */
export function windowPanes(level: Level): WallPiece[] {
    const positions = new Map(level.wallNodes.map((n) => [n.id, n.position]));
    return wallStretches(level).flatMap(({ wall, run, anchor, height }) => {
        if (run.gap !== 'window') return [];
        const w = level.walls.find((x) => x.id === wall)!;
        const a = positions.get(w.a)!;
        const b = positions.get(w.b)!;
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const along: Vec2 = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
        const across: Vec2 = [-along[1] * (GLASS_THICKNESS / 2), along[0] * (GLASS_THICKNESS / 2)];
        const at = (d: number, side: number): Vec2 => [
            a[0] + along[0] * d + across[0] * side,
            a[1] + along[1] * d + across[1] * side,
        ];
        const shape: Ring = [at(run.from, -1), at(run.to, -1), at(run.to, 1), at(run.from, 1)];
        const bottom = Math.min(run.sill, height);
        const top = Math.min(run.top, height);
        return bottom < top
            ? [{ wallId: wall, anchor, shape, bottom, top, from: run.from, to: run.to }]
            : [];
    });
}

/** Each Wall cut at its Openings: every stretch with its gap, outline piece and height. */
function wallStretches(level: Level) {
    const outlines = wallOutlines(level);
    const positions = new Map(level.wallNodes.map((n) => [n.id, n.position]));
    const openingsOn = new Map<string, Opening[]>();
    for (const opening of level.openings) {
        if (opening.host !== 'wall') continue;
        const list = openingsOn.get(opening.wallId);
        if (list) list.push(opening);
        else openingsOn.set(opening.wallId, [opening]);
    }
    const stretches: { wall: string; run: WallRun; shape: Ring; anchor: Vec2; height: number }[] =
        [];
    for (const wall of level.walls) {
        const outline = outlines.get(wall.id);
        const a = positions.get(wall.a);
        const b = positions.get(wall.b);
        if (!outline || !a || !b) continue;
        const height = wall.height ?? level.height;
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const along: Vec2 = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
        const anchor: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        for (const run of wallRuns(openingsOn.get(wall.id) ?? [])) {
            const shape = clipBetween(outline.outer, a, along, run.from, run.to);
            if (shape.length < 3) continue;
            // The glass stops at the Wall's ends, where the run is endless.
            const ends = {
                from: Math.max(run.from, 0),
                to: Math.min(run.to, length),
            };
            stretches.push({ wall: wall.id, run: { ...run, ...ends }, shape, anchor, height });
        }
    }
    return stretches;
}

/** A stretch along a Wall, metres from its `a` node, and what kind of gap is cut there. */
export type WallRun = { from: number; to: number } & (
    | {
          /** `none`: solid Wall. `door`: open below the door height. `full`: open all the way up. */
          gap: 'none' | 'door' | 'full';
      }
    | {
          /** A window: Wall below `sill` and above `top`, glass between. */
          gap: 'window';
          sill: number;
          top: number;
      }
);

const GAP_RANK = { none: 0, window: 1, door: 2, full: 3 } as const;

type Span =
    | { from: number; to: number; gap: 'door' | 'full' }
    | { from: number; to: number; gap: 'window'; sill: number; top: number };

/**
 * A Wall split at the edges of its Openings, from −∞ to +∞. Doors and passages leave a lintel,
 * entrances and emergency exits are open to the top, windows keep Wall below and above their
 * glass; where Openings overlap the more open one wins.
 */
export function wallRuns(openings: Opening[]): WallRun[] {
    const spans = openings.flatMap((o): Span[] => {
        if (o.host !== 'wall') return [];
        const from = o.offset - o.width / 2;
        const to = o.offset + o.width / 2;
        if (o.kind === 'window')
            return [
                { from, to, gap: 'window', sill: o.sill ?? WINDOW_SILL, top: o.top ?? WINDOW_TOP },
            ];
        return [{ from, to, gap: o.kind === 'door' || o.kind === 'passage' ? 'door' : 'full' }];
    });
    const cuts = [...new Set(spans.flatMap((s) => [s.from, s.to]))].sort((x, y) => x - y);
    const edges = [-Infinity, ...cuts, Infinity];
    const runs: WallRun[] = [];
    for (let i = 0; i < edges.length - 1; i++) {
        const from = edges[i]!;
        const to = edges[i + 1]!;
        const middle = Number.isFinite(from) && Number.isFinite(to) ? (from + to) / 2 : from;
        let open: Span | undefined;
        for (const span of spans) {
            const inside = Number.isFinite(middle) ? span.from < middle && middle < span.to : false;
            if (inside && GAP_RANK[span.gap] > GAP_RANK[open?.gap ?? 'none']) open = span;
        }
        const run: WallRun = !open
            ? { from, to, gap: 'none' }
            : open.gap === 'window'
              ? { from, to, gap: 'window', sill: open.sill, top: open.top }
              : { from, to, gap: open.gap };
        const last = runs.at(-1);
        if (last && sameGap(last, run)) last.to = to;
        else runs.push(run);
    }
    return runs;
}

const sameGap = (a: WallRun, b: WallRun) =>
    a.gap === b.gap &&
    (a.gap !== 'window' || (b.gap === 'window' && a.sill === b.sill && a.top === b.top));

/** The part of a ring between two distances along a line through `origin` in direction `along`. */
function clipBetween(ring: Ring, origin: Vec2, along: Vec2, from: number, to: number): Ring {
    let piece = ring;
    if (Number.isFinite(from)) piece = clipHalf(piece, origin, along, from, 1);
    if (Number.isFinite(to)) piece = clipHalf(piece, origin, along, to, -1);
    return piece;
}

/** Sutherland–Hodgman against one line: keeps the side where `keep · (distance − at) ≥ 0`. */
function clipHalf(ring: Ring, origin: Vec2, along: Vec2, at: number, keep: 1 | -1): Ring {
    const side = (p: Vec2) =>
        keep * ((p[0] - origin[0]) * along[0] + (p[1] - origin[1]) * along[1] - at);
    const out: Ring = [];
    for (let i = 0; i < ring.length; i++) {
        const current = ring[i]!;
        const previous = ring[(i + ring.length - 1) % ring.length]!;
        const sc = side(current);
        const sp = side(previous);
        if (sc >= 0 !== sp >= 0) {
            const t = sp / (sp - sc);
            out.push([
                previous[0] + (current[0] - previous[0]) * t,
                previous[1] + (current[1] - previous[1]) * t,
            ]);
        }
        if (sc >= 0) out.push(current);
    }
    return Math.abs(area(out)) < 1e-9 ? [] : out;
}

/** A width × depth rectangle centred on `position`, its width along `angle`. */
function rectangle([x, y]: Vec2, angle: number, width: number, depth: number): Ring {
    const [ux, uy] = [Math.cos(angle) * (width / 2), Math.sin(angle) * (width / 2)];
    const [vx, vy] = [-Math.sin(angle) * (depth / 2), Math.cos(angle) * (depth / 2)];
    return [
        [x - ux - vx, y - uy - vy],
        [x + ux - vx, y + uy - vy],
        [x + ux + vx, y + uy + vy],
        [x - ux + vx, y - uy + vy],
    ];
}

export type Rgba = [number, number, number, number];

/** A Wall's sides darker at the floor, `color` there, fading into their own colour by `height` metres. */
export interface WallFoot {
    color: Rgba;
    height: number;
}
type Normal = [number, number, number];

const UP: Normal = [0, 1, 0];
const DOWN: Normal = [0, -1, 0];

/** A Float32Array that grows as values are added. */
class Floats {
    data = new Float32Array(3 * 1024);
    length = 0;

    reserve(count: number) {
        if (this.length + count <= this.data.length) return;
        const grown = new Float32Array(Math.max(this.data.length * 2, this.length + count));
        grown.set(this.data.subarray(0, this.length));
        this.data = grown;
    }

    toArray() {
        return this.data.slice(0, this.length);
    }
}

export class MeshBuilder {
    /** The plan point triangles added from now on are anchored at; none by default. */
    anchor: Vec2 | null = null;
    private positions = new Floats();
    private normals = new Floats();
    private colors = new Floats();
    private anchors = new Floats();
    private min: [number, number, number] = [Infinity, Infinity, Infinity];
    private max: [number, number, number] = [-Infinity, -Infinity, -Infinity];

    /**
     * A shape stood up from `bottom` to `top`: its sides, a top cap and optionally a bottom one.
     * `foot` darkens the sides at the floor, fading into `side` by `foot.height` metres up: by
     * height above the floor, so a piece below a window sill matches the Wall beside it.
     */
    prism(
        shape: Shape,
        bottom: number,
        top: number,
        side: Rgba,
        topColor: Rgba,
        under?: Rgba,
        foot?: WallFoot,
    ) {
        if (top <= bottom) return;
        // Outer ring counter-clockwise, holes clockwise: the solid is then always on the left.
        const rings = [
            oriented(shape.outer, true),
            ...(shape.holes ?? []).map((h) => oriented(h, false)),
        ];
        const normal: Normal = [0, 0, 0];
        for (const ring of rings) {
            for (let i = 0; i < ring.length; i++) {
                const p = ring[i]!;
                const q = ring[(i + 1) % ring.length]!;
                const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
                if (length === 0) continue;
                // Outward is to the right of p → q; plan [nx, ny] is world [nx, 0, −ny].
                normal[0] = (q[1] - p[1]) / length;
                normal[2] = (q[0] - p[0]) / length;
                // Split where the foot's fade ends, so it ends at the same height on every piece.
                const rows = [bottom];
                if (foot && bottom < foot.height && foot.height < top) rows.push(foot.height);
                rows.push(top);
                for (let r = 0; r < rows.length - 1; r++) {
                    const [low, high] = [rows[r]!, rows[r + 1]!];
                    const [a, b] = [shade(side, foot, low), shade(side, foot, high)];
                    this.push(p, low, q, low, q, high, normal, a, a, b);
                    this.push(p, low, q, high, p, high, normal, a, b, b);
                }
            }
        }
        this.cap(shape, top, topColor, 'up');
        if (under) this.cap(shape, bottom, under, 'down');
    }

    /** A flat shape at height `y`, facing up or down. */
    cap(shape: Shape, y: number, color: Rgba, facing: 'up' | 'down') {
        if (shape.outer.length < 3) return;
        const up = facing === 'up';
        const normal = up ? UP : DOWN;
        if (!shape.holes?.length && convex(shape.outer)) {
            // A fan, wound counter-clockwise in the plan to face up.
            const ring = oriented(shape.outer, up);
            const first = ring[0]!;
            for (let i = 1; i < ring.length - 1; i++)
                this.triangle(first, y, ring[i]!, y, ring[i + 1]!, y, normal, color);
            return;
        }
        const points = [shape.outer, ...(shape.holes ?? [])].flat();
        const holes: number[] = [];
        let count = shape.outer.length;
        for (const hole of shape.holes ?? []) {
            holes.push(count);
            count += hole.length;
        }
        const indices = earcut(points.flat(), holes, 2);
        for (let i = 0; i < indices.length; i += 3) {
            const a = points[indices[i]!]!;
            let b = points[indices[i + 1]!]!;
            let c = points[indices[i + 2]!]!;
            // Counter-clockwise in the plan faces up in the world.
            const ccw = turn(a, b, c) > 0;
            if (ccw !== up) [b, c] = [c, b];
            this.triangle(a, y, b, y, c, y, normal, color);
        }
    }

    /** A triangle lying flat at height `y`, facing up, a colour at each corner. */
    floorTriangle(a: Vec2, b: Vec2, c: Vec2, y: number, ca: Rgba, cb: Rgba, cc: Rgba) {
        this.floorTriangleAt(a, y, b, y, c, y, ca, cb, cc);
    }

    /** As `floorTriangle`, each corner at its own height (on the floor or a plinth's top). */
    floorTriangleAt(
        a: Vec2,
        ya: number,
        b: Vec2,
        yb: number,
        c: Vec2,
        yc: number,
        ca: Rgba,
        cb: Rgba,
        cc: Rgba,
    ) {
        const winding = turn(a, b, c);
        if (winding === 0) return;
        if (winding > 0) this.push(a, ya, b, yb, c, yc, UP, ca, cb, cc);
        else this.push(a, ya, c, yc, b, yb, UP, ca, cc, cb);
    }

    /** One triangle from three plan points, each at its own height. */
    private triangle(
        a: Vec2,
        ha: number,
        b: Vec2,
        hb: number,
        c: Vec2,
        hc: number,
        normal: Normal,
        color: Rgba,
    ) {
        this.push(a, ha, b, hb, c, hc, normal, color, color, color);
    }

    private push(
        a: Vec2,
        ha: number,
        b: Vec2,
        hb: number,
        c: Vec2,
        hc: number,
        normal: Normal,
        ca: Rgba,
        cb: Rgba,
        cc: Rgba,
    ) {
        const { positions, normals, colors } = this;
        positions.reserve(9);
        normals.reserve(9);
        colors.reserve(12);
        const p = positions.data;
        let i = positions.length;
        p[i++] = a[0];
        p[i++] = ha;
        p[i++] = -a[1];
        p[i++] = b[0];
        p[i++] = hb;
        p[i++] = -b[1];
        p[i++] = c[0];
        p[i++] = hc;
        p[i++] = -c[1];
        positions.length = i;
        const n = normals.data;
        let j = normals.length;
        for (let k = 0; k < 3; k++) {
            n[j++] = normal[0];
            n[j++] = normal[1];
            n[j++] = normal[2];
        }
        normals.length = j;
        const col = colors.data;
        let m = colors.length;
        for (const color of [ca, cb, cc]) {
            col[m++] = color[0];
            col[m++] = color[1];
            col[m++] = color[2];
            col[m++] = color[3];
        }
        colors.length = m;
        if (this.anchor) {
            const { anchors } = this;
            anchors.reserve(6);
            let k = anchors.length;
            for (let v = 0; v < 3; v++) {
                anchors.data[k++] = this.anchor[0];
                anchors.data[k++] = -this.anchor[1];
            }
            anchors.length = k;
        }
        this.extend(a, ha);
        this.extend(b, hb);
        this.extend(c, hc);
    }

    /** Counts a shape at height `y` towards the bounds without drawing it. */
    include(shape: Shape, y: number) {
        for (const point of shape.outer) this.extend(point, y);
    }

    private extend([x, y]: Vec2, h: number) {
        const { min, max } = this;
        if (x < min[0]) min[0] = x;
        if (x > max[0]) max[0] = x;
        if (h < min[1]) min[1] = h;
        if (h > max[1]) max[1] = h;
        if (-y < min[2]) min[2] = -y;
        if (-y > max[2]) max[2] = -y;
    }

    bounds(): { min: [number, number, number]; max: [number, number, number] } {
        return { min: [...this.min] as typeof this.min, max: [...this.max] as typeof this.max };
    }

    /** As `build`, with an anchor for every vertex: for a builder given one before each part. */
    buildAnchored(): Required<MeshData> {
        const built = this.build();
        return { ...built, anchors: built.anchors ?? new Float32Array() };
    }

    build(): MeshData {
        return {
            positions: this.positions.toArray(),
            normals: this.normals.toArray(),
            colors: this.colors.toArray(),
            ...(this.anchors.length > 0 && { anchors: this.anchors.toArray() }),
        };
    }
}

/** A side's colour at height `y`: `foot.color` on the floor, `side` from `foot.height` up. */
function shade(side: Rgba, foot: WallFoot | undefined, y: number): Rgba {
    if (!foot || y >= foot.height) return side;
    const t = Math.max(0, y) / foot.height;
    return [0, 1, 2, 3].map((i) => foot.color[i]! + (side[i]! - foot.color[i]!) * t) as Rgba;
}

/** Whether a ring turns the same way at every corner (straight runs allowed). */
function convex(ring: Ring): boolean {
    let sign = 0;
    for (let i = 0; i < ring.length; i++) {
        const [ax, ay] = ring[i]!;
        const [bx, by] = ring[(i + 1) % ring.length]!;
        const [cx, cy] = ring[(i + 2) % ring.length]!;
        const turn = (bx - ax) * (cy - by) - (by - ay) * (cx - bx);
        if (Math.abs(turn) < 1e-12) continue;
        if (sign === 0) sign = Math.sign(turn);
        else if (Math.sign(turn) !== sign) return false;
    }
    return sign !== 0;
}
