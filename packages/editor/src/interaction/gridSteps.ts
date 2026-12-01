// The grid steps people pick from (ADR-0034): a ladder in the units shown, in metres or in feet and
// inches, though Documents always store metres. A Space made inside a Zone takes the step that
// fits the Zone, so a 1.2 m shelf is not drawn on a 1 m grid.
import { METRES_PER_FOOT, METRES_PER_INCH } from '@areaform/view';
import type { Translator } from '../i18n/index.ts';
import { formatDecimal, type DisplayUnits } from './units.ts';

const METRIC = [5, 2, 1, 0.5, 0.25, 0.1, 0.05];
const IMPERIAL = [
    ...[10, 5, 2, 1].map((feet) => feet * METRES_PER_FOOT),
    ...[6, 3, 1].map((inches) => inches * METRES_PER_INCH),
];

/** The shortest side, metres, a Zone must have for a plan of its own to be made for it. */
export const MIN_INNER_SIDE = 0.5;

/** How many steps at least the shorter side of a Zone holds in the plan made for it. */
const STEPS_ACROSS = 10;

const same = (a: number, b: number) => Math.abs(a - b) < 1e-9;

/** The ladder in `units`, metres, coarsest first. */
export function gridSteps(units: DisplayUnits): readonly number[] {
    return units === 'metric' ? METRIC : IMPERIAL;
}

/**
 * `current` as the ladder has it when it is the same step, e.g. 6" stored as 0.1524 by an older
 * form and 0.15239999999999998 on the ladder: what a dropdown shows as chosen.
 */
export function onLadder(units: DisplayUnits, current: number): number {
    return gridSteps(units).find((step) => same(step, current)) ?? current;
}

/** Whether `step` is on the ladder in `units`, to within a hair. */
export function isOnLadder(units: DisplayUnits, step: number): boolean {
    return gridSteps(units).some((s) => same(s, step));
}

/** The ladder, with `current` added in its place when it is not on it, e.g. from an import. */
export function stepChoices(units: DisplayUnits, current: number): number[] {
    const steps = gridSteps(units);
    if (isOnLadder(units, current)) return [...steps];
    return [...steps, current].sort((a, b) => b - a);
}

/** The step on the ladder nearest `metres`: a Preset's step shown in feet, say. */
export function nearestStep(units: DisplayUnits, metres: number): number {
    return gridSteps(units).reduce((best, step) =>
        Math.abs(step - metres) < Math.abs(best - metres) ? step : best,
    );
}

/** `0.25 m`, or in feet and inches `2'` and `6"`. */
export function stepLabel(metres: number, units: DisplayUnits, i18n: Translator): string {
    if (units === 'metric') return `${formatDecimal(metres, i18n)} ${i18n.t('unit.m')}`;
    const inches = Math.round((metres / METRES_PER_INCH) * 100) / 100;
    return inches >= 12 && Number.isInteger(inches / 12) ? `${inches / 12}'` : `${inches}"`;
}

/**
 * The step for a Space made inside a Zone whose shorter side is `side` metres: the coarsest on
 * the ladder that still fits ten times across it, and never coarser than the Preset's own.
 */
export function stepForZone(side: number, presetStep: number, units: DisplayUnits): number {
    const steps = gridSteps(units);
    const fits = steps.find((step) => step <= presetStep + 1e-9 && step * STEPS_ACROSS <= side);
    return fits ?? steps.at(-1)!;
}
