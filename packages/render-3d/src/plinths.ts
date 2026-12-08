// Zone plinths (ADR-0039, update 2026-12-07): Walk-around Zones — booths, shops, stalls, the things
// on a plan — stand a little above the floor, so from afar they read as blocks, not paint. Pure,
// like meshes.ts.
import { containsPoint, type Level, type Shape, type Vec2, type Zone } from '@areaform/core';

/** How high an open Walk-around Zone stands above the floor, metres: a booth, a table, a bay. */
export const PLINTH_HEIGHT = 0.15;
/**
 * How high any other Walk-around Zone stands, metres: a mall's shop or a storage unit, which has
 * Walls round it, so its door shows no step.
 */
export const LOW_PLINTH_HEIGHT = 0.05;
/** The Zone Categories that stand on a full plinth: open things, not rooms behind Walls. */
export const OPEN_CATEGORIES: ReadonlySet<string> = new Set([
    'booth',
    'table',
    'bar',
    'terrace',
    'bay',
]);
/** How much darker a plinth's sides are than its top, as a factor on its colour. */
export const PLINTH_SIDE = 0.82;

/** How high a Zone's top stands: a plinth's height for a Walk-around Zone, else the floor. */
export function zoneBase(zone: Zone, plinths: boolean): number {
    if (!plinths || !zone.walkAround) return 0;
    return zone.category !== undefined && OPEN_CATEGORIES.has(zone.category)
        ? PLINTH_HEIGHT
        : LOW_PLINTH_HEIGHT;
}

/** Width of the cells plinths are sorted into, metres, so a lookup checks only those nearby. */
const CELL = 4;

/**
 * Where the floor is raised by a plinth: the height of the floor at a plan point, for what lies on
 * it (the contact shadow's band). Plinths overlapping one another take the highest.
 */
export interface FloorHeights {
    at(point: Vec2): number;
}

const FLAT: FloorHeights = { at: () => 0 };

export function floorHeights(level: Level, plinths: boolean): FloorHeights {
    const raised: { shape: Shape; height: number; box: [number, number, number, number] }[] = [];
    for (const zone of level.zones) {
        const height = zoneBase(zone, plinths);
        if (height <= 0 || zone.shape.outer.length < 3) continue;
        let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
        for (const [x, y] of zone.shape.outer) {
            x0 = Math.min(x0, x);
            y0 = Math.min(y0, y);
            x1 = Math.max(x1, x);
            y1 = Math.max(y1, y);
        }
        raised.push({ shape: zone.shape, height, box: [x0, y0, x1, y1] });
    }
    if (raised.length === 0) return FLAT;

    const cells = new Map<string, number[]>();
    const key = (cx: number, cy: number) => `${cx}:${cy}`;
    raised.forEach(({ box }, i) => {
        for (let cx = Math.floor(box[0] / CELL); cx <= Math.floor(box[2] / CELL); cx++)
            for (let cy = Math.floor(box[1] / CELL); cy <= Math.floor(box[3] / CELL); cy++) {
                const list = cells.get(key(cx, cy));
                if (list) list.push(i);
                else cells.set(key(cx, cy), [i]);
            }
    });
    return {
        at(point) {
            const near = cells.get(key(Math.floor(point[0] / CELL), Math.floor(point[1] / CELL)));
            let height = 0;
            for (const i of near ?? []) {
                const { shape, height: h, box } = raised[i]!;
                if (h <= height) continue;
                const [x, y] = point;
                if (x < box[0] || x > box[2] || y < box[1] || y > box[3]) continue;
                if (containsPoint(shape, point)) height = h;
            }
            return height;
        },
    };
}
