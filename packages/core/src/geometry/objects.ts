// Where an Object stands (ADR-0040): its footprint on the plan, turned by its rotation, and the
// Zone it stands in. Sizes come from the catalogue (`@areaform/objects`), which core does not
// know: callers pass a footprint, or core's default box for a Type it is not told about.
import type { Level, PlacedObject, Ring, Vec2, Zone } from '../model.ts';
import { zoneAt } from './queries.ts';

/** The footprint, metres, of an Object whose Type is unknown: drawn as a plain box. */
export const UNKNOWN_OBJECT_FOOTPRINT: [number, number] = [0.6, 0.6];
/** The most Objects on one Level before it is reported as a Problem: heavy for phones and kiosks. */
export const MAX_OBJECTS_PER_LEVEL = 3000;

/**
 * The Space Kinds whose areas belong to tenants (a shopping centre, an exhibition, self-storage):
 * there an Object's accent parts take its Zone's colour, so each tenant's area reads from afar.
 * Everywhere else the furniture is the owner's, in the brand colour (ADR-0040).
 */
const ZONE_COLOURED_KINDS: ReadonlySet<string> = new Set(['mall', 'exhibition', 'storage']);
export const objectsTakeZoneColour = (kind: string): boolean => ZONE_COLOURED_KINDS.has(kind);

/**
 * An Object rotation as stored: degrees kept from 0 up to (not including) 360 and rounded to a
 * tenth, so turning back and forth never leaves 67.99999999 in the JSON.
 */
export function normalRotation(degrees: number): number {
    const tenths = ((Math.round(degrees * 10) % 3600) + 3600) % 3600;
    return tenths / 10;
}

/** Sine and cosine of a rotation in degrees, exact at quarter turns (no 6e-17 for cos 90°). */
function turn(degrees: number): [number, number] {
    const d = normalRotation(degrees);
    if (d % 90 === 0) {
        const q = d / 90;
        return [[0, 1, 0, -1][q]!, [1, 0, -1, 0][q]!];
    }
    const r = (d * Math.PI) / 180;
    return [Math.sin(r), Math.cos(r)];
}

/** `[x, y]` in the Object's own frame (front towards −y) turned onto the plan. */
function onPlan(object: PlacedObject, [x, y]: Vec2): Vec2 {
    const [sin, cos] = turn(object.rotation);
    const [cx, cy] = object.position;
    return [cx + x * cos - y * sin, cy + x * sin + y * cos];
}

/**
 * The Object's footprint on the plan, counter-clockwise, `inset` metres in from each side:
 * a rectangle turned by its rotation.
 */
export function objectRing(object: PlacedObject, footprint: [number, number], inset = 0): Ring {
    const hw = Math.max(footprint[0] / 2 - inset, 0.001);
    const hd = Math.max(footprint[1] / 2 - inset, 0.001);
    return (
        [
            [-hw, -hd],
            [hw, -hd],
            [hw, hd],
            [-hw, hd],
        ] as Vec2[]
    ).map((p) => onPlan(object, p));
}

/** `point` on the plan in the Object's own frame: x along its width, −y out of its front. */
export function inObjectFrame(object: PlacedObject, [px, py]: Vec2): Vec2 {
    const [sin, cos] = turn(object.rotation);
    const [dx, dy] = [px - object.position[0], py - object.position[1]];
    return [dx * cos + dy * sin, -dx * sin + dy * cos];
}

/** Which way the Object's front faces on the plan, as a unit vector: rotation 0 is south (−Y). */
export function objectFront(rotation: number): Vec2 {
    const [sin, cos] = turn(rotation);
    return [sin, -cos + 0]; // + 0: no −0 due east and west
}

/** The Zone the Object stands in: the topmost one containing its centre (no link is stored). */
export function objectZone(level: Level, object: PlacedObject): Zone | undefined {
    return zoneAt(level, object.position);
}
