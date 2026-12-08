import { describe, expect, it } from 'vitest';
import { contrastRatio, READABLE_CONTRAST } from './contrast.ts';

describe('contrast for the brand colour', () => {
    it('measures from 1 to 21', () => {
        expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21);
        expect(contrastRatio('#777777', '#777777')).toBeCloseTo(1);
    });

    it("reads white on Areaform's blue, not on a light yellow", () => {
        expect(contrastRatio('#2f6fdb', '#ffffff')).toBeGreaterThan(READABLE_CONTRAST);
        expect(contrastRatio('#f5d547', '#ffffff')).toBeLessThan(READABLE_CONTRAST);
    });
});
