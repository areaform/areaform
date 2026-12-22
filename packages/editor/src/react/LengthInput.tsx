import { createContext, useContext } from 'react';
import type { Translator } from '../i18n/index.ts';
import {
    parseLength,
    stepLength,
    toInputValue,
    unitLabel,
    type DisplayUnits,
} from '../interaction/units.ts';
import { CommitInput } from './CommitInput.tsx';
import { useI18n } from './i18n.ts';

/** The editor's display units, for fields and labels inside `<AreaformEditor>`. */
export const UnitsContext = createContext<DisplayUnits>('metric');

export const useUnits = () => useContext(UnitsContext);

/** A length field's name for screen readers: "Wall length in metres" or "… in feet". */
export const lengthFieldLabel = (i18n: Translator, label: string, units: DisplayUnits) =>
    i18n.t(units === 'metric' ? 'length.inMetres' : 'length.inFeet', { label });

/** A `<dt>` caption with the unit: `Length, m` or `Length, ft`. */
export function LengthCaption({ name }: { name: string }) {
    const i18n = useI18n();
    return <dt>{i18n.t('length.caption', { name, unit: unitLabel(useUnits(), i18n) })}</dt>;
}

/**
 * A length field: shows and reads metres, or decimal feet (also `10' 6"`) in imperial units, and
 * always commits metres. ↑ and ↓ step it by 0.1 m or 1 ft. `label` names it for screen readers,
 * e.g. "Wall length" → "Wall length in metres".
 */
export function LengthInput({
    metres,
    onCommit,
    label,
    allowZeroOrLess = false,
    range,
}: {
    metres: number;
    onCommit: (metres: number) => void;
    label: string;
    /** Positions may be zero or negative; sizes may not. */
    allowZeroOrLess?: boolean;
    /** The shortest and longest it may be, metres: ↑ and ↓ stop there, and more or less typed becomes it. */
    range?: { min: number; max: number };
}) {
    const units = useUnits();
    const i18n = useI18n();
    const allowed = (value: number) => allowZeroOrLess || value > 0;
    const within = (value: number) =>
        range ? Math.min(range.max, Math.max(range.min, value)) : value;
    return (
        <CommitInput
            inputMode="decimal"
            aria-label={lengthFieldLabel(i18n, label, units)}
            value={toInputValue(metres, units, i18n)}
            // Typed past the range, it shows the length it got, even when that is no change.
            resetOnCommit={range !== undefined}
            onCommit={(text) => {
                const value = parseLength(text, units);
                if (value !== undefined && allowed(value)) onCommit(within(value));
            }}
            step={(text, direction) => {
                const value = stepLength(text, direction, units);
                if (value === undefined || !allowed(value)) return undefined;
                return toInputValue(within(value), units, i18n);
            }}
        />
    );
}
