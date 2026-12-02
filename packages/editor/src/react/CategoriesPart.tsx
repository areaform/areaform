// The Space's own Zone Categories in **This Space** (ADR-0018): a name in each Content Language,
// a colour and an icon from the collection. One with a built-in category's id recolours it.
import type { AreaformDocument, Category, Editor, Preset } from '@areaform/core';
import { defaultTheme, iconCollection, themeWithCategories } from '@areaform/render-2d';
import { useId, useState } from 'react';
import { categoryText } from '../document/categories.ts';
import { TranslatableField } from './LanguagesPanel.tsx';
import { useI18n } from './i18n.ts';

/** The collection's icons by name, for the picker: `door-open` reads "Door open". */
const ICONS = Object.keys(iconCollection)
    .map((id) => ({ id, name: id[0]!.toUpperCase() + id.slice(1).replace(/-/g, ' ') }))
    .sort((a, b) => a.name.localeCompare(b.name));

/** What a card changes; `undefined` removes the field. */
type CategoryChanges = { [K in keyof Category]?: Category[K] | undefined };

/** An id for a new category from its name: `Bakery & Co` → `bakery-co`; unique in the Space. */
export function categoryId(name: string, taken: readonly string[]): string {
    const base =
        name
            .normalize('NFKD')
            .toLowerCase()
            .replace(/[̀-ͯ]/g, '')
            .replace(/[^\p{L}\p{N}]+/gu, '-')
            .replace(/^-+|-+$/g, '') || 'category';
    let id = base;
    for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`;
    return id;
}

export function CategoriesPart({
    editor,
    doc,
    preset,
    filling,
}: {
    editor: Editor;
    doc: AreaformDocument;
    preset: Preset;
    filling: string | undefined;
}) {
    const i18n = useI18n();
    const [name, setName] = useState('');
    const own = doc.categories ?? [];
    const theme = themeWithCategories(defaultTheme, doc);

    const save = (categories: Category[]) =>
        editor.exec({
            type: 'space.update',
            changes: { categories: categories.length > 0 ? categories : undefined },
        });
    const change = (id: string, changes: CategoryChanges) =>
        save(own.map((c) => (c.id === id ? withChanges(c, changes) : c)));
    const add = () => {
        const label = name.trim();
        if (!label) return;
        // A built-in name typed in ("WC", "Туалет", "wc") takes that category's id and its name
        // as the interface writes it, so it recolours that category.
        const builtIn = preset.categories.find(
            (c) =>
                !own.some((o) => o.id === c.id) &&
                [c.id, c.label, categoryText(i18n, doc, c.id, c.label)].some(
                    (text) => text.toLowerCase() === label.toLowerCase(),
                ),
        );
        const category = builtIn
            ? { id: builtIn.id, label: categoryText(i18n, doc, builtIn.id, builtIn.label) }
            : {
                  id: categoryId(
                      label,
                      own.map((c) => c.id),
                  ),
                  label,
              };
        const result = save([...own, category]);
        if (result.ok) setName('');
    };
    const zonesWith = (id: string) =>
        doc.levels.reduce((n, l) => n + l.zones.filter((z) => z.category === id).length, 0);

    return (
        <div className="af-categories">
            <h3 className="af-heading">{i18n.t('categories.heading')}</h3>
            <p className="af-muted">{i18n.t('categories.note')}</p>
            {own.map((category) => (
                <CategoryCard
                    key={category.id}
                    editor={editor}
                    doc={doc}
                    category={category}
                    fill={theme.categories[category.id]?.fill ?? defaultTheme.zone.fill!}
                    zones={zonesWith(category.id)}
                    filling={filling}
                    onChange={(changes) => change(category.id, changes)}
                    onRemove={() => save(own.filter((c) => c.id !== category.id))}
                />
            ))}
            <div className="af-row">
                <input
                    className="af-input"
                    placeholder={i18n.t('categories.new')}
                    aria-label={i18n.t('categories.new')}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && add()}
                />
                <button className="af-button" onClick={add} disabled={!name.trim()}>
                    {i18n.t('categories.add')}
                </button>
            </div>
        </div>
    );
}

function CategoryCard({
    editor,
    doc,
    category,
    fill,
    zones,
    filling,
    onChange,
    onRemove,
}: {
    editor: Editor;
    doc: AreaformDocument;
    category: Category;
    fill: string;
    zones: number;
    filling: string | undefined;
    onChange: (changes: CategoryChanges) => void;
    onRemove: () => void;
}) {
    const i18n = useI18n();
    const id = useId();
    const body = category.icon !== undefined ? iconCollection[category.icon] : undefined;
    return (
        <dl className="af-props af-card">
            <dt>{i18n.t('categories.name')}</dt>
            <dd>
                <TranslatableField
                    editor={editor}
                    doc={doc}
                    target={{ kind: 'category', categoryId: category.id }}
                    text={category.label}
                    translations={category.labels}
                    filling={filling}
                    aria-label={i18n.t('categories.nameField', { id: category.id })}
                    resetOnCommit
                    // A category always has a name: an empty one keeps the old.
                    onDefault={(label) => {
                        const trimmed = label.trim();
                        if (trimmed && trimmed !== category.label) onChange({ label: trimmed });
                    }}
                />
            </dd>
            <dt>
                <label htmlFor={`${id}-colour`}>{i18n.t('categories.colour')}</label>
            </dt>
            <dd>
                <input
                    id={`${id}-colour`}
                    type="color"
                    value={fill}
                    onChange={(e) => onChange({ color: e.target.value })}
                />
            </dd>
            <dt>
                <label htmlFor={`${id}-icon`}>{i18n.t('categories.icon')}</label>
            </dt>
            <dd className="af-row">
                <select
                    id={`${id}-icon`}
                    className="af-input"
                    value={category.icon ?? ''}
                    onChange={(e) => onChange({ icon: e.target.value || undefined })}
                >
                    <option value="">{i18n.t('categories.noIcon')}</option>
                    {ICONS.map((icon) => (
                        <option key={icon.id} value={icon.id}>
                            {icon.name}
                        </option>
                    ))}
                </select>
                {body && (
                    // Our own collection's markup, not the owner's: safe to put in the page.
                    <svg
                        className="af-category-icon"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                        dangerouslySetInnerHTML={{ __html: body }}
                    />
                )}
            </dd>
            <dd className="af-span af-category-foot">
                <span className="af-muted">
                    <code>{category.id}</code>
                    {zones > 0 && ` · ${i18n.t('categories.used', { count: zones })}`}
                </span>
                <button className="af-button af-button-danger" onClick={onRemove}>
                    {i18n.t('categories.remove')}
                </button>
            </dd>
        </dl>
    );
}

/** `category` with `changes`, a key set to undefined removed rather than kept as undefined. */
function withChanges(category: Category, changes: CategoryChanges): Category {
    const next: Record<string, unknown> = { ...category, ...changes };
    for (const [key, value] of Object.entries(next)) if (value === undefined) delete next[key];
    return next as unknown as Category;
}
