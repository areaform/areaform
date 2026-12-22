import type { OverlayItem } from '@areaform/render-2d';
import { describe, expect, it } from 'vitest';
import { harness } from '../testing.ts';

/** A counter (0.8–4 m, 1.64 m of its own, its top included) at (10, 5), selected, on a grid of 0.5 m. */
function counter(rotation = 0, type = 'counter-1.6m') {
    const h = harness('exhibition');
    const { levelId } = h;
    h.editor.exec({ type: 'space.update', changes: { grid: { step: 0.5, snap: true } } });
    h.editor.exec({
        type: 'object.add',
        levelId,
        object: { id: 'C', type, position: [10, 5], rotation },
    });
    h.controller.select([{ kind: 'object', id: 'C', levelId }]);
    const object = () => h.level().objects!.find((o) => o.id === 'C')!;
    const ends = () =>
        h.controller
            .getState()
            .overlay.filter(
                (i): i is Extract<OverlayItem, { type: 'marker' }> =>
                    i.type === 'marker' && i.kind === 'edge',
            )
            .map((i) => i.position);
    return { ...h, object, ends };
}

describe('an Object’s end handles (ADR-0044)', () => {
    it('shows one on each end of a Type that stretches, and none on any other', () => {
        const ends = counter().ends();
        expect(ends).toHaveLength(2);
        expect(ends[0]![0]).toBeCloseTo(9.18);
        expect(ends[1]![0]).toBeCloseTo(10.82);
        expect(counter(0, 'sofa-2m').ends()).toEqual([]);
    });

    it('shows none on several selected, or on one too small on screen to hold them', () => {
        const h = counter();
        h.controller.setZoom(20);
        expect(h.ends()).toEqual([]);
        h.controller.setZoom(50);
        expect(h.ends()).toHaveLength(2);
        h.editor.exec({
            type: 'object.add',
            levelId: h.levelId,
            object: { id: 'P', type: 'plant-pot', position: [3, 3], rotation: 0 },
        });
        h.controller.select(
            ['C', 'P'].map((id) => ({ kind: 'object' as const, id, levelId: h.levelId })),
        );
        expect(h.ends()).toEqual([]);
    });

    it('drags one end to whole grid steps of length, the other staying, as one undo step', () => {
        const h = counter();

        h.drag([10.82, 5], [11.75, 5.2]);

        // 1.64 m and 0.93 m more, to the nearest half metre; its left end still at 9.18.
        expect(h.object()).toMatchObject({ length: 2.5, position: [10.43, 5], rotation: 0 });
        h.key('z', { meta: true });
        expect(h.object()).toEqual({
            id: 'C',
            type: 'counter-1.6m',
            position: [10, 5],
            rotation: 0,
        });
    });

    it('changes nothing when a press on a handle slips less than half a step', () => {
        const h = counter();
        const before = h.editor.getDocument();
        h.drag([10.82, 5], [10.95, 5]);
        expect(h.editor.getDocument()).toEqual(before);
    });

    it('drags the other end, and a turned Object along itself', () => {
        const left = counter();
        left.drag([9.18, 5], [8.8, 5]);
        expect(left.object()).toMatchObject({ length: 2, position: [9.82, 5] });

        const turned = counter(90);
        turned.drag([10, 5.82], [10.4, 6.8]);
        expect(turned.object()).toMatchObject({ length: 2.5, position: [10, 5.43] });
    });

    it('keeps within the Type’s range, the other end still in place', () => {
        const long = counter();
        long.drag([10.82, 5], [18, 5]);
        expect(long.object()).toMatchObject({ length: 4, position: [11.18, 5] });

        // Dragged past the other end it stops at the shortest, never turning over.
        const short = counter();
        short.drag([10.82, 5], [5, 5]);
        expect(short.object()).toMatchObject({ length: 0.8, position: [9.58, 5] });
    });

    it('goes freely with Alt, and Esc puts it back with nothing to undo', () => {
        const free = counter();
        free.drag([10.82, 5], [11.03, 5], { alt: true });
        expect(free.object().length).toBeCloseTo(1.85);

        const h = counter();
        const before = h.editor.getDocument();
        h.controller.pointerDown({ point: [10.82, 5] });
        h.controller.pointerMove({ point: [12.2, 5] });
        expect(h.object().length).toBe(3);
        h.key('Escape');
        expect(h.editor.getDocument()).toEqual(before);
    });

    it('takes a click that slips for no drag, with the grid off too', () => {
        const h = counter();
        h.editor.exec({ type: 'space.update', changes: { grid: { step: 0.5, snap: false } } });
        const before = h.editor.getDocument();
        // 2 px at 50 px/m; then a real drag, free of the grid.
        h.drag([10.82, 5], [10.86, 5]);
        expect(h.editor.getDocument()).toBe(before);
        h.drag([10.82, 5], [11.02, 5]);
        expect(h.object().length).toBeCloseTo(1.84);
    });
});
