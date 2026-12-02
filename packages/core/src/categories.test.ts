import { describe, expect, it } from 'vitest';
import { createEditor, createSpace, fromJSON, missingTexts, toJSON } from './index.ts';
import type { Category } from './model.ts';

// The owner's own Zone Categories in the Document (ADR-0018).

const bakery: Category = { id: 'bakery', label: 'Bakery', color: '#f6e4d4', icon: 'coffee' };

const space = () => {
    const editor = createEditor(
        createSpace({ name: 'Linden Square', kind: 'mall', size: [40, 20], language: 'en' }),
    );
    editor.exec({
        type: 'space.update',
        changes: { languages: { default: 'en', others: ['pl'] } },
    });
    return editor;
};

describe('own Zone Categories', () => {
    it('are set with space.update and undone as one step', () => {
        const editor = space();
        const before = editor.getDocument();

        expect(editor.exec({ type: 'space.update', changes: { categories: [bakery] } }).ok).toBe(
            true,
        );
        expect(editor.getDocument().categories).toEqual([bakery]);

        editor.undo();
        expect(editor.getDocument()).toBe(before);
    });

    it('reject a repeated id, an empty name and a colour that is not #rrggbb', () => {
        const editor = space();
        for (const categories of [
            [bakery, { ...bakery, label: 'Another' }],
            [{ ...bakery, label: ' ' }],
            [{ ...bakery, id: '' }],
            [{ ...bakery, color: 'red' }],
        ]) {
            const result = editor.exec({ type: 'space.update', changes: { categories } });
            expect(result.ok).toBe(false);
        }
        expect(editor.getDocument().categories).toBeUndefined();
    });

    it('keep their name in other Content Languages, and say when one is missing', () => {
        const editor = space();
        editor.exec({ type: 'space.update', changes: { categories: [bakery] } });
        const target = { kind: 'category', categoryId: 'bakery' } as const;
        expect(missingTexts(editor.getDocument(), 'pl')).toContainEqual(target);

        editor.exec({ type: 'text.set', target, language: 'pl', text: 'Piekarnia' });

        expect(editor.getDocument().categories![0]!.labels).toEqual({ pl: 'Piekarnia' });
        expect(missingTexts(editor.getDocument(), 'pl')).not.toContainEqual(target);
        // The name in the default language stays: a category is never nameless.
        const cleared = editor.exec({ type: 'text.set', target, language: 'en', text: '' });
        expect(cleared.ok).toBe(false);
    });

    it('rejects a text for a category the Space does not have', () => {
        const result = space().exec({
            type: 'text.set',
            target: { kind: 'category', categoryId: 'bakery' },
            language: 'en',
            text: 'Bakery',
        });
        expect(result.ok).toBe(false);
    });

    it('survive a save and a load, and a repaired load drops the broken one', () => {
        const editor = space();
        editor.exec({ type: 'space.update', changes: { categories: [bakery] } });
        const saved = JSON.parse(toJSON(editor.getDocument())) as Record<string, unknown>;

        const loaded = fromJSON(saved);
        expect(loaded.ok && loaded.doc.categories).toEqual([bakery]);

        const broken = { ...saved, categories: [bakery, { id: 'bakery', label: 'Twice' }] };
        expect(fromJSON(broken).ok).toBe(false);
        const repaired = fromJSON(broken, { repair: true });
        expect(repaired.ok && repaired.doc.categories).toEqual([bakery]);
    });
});
