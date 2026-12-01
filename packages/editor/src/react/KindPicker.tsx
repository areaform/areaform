// The Space Kind picker: the Kinds of the Presets, and **Other…** for one of the client's own, typed
// in and stored in `kind` as it is ("House", "Container", "Shelf"), which takes the plain Preset
// (Space Kind, CONTEXT.md; ADR-0034).
import { defaultPresets, type Preset } from '@areaform/core';
import { useEffect, useState } from 'react';
import { kindLabel } from '../i18n/index.ts';
import { CommitInput } from './CommitInput.tsx';
import { useI18n } from './i18n.ts';

/** The select's value for **Other…**, which no Preset's id can be. */
const OTHER = '\u0000other';

export function KindPicker({
    value,
    presets = defaultPresets,
    onChange,
    inForm = false,
}: {
    value: string;
    /** The Kinds to choose from; the built-in `defaultPresets` when absent. */
    presets?: Record<string, Preset> | undefined;
    /** A Kind chosen, or typed under **Other…**; '' while **Other…** has nothing typed, in a form. */
    onChange: (kind: string) => void;
    /**
     * In a form, which owns the value: each keystroke is a change. Else a typed Kind is one
     * change, on Enter or blur, and one undone shows as it is.
     */
    inForm?: boolean;
}) {
    const i18n = useI18n();
    const kinds = Object.keys(presets);
    const known = Object.hasOwn(presets, value);
    const [other, setOther] = useState(!known);
    // A Kind changed elsewhere, e.g. undone: a Preset's shows as chosen, any other under **Other…**.
    // Not in a form: there the value is what is being typed, and "store" on the way to "storage"
    // is no reason to leave **Other…**.
    useEffect(() => {
        if (!inForm) setOther(!known);
    }, [inForm, known]);
    // In a form, what is typed stays, even a Preset's id on the way to a longer name.
    const typed = known && !inForm ? '' : value;
    return (
        <>
            <select
                className="af-input"
                aria-label={i18n.t('kind.label')}
                value={other ? OTHER : value}
                onChange={(e) => {
                    const picked = e.target.value;
                    setOther(picked === OTHER);
                    if (picked !== OTHER) onChange(picked);
                    else if (inForm) onChange('');
                }}
            >
                {kinds.map((k) => (
                    <option key={k} value={k}>
                        {kindLabel(i18n, k, presets[k]!.label)}
                    </option>
                ))}
                <option value={OTHER}>{i18n.t('kind.other')}</option>
            </select>
            {other &&
                (inForm ? (
                    <input
                        className="af-input"
                        aria-label={i18n.t('kind.otherName')}
                        placeholder={i18n.t('kind.otherPlaceholder')}
                        value={typed}
                        onChange={(e) => onChange(e.target.value)}
                    />
                ) : (
                    <CommitInput
                        aria-label={i18n.t('kind.otherName')}
                        placeholder={i18n.t('kind.otherPlaceholder')}
                        value={typed}
                        onCommit={(text) => text.trim() && onChange(text.trim())}
                    />
                ))}
        </>
    );
}
