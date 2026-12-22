import { describe, expect, it } from 'vitest';
import { harness } from '../testing.ts';

/** A hall with booth A (3 × 3 m, with a stand) against booth B on its east side; A selected. */
function row() {
    const h = harness('exhibition');
    const booth = (id: string, x: number) => ({
        id,
        category: 'booth',
        shape: {
            outer: [
                [x, 4],
                [x + 3, 4],
                [x + 3, 7],
                [x, 7],
            ] as [number, number][],
        },
    });
    h.editor.exec({
        type: 'zone.add',
        levelId: h.levelId,
        zone: { ...booth('A', 2), stand: { style: 'shell' } },
    });
    h.editor.exec({ type: 'zone.add', levelId: h.levelId, zone: booth('B', 5) });
    h.controller.select([{ kind: 'zone', id: 'A', levelId: h.levelId }]);
    const stand = () => h.level().zones.find((z) => z.id === 'A')!.stand;
    return { ...h, stand };
}

describe('Opening and closing a stand’s sides (ADR-0043)', () => {
    it('switches each side clicked, one undo step each, and stays on for the next', () => {
        const h = row();
        h.controller.pickStandSides('A');
        expect(h.controller.getState().tool).toBe('stand-side');

        h.click([4.95, 5.5]); // the east side, against B: closed, so it opens
        expect(h.stand()).toEqual({ style: 'shell', sides: { 1: true } });
        h.click([3.5, 4.05]); // the south side, open to the hall: it closes
        expect(h.stand()).toEqual({ style: 'shell', sides: { 0: false, 1: true } });
        expect(h.controller.getState().tool).toBe('stand-side');

        h.editor.undo();
        expect(h.stand()).toEqual({ style: 'shell', sides: { 1: true } });
    });

    it('ends with Esc, and leaves the stand as it is', () => {
        const h = row();
        h.controller.pickStandSides('A');
        h.key('Escape');
        expect(h.controller.getState().tool).toBe('select');
        expect(h.stand()).toEqual({ style: 'shell' });
    });

    it('ends, as Furnish does, on another selection, in 3D, or when the stand is removed', () => {
        const h = row();
        h.controller.pickStandSides('A');
        h.controller.select([{ kind: 'zone', id: 'B', levelId: h.levelId }]);
        expect(h.controller.getState().tool).toBe('select');

        h.controller.select([{ kind: 'zone', id: 'A', levelId: h.levelId }]);
        h.controller.pickStandSides('A');
        h.controller.setView('3d');
        expect(h.controller.getState().tool).toBe('select');

        h.controller.setView('2d');
        h.controller.pickStandSides('A');
        h.editor.exec({
            type: 'zone.update',
            levelId: h.levelId,
            zoneId: 'A',
            changes: { stand: undefined },
        });
        expect(h.controller.getState().tool).toBe('select');
    });
});
