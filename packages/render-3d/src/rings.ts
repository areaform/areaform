// Small plan-geometry helpers the mesh builder and the contact shadows share.
import type { Ring, Vec2 } from '@areaform/core';

/** Twice the signed area: positive for a counter-clockwise ring. */
export function area(ring: readonly Vec2[]): number {
    let sum = 0;
    for (let i = 0; i < ring.length; i++) {
        const [x1, y1] = ring[i]!;
        const [x2, y2] = ring[(i + 1) % ring.length]!;
        sum += x1 * y2 - x2 * y1;
    }
    return sum;
}

/** The ring wound counter-clockwise (`ccw`) or clockwise. */
export const oriented = (ring: readonly Vec2[], ccw: boolean): Ring =>
    area(ring) > 0 === ccw ? [...ring] : [...ring].reverse();

/** Twice the signed area of a → b → c: positive when it turns counter-clockwise. */
export const turn = (a: Vec2, b: Vec2, c: Vec2) =>
    (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
