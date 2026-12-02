import {
    createSpace,
    defaultPresets,
    presetFor,
    type AreaformDocument,
    type Preset,
} from '@areaform/core';
import { useEffect, useState, type FormEvent } from 'react';
import { COMMON_LANGUAGES, languageName } from '../document/contentLanguages.ts';
import { parseLength, unitLabel, type DisplayUnits } from '../interaction/units.ts';
import { I18nContext, useTranslator, type LocaleProps } from './i18n.ts';
import { KindPicker } from './KindPicker.tsx';
import {
    isOnLadder,
    nearestStep,
    onLadder,
    stepChoices,
    stepLabel,
} from '../interaction/gridSteps.ts';

/** A Preset's Grid Step as the form starts on it: its own in metres, the nearest in feet (ADR-0034). */
const presetStep = (preset: Preset, units: DisplayUnits) =>
    units === 'metric' ? preset.gridStep : nearestStep(units, preset.gridStep);

/**
 * First step of creating a Space (Q26): Space Kind, starting size and Grid Step, typed in
 * `units` (the Document stores metres either way). The Kinds offered are those of `presets`, and
 * **Other…** for one typed in, which takes the plain Preset (ADR-0034). The
 * suggested Space and Level names are in the interface language, so it is also the Content
 * Language preselected for the names (ADR-0011).
 */
export function CreateSpaceForm({
    onCreate,
    onCancel,
    units = 'metric',
    presets = defaultPresets,
    locale,
    messages,
}: LocaleProps & {
    onCreate: (doc: AreaformDocument) => void;
    onCancel?: () => void;
    units?: DisplayUnits;
    /** The Space Kinds to choose from, with their Presets; the built-in `defaultPresets` when absent. */
    presets?: Record<string, Preset>;
}) {
    const i18n = useTranslator({ locale, messages });
    const metric = units === 'metric';
    const kinds = Object.keys(presets);
    const [name, setName] = useState(() => i18n.t('create.defaultName'));
    const [kind, setKind] = useState(kinds[0] ?? 'generic');
    const [width, setWidth] = useState(metric ? '40' : '130');
    const [depth, setDepth] = useState(metric ? '25' : '80');
    const [step, setStep] = useState(() => presetStep(presetFor(kind, presets), units));
    // Units switched while the form is open: the step goes to the nearest on the new ladder.
    useEffect(() => {
        setStep((current) => (isOnLadder(units, current) ? current : nearestStep(units, current)));
    }, [units]);
    const [language, setLanguage] = useState(() => i18n.locale.split('-')[0]!.toLowerCase());
    const languages = (COMMON_LANGUAGES as readonly string[]).includes(language)
        ? COMMON_LANGUAGES
        : [language, ...COMMON_LANGUAGES];
    const [w, d] = [width, depth].map((text) => parseLength(text, units));

    const positive = (v: number | undefined): v is number => v !== undefined && v > 0;
    const valid = name.trim() !== '' && kind.trim() !== '' && positive(w) && positive(d);
    const submit = (e: FormEvent) => {
        e.preventDefault();
        if (!valid) return;
        onCreate(
            createSpace({
                name: name.trim(),
                kind: kind.trim(),
                size: [w!, d!],
                gridStep: step,
                levelName: i18n.t('level.defaultName', { number: 1 }),
                language,
                presets,
            }),
        );
    };

    const caption = (key: 'create.width' | 'create.depth') =>
        i18n.t('length.caption', { name: i18n.t(key), unit: unitLabel(units, i18n) });

    return (
        <I18nContext.Provider value={i18n}>
            <form className="af-form af-theme" onSubmit={submit} aria-label={i18n.t('create.form')}>
                <label>
                    {i18n.t('create.name')}
                    <input
                        className="af-input"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                    />
                </label>
                <label>
                    {i18n.t('create.kind')}
                    <KindPicker
                        value={kind}
                        presets={presets}
                        inForm
                        onChange={(next) => {
                            setKind(next);
                            setStep(presetStep(presetFor(next.trim(), presets), units));
                        }}
                    />
                </label>
                {/* Width and depth side by side, as are the grid step and the language. */}
                <div className="af-form-row">
                    <label>
                        {caption('create.width')}
                        <input
                            className="af-input"
                            inputMode="decimal"
                            value={width}
                            onChange={(e) => setWidth(e.target.value)}
                        />
                    </label>
                    <label>
                        {caption('create.depth')}
                        <input
                            className="af-input"
                            inputMode="decimal"
                            value={depth}
                            onChange={(e) => setDepth(e.target.value)}
                        />
                    </label>
                </div>
                <div className="af-form-row">
                    <label>
                        {i18n.t('create.gridStep')}
                        <select
                            className="af-input"
                            value={String(onLadder(units, step))}
                            onChange={(e) => setStep(Number(e.target.value))}
                        >
                            {stepChoices(units, step).map((choice) => (
                                <option key={choice} value={String(choice)}>
                                    {stepLabel(choice, units, i18n)}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label>
                        {i18n.t('create.language')}
                        <select
                            className="af-input"
                            value={language}
                            onChange={(e) => setLanguage(e.target.value)}
                        >
                            {languages.map((tag) => (
                                <option key={tag} value={tag}>
                                    {languageName(tag, i18n.locale)}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>
                <div className="af-buttons">
                    <button className="af-button af-primary" type="submit" disabled={!valid}>
                        {i18n.t('create.submit')}
                    </button>
                    {onCancel && (
                        <button className="af-button" type="button" onClick={onCancel}>
                            {i18n.t('common.cancel')}
                        </button>
                    )}
                </div>
            </form>
        </I18nContext.Provider>
    );
}
