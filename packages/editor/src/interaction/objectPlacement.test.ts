import { createEditor, createSpace } from '@areaform/core';
import { describe, expect, it } from 'vitest';
import { placeObject, WALL_SNAP_DISTANCE } from './objectPlacement.ts';

/** A Level with one 0.2 m Wall along y = 5 from x = 0 to 10, and one slanted at 60°. */
function level() {
    const editor = createEditor(createSpace({ name: 'Shop', kind: 'store', size: [20, 20] }));
    const levelId = editor.getDocument().levels[0]!.id;
    editor.exec({ type: 'wall.add', levelId, id: 'W', a: [0, 5], b: [10, 5], thickness: 0.2 });
    editor.exec({
        type: 'wall.add',
        levelId,
        id: 'S',
        a: [14, 2],
        b: [14 + 6 * Math.cos(Math.PI / 3), 2 + 6 * Math.sin(Math.PI / 3)],
        thickness: 0.2,
    });
    return editor.getDocument().levels[0]!;
}

const grid = { step: 0.5, snap: true };
/** 1.2 × 0.4 m. */
const shelf = 'shelf-1.2m';

describe('placing an Object', () => {
    it('stands with its back flush against a Wall near it, facing away, on either side', () => {
        // Below the Wall: its back (north side) against the face at y = 4.9, facing south.
        expect(
            placeObject(level(), shelf, [3.1, 4.5], { rotation: 90, free: false, grid }),
        ).toEqual({
            position: [3, 4.7],
            rotation: 0,
            wallId: 'W',
        });
        // Above it: against the face at y = 5.1, facing north.
        expect(placeObject(level(), shelf, [3, 5.5], { rotation: 0, free: false, grid })).toEqual({
            position: [3, 5.3],
            rotation: 180,
            wallId: 'W',
        });
    });

    it('lines up with a slanted Wall at its angle', () => {
        // Half a metre out from the middle of the Wall, square to it.
        const [mx, my] = [14 + 1.5, 2 + 3 * Math.sin(Math.PI / 3)];
        const near: [number, number] = [mx - 0.5 * Math.sin(Math.PI / 3), my + 0.5 * 0.5];
        const placed = placeObject(level(), shelf, near, { rotation: 0, free: false, grid });
        expect(placed.wallId).toBe('S');
        // Its sides along the Wall: 60° from the X axis, give or take a quarter turn.
        expect((((placed.rotation - 60) % 90) + 90) % 90).toBeCloseTo(0);
    });

    it('keeps the whole Object along the Wall, at whole grid steps along it', () => {
        const placed = placeObject(level(), shelf, [9.9, 4.6], { rotation: 0, free: false, grid });
        expect(placed.position).toEqual([9.4, 4.7]);
    });

    it('goes to the grid away from Walls, and stays put with snapping off', () => {
        const far = 4.9 - 0.2 - WALL_SNAP_DISTANCE - 0.1;
        expect(
            placeObject(level(), shelf, [3.1, far], { rotation: 90, free: false, grid }),
        ).toEqual({
            position: [3, 4.5],
            rotation: 90,
        });
        expect(
            placeObject(level(), shelf, [3.1, 4.5], { rotation: 450, free: true, grid }),
        ).toEqual({
            position: [3.1, 4.5],
            rotation: 90,
        });
    });

    it('never stands against the outside face of an outer Wall, off the floor', () => {
        const editor = createEditor(createSpace({ name: 'Shop', kind: 'store', size: [20, 20] }));
        const levelId = editor.getDocument().levels[0]!.id;
        // Along the Outline's south edge: its outside is off the floor.
        editor.exec({ type: 'wall.add', levelId, id: 'E', a: [0, 0], b: [10, 0], thickness: 0.2 });
        const outer = editor.getDocument().levels[0]!;
        expect(
            placeObject(outer, shelf, [3, -0.4], { rotation: 0, free: false, grid }).wallId,
        ).toBeUndefined();
        expect(
            placeObject(outer, shelf, [3, 0.4], { rotation: 0, free: false, grid }),
        ).toMatchObject({
            wallId: 'E',
            position: [3, 0.3],
            rotation: 180,
        });
    });

    it('keeps clear of the Wall it meets at a corner', () => {
        const editor = createEditor(createSpace({ name: 'Shop', kind: 'store', size: [20, 20] }));
        const levelId = editor.getDocument().levels[0]!.id;
        // An inside corner at (10, 10): one Wall along y = 10, one up x = 10, 0.2 m thick.
        editor.exec({ type: 'wall.add', levelId, a: [4, 10], b: [10, 10], thickness: 0.2 });
        editor.exec({ type: 'wall.add', levelId, a: [10, 10], b: [10, 16], thickness: 0.2 });
        const corner = editor.getDocument().levels[0]!;
        const placed = placeObject(corner, shelf, [9.8, 9.6], { rotation: 0, free: false, grid });
        // Its east end at the other Wall's face, x = 9.9, not its centre line.
        expect(placed.position).toEqual([9.3, 9.7]);
    });

    it('stands end-on to a Wall with a quarter turn, its side flush', () => {
        const placed = placeObject(level(), shelf, [3, 4.2], {
            rotation: 90,
            turnsAtWall: 1,
            free: false,
            grid,
        });
        // Faces east along the Wall; 1.2 m deep from the face at y = 4.9.
        expect(placed).toEqual({ position: [3, 4.3], rotation: 90, wallId: 'W' });
    });

    it('never pulls a chair to a Wall: it belongs at a desk', () => {
        const placed = placeObject(level(), 'chair-office', [3.1, 4.6], {
            rotation: 0,
            free: false,
            grid,
        });
        expect(placed).toEqual({ position: [3, 4.5], rotation: 0 });
    });
});
