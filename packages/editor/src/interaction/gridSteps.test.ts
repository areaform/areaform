import { describe, expect, it } from 'vitest';
import { createTranslator } from '../i18n/index.ts';
import { nearestStep, onLadder, stepChoices, stepForZone, stepLabel } from './gridSteps.ts';

const en = createTranslator('en');
const FOOT = 0.3048;
const INCH = 0.0254;

describe('grid steps', () => {
    it('picks the coarsest step that fits ten times across, never past the Preset’s', () => {
        expect(stepForZone(20, 0.5, 'metric')).toBe(0.5);
        expect(stepForZone(5, 1, 'metric')).toBe(0.5);
        expect(stepForZone(3, 0.5, 'metric')).toBe(0.25);
        expect(stepForZone(1.2, 1, 'metric')).toBe(0.1);
        expect(stepForZone(0.6, 1, 'metric')).toBe(0.05);
    });

    it('picks from feet and inches when feet are shown', () => {
        expect(stepForZone(1.2, 1, 'imperial')).toBeCloseTo(3 * INCH);
        expect(stepForZone(20, 0.5, 'imperial')).toBeCloseTo(FOOT);
    });

    it('shows a step stored a hair off the ladder as the ladder’s own', () => {
        const sixInches = 0.1524;
        expect(onLadder('imperial', sixInches)).toBe(6 * INCH);
        expect(stepChoices('imperial', sixInches)).toHaveLength(7);
        expect(onLadder('metric', 0.3)).toBe(0.3);
    });

    it('keeps a step off the ladder among the choices, in its place', () => {
        expect(stepChoices('metric', 0.3)).toEqual([5, 2, 1, 0.5, 0.3, 0.25, 0.1, 0.05]);
        expect(stepChoices('metric', 0.5)).toHaveLength(7);
    });

    it('names steps in the units shown', () => {
        expect(stepLabel(0.25, 'metric', en)).toBe('0.25 m');
        expect(stepLabel(2 * FOOT, 'imperial', en)).toBe("2'");
        expect(stepLabel(6 * INCH, 'imperial', en)).toBe('6"');
        expect(nearestStep('imperial', 0.5)).toBeCloseTo(2 * FOOT);
    });
});
