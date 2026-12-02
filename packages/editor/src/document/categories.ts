import { categoryName, type AreaformDocument, type Preset, type Zone } from '@areaform/core';
import { categoryLabel, type Translator } from '../i18n/index.ts';

/**
 * The category stored for what the user typed: a suggested category's id when the text is its id
 * or label (any case, in English or in `i18n`'s language), so "Meeting room" and "Переговорная"
 * stay `meeting-room`; otherwise the text itself, trimmed. Null for blank text, meaning no category.
 */
export function categoryFromText(preset: Preset, text: string, i18n?: Translator): string | null {
    const typed = text.trim();
    if (typed === '') return null;
    const lower = typed.toLowerCase();
    const suggested = preset.categories.find(
        (c) =>
            c.id.toLowerCase() === lower ||
            c.label.toLowerCase() === lower ||
            (i18n !== undefined && categoryLabel(i18n, c.id, c.label).toLowerCase() === lower),
    );
    return suggested?.id ?? typed;
}

/**
 * The flags the Preset turns on for Zones given this category: Restricted, Walk-around. Only
 * flags that are on are returned, so spreading the result never turns one off.
 */
export function categoryFlags(
    preset: Preset,
    category: string | null | undefined,
): Pick<Zone, 'restricted' | 'walkAround'> {
    const c = preset.categories.find((c) => c.id === category);
    return {
        ...(c?.restricted === true && { restricted: true }),
        ...(c?.walkAround === true && { walkAround: true }),
    };
}

const merged = new WeakMap<Preset, WeakMap<object, Preset>>();

/**
 * The Preset with the Space's own Zone Categories first (ADR-0018), so the Editor suggests and
 * recognises them: each with its name in the default language, keeping the flags of a Preset
 * category it renames. The Preset itself when the Space has none; the same object for the same
 * Preset and categories.
 */
export function withOwnCategories(
    preset: Preset,
    doc: Pick<AreaformDocument, 'categories'>,
): Preset {
    const own = doc.categories;
    if (!own?.length) return preset;
    let byCategories = merged.get(preset);
    if (!byCategories) merged.set(preset, (byCategories = new WeakMap()));
    let result = byCategories.get(own);
    if (!result) {
        const ids = new Set(own.map((c) => c.id));
        result = {
            ...preset,
            categories: [
                ...own.map((c) => ({
                    ...preset.categories.find((p) => p.id === c.id),
                    id: c.id,
                    label: c.label,
                })),
                ...preset.categories.filter((c) => !ids.has(c.id)),
            ],
        };
        byCategories.set(own, result);
    }
    return result;
}

/**
 * A Zone Category's name in the Editor: the Space's own name for it in the default language,
 * else the built-in translation, else `fallback`.
 */
export function categoryText(
    i18n: Translator,
    doc: Pick<AreaformDocument, 'categories' | 'languages'>,
    id: string,
    fallback: string,
): string {
    return categoryName(doc, id) ?? categoryLabel(i18n, id, fallback);
}
