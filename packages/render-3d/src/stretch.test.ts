import { describe, expect, it } from 'vitest';
import { NO_STRETCH, repeatOffsets, stretchAttribute, stretchX } from './stretch.ts';

describe('Objects of adaptive length in 3D (ADR-0044)', () => {
    it('stretches nothing at the model’s own length, or without a stretch', () => {
        const ends: [number, number] = [0.1, 0.3];
        expect(stretchAttribute({ length: 1.6, ends }, [-0.8, 0.8])).toEqual(NO_STRETCH);
        expect(stretchAttribute(undefined, [-0.8, 0.8])).toEqual(NO_STRETCH);
    });

    it('moves the ends out unchanged and fills the new middle: a 1.6 m counter made 3 m', () => {
        const at = stretchAttribute({ length: 3, ends: [0.1, 0.3] }, [-0.8, 0.8]);
        expect(at[0]).toBeCloseTo(1.4);
        expect(at[1]).toBeCloseTo(-0.7);
        expect(at[2]).toBeCloseTo(0.5);
        // The ends keep their shape: each vertex in them moves out by half the extra length.
        expect(stretchX(-0.8, at)).toBeCloseTo(-1.5);
        expect(stretchX(-0.7, at)).toBeCloseTo(-1.4);
        expect(stretchX(0.5, at)).toBeCloseTo(1.2);
        expect(stretchX(0.8, at)).toBeCloseTo(1.5);
        // The middle, 1.2 m, now spans 2.6 m, evenly.
        expect(stretchX(-0.1, at)).toBeCloseTo(-1.4 + 2.6 / 2);
    });

    it('shortens the middle the same way, the ends kept', () => {
        const at = stretchAttribute({ length: 1, ends: [0.1, 0.1] }, [-0.8, 0.8]);
        expect(stretchX(-0.8, at)).toBeCloseTo(-0.5);
        expect(stretchX(-0.7, at)).toBeCloseTo(-0.4);
        expect(stretchX(0.8, at)).toBeCloseTo(0.5);
    });

    it('puts another pedestal along a long table, never more than 1.8 m apart, none at its own length', () => {
        const table = (length: number) =>
            stretchAttribute({ length, ends: [0.6, 0.6] }, [-1.2, 1.2]);
        expect(repeatOffsets(table(2.4), 1.8)).toEqual([]);
        expect(repeatOffsets(table(3), 1.8)).toEqual([]);
        // 3.8 m: a 2.6 m middle, from -1.3 to 1.3, gets one copy in the centre.
        expect(repeatOffsets(table(3.8), 1.8)).toEqual([0]);
        // 6 m: a 4.8 m middle gets two, evenly: at -0.8 and 0.8.
        const six = repeatOffsets(table(6), 1.8);
        expect(six).toHaveLength(2);
        expect(six[0]).toBeCloseTo(-0.8);
        expect(six[1]).toBeCloseTo(0.8);
        for (let length = 1.6; length <= 6; length += 0.1) {
            const at = table(length);
            const middle = at[2] - at[1] + at[0];
            const copies = repeatOffsets(at, 1.8);
            expect(middle / (copies.length + 1), `${length.toFixed(1)} m`).toBeLessThanOrEqual(
                1.8 + 1e-6,
            );
        }
    });

    it('gives a bench of desks a pair of legs at most every 1.6 m of its middle', () => {
        const desk = (length: number) =>
            stretchAttribute({ length, ends: [0.1, 0.1] }, [-0.8, 0.8]);
        expect(repeatOffsets(desk(1.6), 1.6)).toEqual([]);
        expect(repeatOffsets(desk(2.5), 1.6)).toHaveLength(1);
        expect(repeatOffsets(desk(4.8), 1.6)).toHaveLength(2);
    });
});
