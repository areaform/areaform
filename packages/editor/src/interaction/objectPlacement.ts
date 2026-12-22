// Where an Object goes as it is placed or dragged (ADR-0040): its back flush against a Wall
// near it, turned to face away, otherwise on the grid.
import {
    normalRotation,
    objectRing,
    ringWithinShape,
    type Id,
    type Level,
    type Vec2,
} from '@areaform/core';
import { footprintOf, objectType } from '@areaform/objects';

/** How far, metres, an Object's back may be from a Wall's face and still go flush against it. */
export const WALL_SNAP_DISTANCE = 0.3;
/** How far in from each side the floor check looks, so an Object may touch the Outline. */
const FLOOR_SLACK = 0.01;

export interface ObjectPlacement {
    /** The centre of its footprint. */
    position: Vec2;
    /** Degrees, as stored. */
    rotation: number;
    /** The Wall it stands against, if it snapped to one. */
    wallId?: Id;
}

export interface PlaceOptions {
    /** Where it turns away from Walls, degrees. */
    rotation: number;
    /**
     * Quarter turns, counter-clockwise, on top of facing away from a Wall it stands against: 1
     * stands a shelf end-on to the Wall, its side flush with the face. R adds them while placing.
     */
    turnsAtWall?: number;
    /** No snapping at all, as with Alt held: it goes exactly where it is wanted. */
    free: boolean;
    /** The Space's grid, which a centre away from Walls goes to when its `snap` is on. */
    grid: { step: number; snap: boolean };
    /** Its own length (ADR-0044), when it has one: it is kept that long along a Wall too. */
    length?: number;
}

/**
 * Where an Object of `typeId` wanted at `centre` goes. Near a Wall, within `WALL_SNAP_DISTANCE`
 * of the side that would touch it, it goes flush against the Wall's face on the side it is on,
 * turned to face away (plus `turnsAtWall`) whatever the Wall's angle, at whole grid steps along
 * the Wall and clear of the Walls at its ends; only where its whole footprint stays on the floor,
 * so never on the outside of an outer Wall. Types that tuck under others (chairs) never snap to
 * Walls: they belong at a desk. Otherwise its centre goes to the grid.
 */
export function placeObject(
    level: Level,
    typeId: string,
    centre: Vec2,
    { rotation, turnsAtWall = 0, free, grid, length }: PlaceOptions,
): ObjectPlacement {
    const wanted: ObjectPlacement = { position: centre, rotation: normalRotation(rotation) };
    if (free) return wanted;
    const atWall =
        objectType(typeId)?.tucks === true
            ? undefined
            : againstWall(
                  level,
                  { type: typeId, ...(length !== undefined && { length }) },
                  centre,
                  turnsAtWall,
                  grid,
              );
    if (atWall) return atWall;
    if (!grid.snap || grid.step <= 0) return wanted;
    const onGrid = (v: number) => round(Math.round(v / grid.step) * grid.step);
    return { ...wanted, position: [onGrid(centre[0]), onGrid(centre[1])] };
}

/** The nearest Wall's face `centre` comes within reach of, with the Object flush against it. */
function againstWall(
    level: Level,
    of: { type: string; length?: number },
    centre: Vec2,
    turns: number,
    grid: PlaceOptions['grid'],
): (ObjectPlacement & { wallId: Id }) | undefined {
    const footprint = footprintOf(of);
    // Turned end-on, its depth runs along the Wall and its width away from it.
    const [along, across] = turns % 2 === 0 ? footprint : [footprint[1], footprint[0]];
    const nodes = new Map(level.wallNodes.map((n) => [n.id, n.position]));
    /** Half the thickest other Wall meeting at a node: the Object keeps clear of it. */
    const clearAt = (nodeId: Id, self: Id) =>
        Math.max(
            0,
            ...level.walls
                .filter((w) => w.id !== self && (w.a === nodeId || w.b === nodeId))
                .map((w) => w.thickness / 2),
        );
    let best: { gap: number; placement: ObjectPlacement & { wallId: Id } } | undefined;
    for (const wall of level.walls) {
        const [a, b] = [nodes.get(wall.a), nodes.get(wall.b)];
        if (!a || !b) continue;
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (length === 0) continue;
        const u: Vec2 = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
        const rel: Vec2 = [centre[0] - a[0], centre[1] - a[1]];
        const at = rel[0] * u[0] + rel[1] * u[1];
        if (at < 0 || at > length) continue;
        const side = -rel[0] * u[1] + rel[1] * u[0];
        const out = side < 0 ? -1 : 1;
        const n: Vec2 = [-u[1] * out, u[0] * out];
        const reach = wall.thickness / 2 + across / 2;
        const gap = Math.abs(side) - reach;
        if (gap > WALL_SNAP_DISTANCE || (best && Math.abs(gap) >= Math.abs(best.gap))) continue;
        const stepped = grid.snap && grid.step > 0 ? Math.round(at / grid.step) * grid.step : at;
        // The whole Object along the Wall, clear of the Walls meeting it at either end.
        const from = clearAt(wall.a, wall.id) + along / 2;
        const to = length - clearAt(wall.b, wall.id) - along / 2;
        const kept = from <= to ? Math.min(to, Math.max(from, stepped)) : (from + to) / 2;
        // Its front, (sin r, −cos r), faces away from the Wall; then the extra quarter turns.
        const away = (Math.atan2(n[0], -n[1]) * 180) / Math.PI;
        const placement = {
            position: [
                round(a[0] + u[0] * kept + n[0] * reach),
                round(a[1] + u[1] * kept + n[1] * reach),
            ] as Vec2,
            rotation: normalRotation(away + turns * 90),
            wallId: wall.id,
        };
        const ring = objectRing({ id: '', type: of.type, ...placement }, footprint, FLOOR_SLACK);
        if (!ringWithinShape(ring, level.outline)) continue;
        best = { gap, placement };
    }
    return best?.placement;
}

/** Metres to a thousandth of a millimetre, as an Object's place and length are stored. */
export const round = (v: number) => Number(v.toFixed(6)) + 0;
