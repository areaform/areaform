import type { OverlayItem } from '@areaform/render-2d';
import { footprintOf } from '@areaform/objects';
import { describe, expect, it } from 'vitest';
import { harness } from '../testing.ts';

const meta = { meta: true };

/**
 * Booth Z1 (2,2)–(6,6) with a desk at (4,4) facing south and a chair pushed under it from the
 * south; a pot plant on its own at (9,9).
 */
function scene() {
    const h = harness('exhibition');
    const { levelId } = h;
    const run = (command: Parameters<typeof h.editor.exec>[0]) => {
        const result = h.editor.exec(command);
        if (!result.ok) throw new Error(JSON.stringify(result.errors));
    };
    const square = (x: number, y: number, size: number) => [
        [x, y] as [number, number],
        [x + size, y] as [number, number],
        [x + size, y + size] as [number, number],
        [x, y + size] as [number, number],
    ];
    run({ type: 'zone.add', levelId, zone: { id: 'Z1', shape: { outer: square(2, 2, 4) } } });
    const add = (id: string, type: string, position: [number, number], rotation = 0) =>
        run({ type: 'object.add', levelId, object: { id, type, position, rotation } });
    add('desk', 'desk-1.6m', [4, 4]);
    add('chair', 'chair-office', [4, 3.5], 180);
    add('plant', 'plant-pot', [9, 9]);
    const ref = (id: string) => ({ kind: 'object' as const, id, levelId });
    const object = (id: string) => h.level().objects?.find((o) => o.id === id);
    return { ...h, ref, object };
}

describe('Objects in the Editor (ADR-0040)', () => {
    it('selects an Object on click rather than the Zone under it, the desk over its chair', () => {
        const s = scene();

        s.click([4, 4.2]);
        expect(s.controller.getState().selection).toEqual([s.ref('desk')]);
        // Under the desk's front edge the chair is pushed in: the desk, drawn on top, wins.
        s.click([4, 3.7]);
        expect(s.controller.getState().selection).toEqual([s.ref('desk')]);
        s.click([4, 3.3]);
        expect(s.controller.getState().selection).toEqual([s.ref('chair')]);
        s.click([2.3, 5.7]);
        expect(s.controller.getState().selection).toEqual([
            { kind: 'zone', id: 'Z1', levelId: s.levelId },
        ]);
    });

    it('drags an Object by grid steps as one undo step', () => {
        const s = scene();

        s.drag([4, 4.2], [5, 4.2]);

        expect(s.object('desk')!.position).toEqual([5, 4]);
        s.key('z', meta);
        expect(s.object('desk')!.position).toEqual([4, 4]);
    });

    it('turns a lone Object a quarter in place with R, and back with Shift+R', () => {
        const s = scene();
        s.click([4, 4.2]);

        s.key('r');
        expect(s.object('desk')).toMatchObject({ position: [4, 4], rotation: 90 });
        s.key('R', { shift: true });
        expect(s.object('desk')).toMatchObject({ position: [4, 4], rotation: 0 });
    });

    it('turns Objects with the rest of a selection, round one pivot', () => {
        const s = scene();
        s.controller.select([s.ref('desk'), s.ref('plant')]);

        s.key('r');

        const desk = s.object('desk')!;
        const plant = s.object('plant')!;
        expect(desk.rotation).toBe(90);
        expect(plant.rotation).toBe(90);
        // They kept their distance apart, turned about one pivot.
        expect(
            Math.hypot(desk.position[0] - plant.position[0], desk.position[1] - plant.position[1]),
        ).toBeCloseTo(Math.hypot(5, 5));
    });

    it('deletes the selected Object, and cut and paste bring it back, selected', () => {
        const s = scene();
        s.click([9, 9]);
        expect(s.key('Delete')).toBe(true);
        expect(s.object('plant')).toBeUndefined();
        s.key('z', meta);

        s.click([9, 9]);
        s.key('x', meta);
        expect(s.object('plant')).toBeUndefined();
        s.key('v', meta);
        const pasted = s.level().objects!.find((o) => o.type === 'plant-pot')!;
        // A cut is pasted where it was, as every other Element is.
        expect(pasted.position).toEqual([9, 9]);
        expect(s.controller.getState().selection).toEqual([s.ref(pasted.id)]);
    });

    it('box-selects Objects lying wholly inside the box', () => {
        const s = scene();

        s.drag([8, 8], [10, 10]);

        expect(s.controller.getState().selection).toEqual([s.ref('plant')]);
    });

    it('turns by 15° steps with the handle, catching a slanted Wall, and freely with Alt', () => {
        const s = scene();
        // A Wall at 30° from the X axis, well away from the desk.
        s.editor.exec({
            type: 'wall.add',
            levelId: s.levelId,
            a: [10, 0],
            b: [10 + 4 * Math.cos(Math.PI / 6), 4 * Math.sin(Math.PI / 6)],
            thickness: 0.2,
        });
        const turnBy = (degrees: number, alt = false, steps = 1) => {
            s.controller.select([s.ref('desk')]);
            const [cx, cy] = s.object('desk')!.position;
            // The handle is above the frame; turn about the desk's centre by dragging round it.
            const handle = s.controller
                .getState()
                .overlay.find(
                    (i): i is Extract<OverlayItem, { type: 'marker' }> =>
                        i.type === 'marker' && i.kind === 'node',
                )!.position;
            const r = Math.hypot(handle[0] - cx, handle[1] - cy);
            const start = Math.atan2(handle[1] - cy, handle[0] - cx);
            const end = start + (degrees * Math.PI) / 180;
            s.controller.pointerDown({ point: handle });
            for (let i = 1; i <= steps; i++) {
                const at = start + ((end - start) * i) / steps;
                s.controller.pointerMove({
                    point: [cx + r * Math.cos(at), cy + r * Math.sin(at)],
                    alt,
                });
            }
            s.controller.pointerUp({
                point: [cx + r * Math.cos(end), cy + r * Math.sin(end)],
                alt,
            });
            return s.object('desk')!.rotation;
        };
        expect(turnBy(17)).toBe(15);
        s.key('z', meta);
        // 32° is within 3° of the Wall's 30°: the desk lines up with it.
        expect(turnBy(32)).toBe(30);
        s.key('z', meta);
        expect(turnBy(122)).toBe(120);
        s.key('z', meta);
        expect(turnBy(17.3, true)).toBe(17.3);
        s.key('z', meta);
        // Many small steps of a free turn round once, at the end, not at every step.
        expect(turnBy(17.33, true, 40)).toBe(17.3);
        s.key('z', meta);
        // Away from Walls an Object goes to whole 15° angles, so one at 67.2° comes back to 90°.
        s.editor.exec({
            type: 'object.update',
            levelId: s.levelId,
            objectId: 'desk',
            changes: { rotation: 67.2 },
        });
        expect(turnBy(21, false, 10)).toBe(90);
    });

    it('turns a Zone selected with an Object in plain 15° steps, without catching Walls', () => {
        const s = scene();
        s.controller.select([s.ref('desk'), { kind: 'zone', id: 'Z1', levelId: s.levelId }]);
        const before = s.level().zones[0]!.shape.outer[0]!;
        const handle = s.controller
            .getState()
            .overlay.find(
                (i): i is Extract<OverlayItem, { type: 'marker' }> =>
                    i.type === 'marker' && i.kind === 'node',
            )!.position;
        const centre: [number, number] = [4, 4];
        const r = Math.hypot(handle[0] - centre[0], handle[1] - centre[1]);
        const end = Math.atan2(handle[1] - centre[1], handle[0] - centre[0]) + (17 * Math.PI) / 180;
        s.drag(handle, [centre[0] + r * Math.cos(end), centre[1] + r * Math.sin(end)]);
        // 17° became 15°, about the selection's centre: the desk too, from its 0°.
        expect(s.object('desk')!.rotation).toBe(15);
        expect(s.level().zones[0]!.shape.outer[0]).not.toEqual(before);
    });
});

describe('the Object tool', () => {
    it('places the picked Type with each click, selected, one undo each, and Esc stops', () => {
        const s = scene();
        s.controller.setObjectType('plant-pot');
        expect(s.controller.getState().tool).toBe('object');

        s.move([8.1, 2.1]);
        expect(s.controller.getState().overlay.some((i) => i.type === 'polygon')).toBe(true);
        s.click([8.1, 2.1]);
        s.click([10, 2]);

        const plants = s.level().objects!.filter((o) => o.type === 'plant-pot');
        expect(plants.map((p) => p.position)).toEqual([
            [9, 9],
            [8, 2],
            [10, 2],
        ]);
        expect(s.controller.getState().selection).toEqual([s.ref(plants[2]!.id)]);
        s.key('z', meta);
        expect(s.level().objects!.filter((o) => o.type === 'plant-pot')).toHaveLength(2);

        s.key('Escape');
        expect(s.controller.getState().objectType).toBeNull();
        expect(s.controller.getState().tool).toBe('object');
    });

    it('turns the Object being placed with R before it goes down', () => {
        const s = scene();
        s.controller.setObjectType('desk-1.6m');
        s.move([10, 10]);
        s.key('r');
        s.click([10, 10]);

        expect(s.level().objects!.at(-1)).toMatchObject({ type: 'desk-1.6m', rotation: 90 });
    });

    it('stands an Object placed near a Wall against it, facing away', () => {
        const s = scene();
        s.editor.exec({
            type: 'wall.add',
            levelId: s.levelId,
            a: [0, 10],
            b: [12, 10],
            thickness: 0.2,
        });
        s.controller.setObjectType('desk-1.6m');
        s.click([6.2, 9.4]);

        // Back to the face at y = 9.9, half its 0.8 m depth in, front to the south.
        expect(s.level().objects!.at(-1)).toMatchObject({ position: [6, 9.5], rotation: 0 });
    });

    it('without a Type picks, boxes and moves Objects only, never the Zone under them', () => {
        const s = scene();
        s.controller.setTool('object');

        // On the booth's floor, away from its Objects: nothing, and a drag there boxes.
        s.click([2.3, 5.7]);
        expect(s.controller.getState().selection).toEqual([]);
        s.drag([2.1, 2.1], [10, 10]);
        expect(s.controller.getState().selection.map((r) => r.kind)).toEqual([
            'object',
            'object',
            'object',
        ]);
        expect(s.level().zones[0]!.shape.outer[0]).toEqual([2, 2]);

        s.click([9, 9]);
        expect(s.controller.getState().selection).toEqual([s.ref('plant')]);
    });

    it('drags a lone Object flush against a Wall it comes near, in any tool', () => {
        const s = scene();
        s.editor.exec({
            type: 'wall.add',
            levelId: s.levelId,
            a: [0, 10],
            b: [12, 10],
            thickness: 0.2,
        });

        s.drag([9, 9], [9, 9.6]);

        // Its back against the Wall's face at y = 9.9, facing away from it (south).
        const depth = footprintOf('plant-pot')[1];
        expect(s.object('plant')).toMatchObject({
            position: [9, Number((9.9 - depth / 2).toFixed(6))],
            rotation: 0,
        });
        s.key('z', meta);
        expect(s.object('plant')!.position).toEqual([9, 9]);
    });

    it('lets go of Zones and other Elements selected when it is picked', () => {
        const s = scene();
        s.controller.select([{ kind: 'zone', id: 'Z1', levelId: s.levelId }, s.ref('plant')]);

        s.controller.setTool('object');
        expect(s.controller.getState().selection).toEqual([s.ref('plant')]);
        // Nor can a host select one in it: the Object tool is for Objects only.
        s.controller.select([{ kind: 'zone', id: 'Z1', levelId: s.levelId }]);
        expect(s.controller.getState().selection).toEqual([]);
        expect(s.key('Delete')).toBe(false);
        expect(s.level().zones).toHaveLength(1);
    });

    it('starts each picked Type unturned, whatever R did to the one before', () => {
        const s = scene();
        s.controller.setObjectType('desk-1.6m');
        s.move([10, 7]);
        s.key('r');
        s.controller.setObjectType('plant-pot');
        s.click([12, 7]);

        expect(s.level().objects!.at(-1)).toMatchObject({ type: 'plant-pot', rotation: 0 });
    });

    describe('a Zone with Objects in it', () => {
        const zone = (levelId: string) => ({ kind: 'zone' as const, id: 'Z1', levelId });

        it('carries the Objects standing in it when dragged, as one undo step', () => {
            const s = scene();
            s.click([2.3, 5.7]);

            s.drag([2.3, 5.7], [4.3, 6.7]);

            expect(s.object('desk')!.position).toEqual([6, 5]);
            expect(s.object('chair')!.position).toEqual([6, 4.5]);
            // The plant stands outside the booth: it stays.
            expect(s.object('plant')!.position).toEqual([9, 9]);
            s.key('z', meta);
            expect(s.object('desk')!.position).toEqual([4, 4]);
            expect(s.object('chair')!.position).toEqual([4, 3.5]);
        });

        it('leaves them where they stand while Alt is held', () => {
            const s = scene();
            s.click([2.3, 5.7]);

            s.drag([2.3, 5.7], [4.3, 6.7], { alt: true });

            expect(s.level().zones[0]!.shape.outer[0]).toEqual([4, 3]);
            expect(s.object('desk')!.position).toEqual([4, 4]);
            expect(s.object('chair')!.position).toEqual([4, 3.5]);
        });

        it('moves a selected Object once, not again as carried', () => {
            const s = scene();
            s.controller.select([zone(s.levelId), s.ref('desk')]);

            s.drag([2.3, 5.7], [3.3, 5.7]);

            expect(s.object('desk')!.position).toEqual([5, 4]);
        });

        it('copies with the Objects standing in it', () => {
            const s = scene();
            s.controller.select([zone(s.levelId)]);

            s.key('d', meta);

            expect(s.level().zones).toHaveLength(2);
            expect(
                s
                    .level()
                    .objects!.map((o) => o.type)
                    .sort(),
            ).toEqual(['chair-office', 'chair-office', 'desk-1.6m', 'desk-1.6m', 'plant-pot']);
        });

        it("leaves the original's Objects when its duplicate is dragged off it", () => {
            const s = scene();
            s.controller.select([zone(s.levelId)]);
            // The copy lands one step off, over the original, selected with its own Objects.
            s.key('d', meta);

            s.drag([3.3, 4.7], [9.3, 4.7]);

            expect(s.object('desk')!.position).toEqual([4, 4]);
            expect(s.object('chair')!.position).toEqual([4, 3.5]);
            const copies = s
                .level()
                .objects!.filter((o) => !['desk', 'chair', 'plant'].includes(o.id));
            expect(copies.map((o) => o.position).sort()).toEqual(
                [
                    [11, 3],
                    [11, 2.5],
                ].sort(),
            );
        });

        it('moves no Object two Zones of one size share, unless both go', () => {
            const s = scene();
            s.controller.select([zone(s.levelId)]);
            s.key('d', meta);
            const copy = s.controller.getState().selection.find((r) => r.kind === 'zone')!;
            s.controller.select([copy]);

            s.drag([3.3, 4.7], [9.3, 4.7]);

            // The original's desk stands in both: it stays, never dragged off with the copy.
            expect(s.object('desk')!.position).toEqual([4, 4]);
        });

        it("keeps a booth's Objects with the booth, not the hall round it", () => {
            const s = scene();
            s.editor.exec({
                type: 'zone.add',
                levelId: s.levelId,
                zone: {
                    id: 'hall',
                    shape: {
                        outer: [
                            [1, 1],
                            [15, 1],
                            [15, 9.5],
                            [1, 9.5],
                        ],
                    },
                },
            });
            s.controller.select([{ kind: 'zone', id: 'hall', levelId: s.levelId }]);

            s.drag([12, 2], [13, 2]);

            // The plant stands in the hall only: it goes; the desk belongs to the booth.
            expect(s.object('plant')!.position).toEqual([10, 9]);
            expect(s.object('desk')!.position).toEqual([4, 4]);
        });

        it("turns the Objects in it with R, about the Zone's centre", () => {
            const s = scene();
            s.controller.select([zone(s.levelId)]);

            s.key('r');

            // The booth's centre is (4, 4): the desk stays there, turned; the chair swings round.
            expect(s.object('desk')).toMatchObject({ position: [4, 4], rotation: 90 });
            expect(s.object('chair')).toMatchObject({ position: [4.5, 4], rotation: 270 });
            expect(s.object('plant')).toMatchObject({ position: [9, 9], rotation: 0 });
        });

        it('turns it alone by the handle while Alt is held', () => {
            const s = scene();
            s.controller.select([zone(s.levelId)]);
            const handle = s.controller
                .getState()
                .overlay.find((i) => i.type === 'marker' && i.kind === 'node') as {
                position: [number, number];
            };
            const [cx, cy] = [4, 4];
            const radius = handle.position[1] - cy;
            const to: [number, number] = [cx - radius, cy];

            s.drag(handle.position, to, { alt: true });
            expect(s.object('desk')).toMatchObject({ position: [4, 4], rotation: 0 });

            s.key('z', meta);
            s.drag(handle.position, to);
            expect(s.object('desk')!.rotation).toBe(90);
        });
    });

    describe('a catalogue card dragged onto the plan', () => {
        it('shows the ghost over the plan and places one where it is dropped, then stops', () => {
            const s = scene();

            s.controller.dragObject('plant-pot', [12.2, 7.1]);
            expect(s.controller.getState().tool).toBe('object');
            expect(s.controller.getState().overlay.length).toBeGreaterThan(0);
            s.controller.dragObject('plant-pot', null);
            expect(s.controller.getState().overlay).toEqual([]);
            s.controller.dropObject('plant-pot', [12.2, 7.1]);

            const placed = s.level().objects!.at(-1)!;
            expect(placed).toMatchObject({ type: 'plant-pot', position: [12, 7] });
            expect(s.controller.getState().selection).toEqual([s.ref(placed.id)]);
            expect(s.controller.getState().objectType).toBeNull();
            expect(s.controller.getState().overlay).toEqual([]);
        });

        it('places nothing dropped off the plan, and keeps the Type picked before', () => {
            const s = scene();
            s.controller.setObjectType('desk-1.6m');
            const count = s.level().objects!.length;

            s.controller.dragObject('plant-pot', [12, 7]);
            s.controller.dropObject('plant-pot', null);

            expect(s.level().objects).toHaveLength(count);
            expect(s.controller.getState().objectType).toBe('desk-1.6m');
        });
    });
});
