import type { AreaformDocument, Preset } from '@areaform/core';
import { categoryText } from '../document/categories.ts';
import { useI18n } from './i18n.ts';

/**
 * A `<datalist>` of the Zone Categories to suggest (the Space's own, then the Preset's), for a
 * text field that also takes any other.
 */
export function CategoryList({
    id,
    preset,
    doc,
}: {
    id: string;
    preset: Preset;
    doc: Pick<AreaformDocument, 'categories' | 'languages'>;
}) {
    const i18n = useI18n();
    return (
        <datalist id={id}>
            {preset.categories.map((c) => (
                <option key={c.id} value={c.id} label={categoryText(i18n, doc, c.id, c.label)} />
            ))}
        </datalist>
    );
}
