// Contact shadows (ADR-0039): a soft band on the floor along the foot of every Wall, Obstacle and
// Stop, so they read as standing on it. Built once with the meshes, drawn by multiplying what is
// under it: no shadow map, nothing per frame. Pure, like meshes.ts.
import { containsPoint, MITRE_LIMIT, type Level, type Shape, type Vec2 } from '@areaform/core';
import earcut from 'earcut';
import type { Rgb, Rgba, WallFoot, WallPiece } from './meshes.ts';
import { oriented, turn } from './rings.ts';

/** How far the band reaches out from the foot of what casts it, metres. */
export const SHADOW_WIDTH = 0.4;
/** How much darker the floor is right at the foot, 0–1. */
export const SHADOW_STRENGTH = 0.25;
/** The band lies over Zones (ZONE_LIFT) and under thresholds (THRESHOLD_LIFT). */
export const SHADOW_LIFT = 0.011;
/** How much the sides of a Wall darken at their foot, as a share of the band's strength. */
export const WALL_FOOT = 0.6;
/** How far up a Wall that darkening fades out, metres: the same on every piece of every Wall. */
export const WALL_FOOT_HEIGHT = 1;

/** Where the rows of the band are, 0 at the foot to 1 at its outer edge. */
const ROWS = [0, 0.25, 0.5, 0.75, 1];
/** How dark the band is at a row, 1 at the foot: eased, so it fades out softly. */
const ease = (t: number) => (1 - t) ** 2;
/** The longest piece of band cut to the floor as one where the whole band is not on it, metres. */
const CHUNK = 1;
/** The widest slice of a rounded corner, radians: two to a right angle, soft enough at 0.4 m. */
const FAN_STEP = Math.PI / 4;
/**
 * The cosine an edge of a Wall piece makes with its Wall at least to count as one of its faces,
 * which cast; its jambs and mitred ends do not.
 */
const FACE_ALIGNMENT = 0.95;
/** How near a piece must reach to its Wall's end to stand there, metres. */
const AT_END = 1e-6;

/** Where a band's triangles go: flat, facing up, a colour per corner. */
export interface ShadowSink {
    anchor: Vec2 | null;
    floorTriangle(a: Vec2, b: Vec2, c: Vec2, y: number, ca: Rgba, cb: Rgba, cc: Rgba): void;
}

export interface ShadowInput {
    level: Level;
    /** The floor the band may lie on: the Outline, less its holes and voids. Nothing falls off it. */
    floor: Shape;
    /** The Wall pieces as drawn; those standing on the floor cast. */
    pieces: readonly WallPiece[];
    /** Footprints of Obstacles and Stops, which stand on the floor. */
    solids: readonly Shape[];
    /** Each row's colour, foot first: what the floor's colour is multiplied by. */
    shades: Rgba[];
}

/** Bands along every Wall (anchored at its middle, to go down with it) and every other solid. */
export function buildShadows(input: ShadowInput, walls: ShadowSink, solids: ShadowSink) {
    const { level } = input;
    const floor = new Floor(input.floor);
    const wallPainter = new Painter(walls, floor, input.shades);
    const solidPainter = new Painter(solids, floor, input.shades);

    const nodes = new Map(level.wallNodes.map((n) => [n.id, n.position]));
    const geometry = new Map<string, { along: Vec2; length: number; half: number; anchor: Vec2 }>();
    for (const wall of level.walls) {
        const a = nodes.get(wall.a);
        const b = nodes.get(wall.b);
        if (!a || !b) continue;
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (length === 0) continue;
        geometry.set(wall.id, {
            along: [(b[0] - a[0]) / length, (b[1] - a[1]) / length],
            length,
            half: wall.thickness / 2,
            anchor: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
        });
    }

    // Along both faces of every Wall piece on the floor; not across a doorway's jambs.
    const standing = new Set<string>();
    for (const piece of input.pieces) {
        if (piece.bottom > 0) continue;
        const wall = geometry.get(piece.wallId);
        if (!wall) continue;
        if (piece.from <= AT_END) standing.add(`${piece.wallId}:a`);
        if (piece.to >= wall.length - AT_END) standing.add(`${piece.wallId}:b`);
        walls.anchor = piece.anchor;
        const ring = oriented(piece.shape, true);
        for (let i = 0; i < ring.length; i++) {
            const p = ring[i]!;
            const q = ring[(i + 1) % ring.length]!;
            const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
            if (length === 0) continue;
            const cos = ((q[0] - p[0]) * wall.along[0] + (q[1] - p[1]) * wall.along[1]) / length;
            if (Math.abs(cos) >= FACE_ALIGNMENT) wallPainter.band(p, q);
        }
    }

    // Round the corners the faces leave open: a Wall's free end, and the outside of a bend.
    const endsAtNode = new Map<string, { wallId: string; end: 'a' | 'b' }[]>();
    for (const wall of level.walls) {
        for (const end of ['a', 'b'] as const) {
            const list = endsAtNode.get(wall[end]) ?? [];
            list.push({ wallId: wall.id, end });
            endsAtNode.set(wall[end], list);
        }
    }
    for (const [nodeId, ends] of endsAtNode) {
        const node = nodes.get(nodeId);
        // A doorway at a Wall's end leaves its jamb as it is.
        if (!node || ends.some((e) => !standing.has(`${e.wallId}:${e.end}`))) continue;
        // The direction each Wall leaves the node in.
        const leaving = ends.flatMap(({ wallId, end }) => {
            const wall = geometry.get(wallId);
            if (!wall) return [];
            const out: Vec2 = end === 'a' ? wall.along : [-wall.along[0], -wall.along[1]];
            return [{ ...wall, out }];
        });
        if (leaving.length === 1) {
            // A free end: across its face, and a quarter round at each of its corners.
            const { out, half, anchor } = leaving[0]!;
            walls.anchor = anchor;
            const back: Vec2 = [-out[0], -out[1]];
            const across: Vec2 = [-back[1] * half, back[0] * half];
            wallPainter.band(
                [node[0] - across[0], node[1] - across[1]],
                [node[0] + across[0], node[1] + across[1]],
            );
            for (const side of [1, -1]) {
                const normal: Vec2 = [-out[1] * side, out[0] * side];
                const corner: Vec2 = [node[0] + normal[0] * half, node[1] + normal[1] * half];
                wallPainter.fan(corner, normal, back);
            }
        } else if (leaving.length === 2) {
            const [first, second] = leaving as [(typeof leaving)[0], (typeof leaving)[0]];
            const bend = first.out[0] * second.out[1] - first.out[1] * second.out[0];
            if (Math.abs(bend) < 0.05) continue; // straight on: the faces' bands already meet
            // The outside of the bend faces away from both Walls.
            const outside: Vec2 = [
                -(first.out[0] + second.out[0]),
                -(first.out[1] + second.out[1]),
            ];
            const faceOf = (o: Vec2): Vec2 => {
                const n: Vec2 = [-o[1], o[0]];
                return n[0] * outside[0] + n[1] * outside[1] >= 0 ? n : [-n[0], -n[1]];
            };
            const n1 = faceOf(first.out);
            const n2 = faceOf(second.out);
            // Where the two outer faces meet: the mitre's outer corner, unless wallOutlines cuts
            // a mitre that long square, when the faces' bands end at the square ends.
            const corner = meet(
                [node[0] + n1[0] * first.half, node[1] + n1[1] * first.half],
                first.out,
                [node[0] + n2[0] * second.half, node[1] + n2[1] * second.half],
                second.out,
            );
            const limit = MITRE_LIMIT * Math.max(first.half, second.half);
            if (!corner || Math.hypot(corner[0] - node[0], corner[1] - node[1]) > limit) continue;
            // Each half of the corner goes down with its own Wall.
            const middle = normalize([n1[0] + n2[0], n1[1] + n2[1]]);
            walls.anchor = first.anchor;
            wallPainter.fan(corner, n1, middle);
            walls.anchor = second.anchor;
            wallPainter.fan(corner, middle, n2);
        }
    }

    // Round every solid's footprint, its outside corners rounded.
    solids.anchor = null;
    for (const shape of input.solids) {
        const ring = oriented(shape.outer, true);
        const n = ring.length;
        if (n < 3) continue;
        const normals = ring.map((p, i) => outwardNormal(p, ring[(i + 1) % n]!));
        for (let i = 0; i < n; i++) {
            const normal = normals[i];
            if (!normal) continue;
            solidPainter.band(ring[i]!, ring[(i + 1) % n]!);
            // The corner at the edge's end, from its face to the next one's, where it turns out.
            const next = normals[(i + 1) % n];
            if (next && normal[0] * next[1] - normal[1] * next[0] > 1e-6)
                solidPainter.fan(ring[(i + 1) % n]!, normal, next);
        }
    }
}

/** The rows' colours: white (no change) out to the edge, the shadow's colour at the foot. */
export function shadowShades(shadow: Rgb, strength: number): Rgba[] {
    // Worked out on screen values, where "25 % darker" is meant, then back to linear.
    const hue = shadow.map(toScreen);
    const lifted = hue.map((c) => (1 + c) / 2);
    const mean = (lifted[0]! + lifted[1]! + lifted[2]!) / 3 || 1;
    const foot = lifted.map((c) => Math.min(1, (1 - strength) * (c / mean)));
    return ROWS.map((t) => {
        const s = ease(t);
        return [...foot.map((c) => toLinear(1 - s * (1 - c))), 1] as Rgba;
    });
}

/** How a Wall's sides darken at their foot, beside its band. */
export function wallFoot(side: Rgba, strength: number): WallFoot {
    const factor = toLinear(1 - strength * WALL_FOOT);
    return {
        color: [side[0] * factor, side[1] * factor, side[2] * factor, side[3]],
        height: WALL_FOOT_HEIGHT,
    };
}

/** Lays bands and rounded corners into a sink, cut to the floor, each point shaded by its row. */
class Painter {
    private readonly sink: ShadowSink;
    private readonly floor: Floor;
    private readonly shades: Rgba[];

    constructor(sink: ShadowSink, floor: Floor, shades: Rgba[]) {
        this.sink = sink;
        this.floor = floor;
        this.shades = shades;
    }

    /** A band along p → q on its right: the outside of a counter-clockwise ring. */
    band(p: Vec2, q: Vec2) {
        const normal = outwardNormal(p, q);
        if (!normal) return;
        const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const count = Math.max(1, Math.ceil(length / CHUNK));
        const out = (point: Vec2, t: number): Vec2 => [
            point[0] + normal[0] * SHADOW_WIDTH * t,
            point[1] + normal[1] * SHADOW_WIDTH * t,
        ];
        const rowOf = (x: Vec2) =>
            ((x[0] - p[0]) * normal[0] + (x[1] - p[1]) * normal[1]) / SHADOW_WIDTH;
        // Most bands lie wholly on the floor: then one cell per row along the whole edge.
        if (this.floor.covers([p, q, out(q, 1), out(p, 1)])) {
            for (let r = 0; r < ROWS.length - 1; r++) {
                const [t0, t1] = [ROWS[r]!, ROWS[r + 1]!];
                this.paint([out(p, t0), out(q, t0), out(q, t1), out(p, t1)], rowOf, true);
            }
            return;
        }
        for (let i = 0; i < count; i++) {
            const a = lerp(p, q, i / count);
            const b = lerp(p, q, (i + 1) / count);
            const whole = this.floor.covers([a, b, out(b, 1), out(a, 1)]);
            for (let r = 0; r < ROWS.length - 1; r++) {
                const [t0, t1] = [ROWS[r]!, ROWS[r + 1]!];
                this.paint([out(a, t0), out(b, t0), out(b, t1), out(a, t1)], rowOf, whole);
            }
        }
    }

    /** A rounded corner at `center`, turning from direction `from` to `to` the short way round. */
    fan(center: Vec2, from: Vec2, to: Vec2) {
        const start = Math.atan2(from[1], from[0]);
        let sweep = Math.atan2(to[1], to[0]) - start;
        if (sweep > Math.PI) sweep -= 2 * Math.PI;
        if (sweep < -Math.PI) sweep += 2 * Math.PI;
        if (Math.abs(sweep) < 1e-6) return;
        const steps = Math.max(1, Math.ceil(Math.abs(sweep) / FAN_STEP));
        const at = (angle: number, t: number): Vec2 => [
            center[0] + Math.cos(angle) * SHADOW_WIDTH * t,
            center[1] + Math.sin(angle) * SHADOW_WIDTH * t,
        ];
        const rowOf = (x: Vec2) => Math.hypot(x[0] - center[0], x[1] - center[1]) / SHADOW_WIDTH;
        for (let j = 0; j < steps; j++) {
            const u = start + (sweep * j) / steps;
            const v = start + (sweep * (j + 1)) / steps;
            const whole = this.floor.covers([center, at(u, 1), at(v, 1)]);
            this.paint([center, at(u, ROWS[1]!), at(v, ROWS[1]!)], rowOf, whole);
            for (let r = 1; r < ROWS.length - 1; r++) {
                const [t0, t1] = [ROWS[r]!, ROWS[r + 1]!];
                this.paint([at(u, t0), at(v, t0), at(v, t1), at(u, t1)], rowOf, whole);
            }
        }
    }

    /** One convex cell of a row: the parts of it on the floor, shaded by where each point is. */
    private paint(cell: Vec2[], rowOf: (point: Vec2) => number, whole: boolean) {
        const ring = oriented(cell, true);
        for (const part of whole ? [ring] : this.floor.clip(ring)) {
            const colors = part.map((point) => this.shadeAt(rowOf(point)));
            for (let i = 1; i < part.length - 1; i++)
                this.sink.floorTriangle(
                    part[0]!,
                    part[i]!,
                    part[i + 1]!,
                    SHADOW_LIFT,
                    colors[0]!,
                    colors[i]!,
                    colors[i + 1]!,
                );
        }
    }

    /** The colour `t` of the way out from the foot, between the rows on either side. */
    private shadeAt(t: number): Rgba {
        const clamped = Math.min(1, Math.max(0, t));
        let r = 0;
        while (r < ROWS.length - 2 && clamped > ROWS[r + 1]!) r++;
        const [t0, t1] = [ROWS[r]!, ROWS[r + 1]!];
        const k = (clamped - t0) / (t1 - t0);
        const [c0, c1] = [this.shades[r]!, this.shades[r + 1]!];
        return [0, 1, 2, 3].map((i) => c0[i]! + (c1[i]! - c0[i]!) * k) as Rgba;
    }
}

/**
 * The floor a band may lie on, cut into triangles once, so a cell is cut to it exactly: the
 * parts of a convex cell on the floor are its overlaps with each triangle, all convex.
 */
class Floor {
    private readonly triangles: { ring: Vec2[]; min: Vec2; max: Vec2 }[] = [];
    private readonly corners: Vec2[];
    private readonly shape: Shape;

    constructor(shape: Shape) {
        this.shape = shape;
        this.corners = [shape.outer, ...(shape.holes ?? [])].flat();
        if (shape.outer.length < 3) return;
        const holes: number[] = [];
        let count = shape.outer.length;
        for (const hole of shape.holes ?? []) {
            holes.push(count);
            count += hole.length;
        }
        const indices = earcut(this.corners.flat(), holes, 2);
        for (let i = 0; i < indices.length; i += 3) {
            const ring = oriented(
                [indices[i]!, indices[i + 1]!, indices[i + 2]!].map((k) => this.corners[k]!),
                true,
            );
            this.triangles.push({ ring, ...extent(ring) });
        }
    }

    /**
     * Whether a convex cell lies wholly on the floor: its corners, the middles of its sides and its
     * middle on it (a hole whose edges run along the cell's leaves only those), and no floor corner
     * inside it.
     */
    covers(cell: Vec2[]): boolean {
        const middle: Vec2 = [
            cell.reduce((sum, p) => sum + p[0], 0) / cell.length,
            cell.reduce((sum, p) => sum + p[1], 0) / cell.length,
        ];
        const sides = cell.map((p, i) => lerp(p, cell[(i + 1) % cell.length]!, 0.5));
        if (![...cell, ...sides, middle].every((point) => containsPoint(this.shape, point)))
            return false;
        const ring = oriented(cell, true);
        const { min, max } = extent(ring);
        return !this.corners.some(
            (c) =>
                c[0] > min[0] &&
                c[0] < max[0] &&
                c[1] > min[1] &&
                c[1] < max[1] &&
                strictlyInside(ring, c),
        );
    }

    /** The parts of a convex counter-clockwise cell on the floor. */
    clip(cell: Vec2[]): Vec2[][] {
        const { min, max } = extent(cell);
        const parts: Vec2[][] = [];
        for (const triangle of this.triangles) {
            if (triangle.max[0] < min[0] || triangle.min[0] > max[0]) continue;
            if (triangle.max[1] < min[1] || triangle.min[1] > max[1]) continue;
            const part = clipConvex(cell, triangle.ring);
            if (part.length >= 3) parts.push(part);
        }
        return parts;
    }
}

/** Sutherland–Hodgman: the part of a convex ring inside another, both counter-clockwise. */
function clipConvex(subject: Vec2[], clipper: Vec2[]): Vec2[] {
    let out = subject;
    for (let i = 0; i < clipper.length && out.length > 0; i++) {
        const a = clipper[i]!;
        const b = clipper[(i + 1) % clipper.length]!;
        const input = out;
        out = [];
        for (let j = 0; j < input.length; j++) {
            const current = input[j]!;
            const previous = input[(j + input.length - 1) % input.length]!;
            const sc = turn(a, b, current);
            const sp = turn(a, b, previous);
            if (sc >= 0 !== sp >= 0) {
                const t = sp / (sp - sc);
                out.push([
                    previous[0] + (current[0] - previous[0]) * t,
                    previous[1] + (current[1] - previous[1]) * t,
                ]);
            }
            if (sc >= 0) out.push(current);
        }
    }
    return out.length >= 3 && fanArea(out) > 1e-12 ? out : [];
}

/** Twice the area of a convex counter-clockwise ring. */
const fanArea = (ring: Vec2[]) => {
    let sum = 0;
    for (let i = 1; i < ring.length - 1; i++) sum += turn(ring[0]!, ring[i]!, ring[i + 1]!);
    return sum;
};

/** Whether a point is inside a convex counter-clockwise ring, not on its edge. */
function strictlyInside(ring: Vec2[], point: Vec2): boolean {
    for (let i = 0; i < ring.length; i++)
        if (turn(ring[i]!, ring[(i + 1) % ring.length]!, point) <= 1e-12) return false;
    return true;
}

function extent(ring: readonly Vec2[]): { min: Vec2; max: Vec2 } {
    const min: Vec2 = [Infinity, Infinity];
    const max: Vec2 = [-Infinity, -Infinity];
    for (const [x, y] of ring) {
        min[0] = Math.min(min[0], x);
        min[1] = Math.min(min[1], y);
        max[0] = Math.max(max[0], x);
        max[1] = Math.max(max[1], y);
    }
    return { min, max };
}

/** The unit normal to the right of p → q: outwards for a counter-clockwise ring. */
function outwardNormal(p: Vec2, q: Vec2): Vec2 | null {
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (length === 0) return null;
    return [(q[1] - p[1]) / length, -(q[0] - p[0]) / length];
}

/** Where the line through `p` along `d` meets the line through `q` along `e`. */
function meet(p: Vec2, d: Vec2, q: Vec2, e: Vec2): Vec2 | null {
    const det = d[0] * e[1] - d[1] * e[0];
    if (Math.abs(det) < 1e-9) return null;
    const k = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / det;
    return [p[0] + d[0] * k, p[1] + d[1] * k];
}

const normalize = ([x, y]: Vec2): Vec2 => {
    const length = Math.hypot(x, y) || 1;
    return [x / length, y / length];
};

const lerp = (a: Vec2, b: Vec2, t: number): Vec2 => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
];

/** sRGB transfer, both ways: vertex colours are linear, "darker" is judged on screen. */
const toScreen = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
