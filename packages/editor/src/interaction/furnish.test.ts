import { describe, expect, it } from 'vitest';
import { harness } from '../testing.ts';

/** An office with a 10 × 8 m meeting room drawn as a Zone, no Walls round it, selected. */
function meetingRoom() {
    const h = harness('office');
    h.editor.exec({
        type: 'zone.add',
        levelId: h.levelId,
        zone: {
            id: 'room',
            category: 'meeting-room',
            label: 'Room 3',
            shape: {
                outer: [
                    [2, 1],
                    [12, 1],
                    [12, 9],
                    [2, 9],
                ],
            },
        },
    });
    h.controller.select([{ kind: 'zone', id: 'room', levelId: h.levelId }]);
    return h;
}

const ghosts = (h: ReturnType<typeof harness>) =>
    h.controller.getState().overlay.filter((item) => item.type === 'polygon').length;

describe('Furnish in the Editor', () => {
    it('shows the proposal as ghosts, and adds it in one step to undo', () => {
        const h = meetingRoom();
        h.controller.startFurnish('room');
        const furnish = h.controller.getState().furnish!;
        expect(furnish).toMatchObject({ zoneId: 'room', side: null, variant: 0, replaces: 0 });
        expect(furnish.objects).toBe(15); // a table made to the room and fourteen chairs
        expect(ghosts(h)).toBe(15);
        expect(h.level().objects ?? []).toHaveLength(0);

        h.controller.applyFurnish();
        expect(h.level().objects).toHaveLength(15);
        expect(h.controller.getState().furnish).toBeNull();
        expect(ghosts(h)).toBe(0);
        h.editor.undo();
        expect(h.level().objects ?? []).toHaveLength(0);
    });

    it('asks before replacing the Zone’s own Objects', () => {
        const h = meetingRoom();
        h.controller.startFurnish('room');
        h.controller.applyFurnish();
        h.controller.startFurnish('room');
        expect(h.controller.getState().furnish!.replaces).toBe(15);

        h.controller.applyFurnish();
        expect(h.controller.getState().furnish!.confirm).toBe(true);
        expect(h.level().objects).toHaveLength(15);
        // Cancel goes back to the proposal, not away from it.
        h.controller.cancelFurnish();
        expect(h.controller.getState().furnish).toMatchObject({ confirm: false });

        h.controller.applyFurnish(true);
        expect(h.level().objects).toHaveLength(15);
        expect(h.controller.getState().furnish).toBeNull();
    });

    it('runs the rows along a side picked by a click, and shuffles', () => {
        const h = meetingRoom();
        h.controller.startFurnish('room');
        h.controller.pickFurnishSide();
        expect(h.controller.getState().tool).toBe('furnish-side');
        h.click([2.1, 5]); // the west side, from (2,9) to (2,1): the fourth in the outline
        const state = h.controller.getState();
        expect(state.tool).toBe('select');
        expect(state.furnish).toMatchObject({ side: 3 });
        // The table now stands north–south, along the west side.
        h.controller.applyFurnish();
        const table = h.level().objects!.find((o) => o.type === 'table-meeting-2.4m')!;
        expect(table.rotation % 180).toBe(90);

        h.controller.startFurnish('room');
        h.controller.shuffleFurnish();
        expect(h.controller.getState().furnish!.variant).toBe(1);
    });

    it('ends when another Element is selected, in 3D, or on another Level', () => {
        const h = meetingRoom();
        h.controller.startFurnish('room');
        h.controller.select([]);
        expect(h.controller.getState().furnish).toBeNull();
        expect(ghosts(h)).toBe(0);

        h.controller.select([{ kind: 'zone', id: 'room', levelId: h.levelId }]);
        h.controller.startFurnish('room');
        h.controller.setView('3d');
        expect(h.controller.getState().furnish).toBeNull();
    });

    it('proposes nothing for a Zone whose Category has no rule', () => {
        const h = meetingRoom();
        h.editor.exec({
            type: 'zone.update',
            levelId: h.levelId,
            zoneId: 'room',
            changes: { category: 'wc' },
        });
        h.controller.startFurnish('room');
        expect(h.controller.getState().furnish).toBeNull();
    });
});
