// What must stay clear of Objects, shared by the Problems check and Furnish (ADR-0040), so a
// layout Furnish proposes never shows a Problem and a Problem always names a rule Furnish keeps.
import { resolveOpening } from '../geometry/queries.ts';
import { rectangle } from '../geometry/geometry.ts';
import type { Level, Opening, Ring, Vec2 } from '../model.ts';
import { walksThrough } from '../model.ts';

/** Kept clear on either side of a door, from the Wall's face, metres. */
export const DOOR_CLEAR = 1;
/** Kept clear past each end of a door, beside its frame, metres. */
const DOOR_SIDE_CLEAR = 0.2;

/** Zone Categories people walk through: nothing but plants and small pieces stands in one. */
export const WALKWAY_CATEGORIES: ReadonlySet<string> = new Set([
    'aisle',
    'corridor',
    'mall',
    'walkway',
    'road',
    'entrance',
    'hall',
]);
/** Object groups that may stand in a walkway. */
export const WALKWAY_OBJECT_GROUPS: ReadonlySet<string> = new Set(['plants']);

/**
 * The area kept clear at a door, entrance or exit: its width and a little either side, a metre
 * deep on both sides of its Wall. Undefined for a window, or an Opening on no Wall left.
 */
export function doorClearArea(level: Level, opening: Opening): Ring | undefined {
    if (!walksThrough(opening)) return undefined;
    const at = resolveOpening(level, opening);
    if (!at) return undefined;
    const thickness =
        opening.host === 'wall'
            ? (level.walls.find((w) => w.id === opening.wallId)?.thickness ?? 0)
            : 0;
    const along: Vec2 = [Math.cos(at.angle), Math.sin(at.angle)];
    return rectangle(
        at.position,
        along,
        opening.width + 2 * DOOR_SIDE_CLEAR,
        2 * DOOR_CLEAR + thickness,
    );
}
