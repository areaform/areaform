import { createEditor, createSpace } from '@areaform/core';
import { describe, expect, it } from 'vitest';
import { clearFlag, toCheck } from './toCheck.ts';

function flagged() {
    const editor = createEditor(createSpace({ name: 'Office', kind: 'office', size: [10, 10] }));
    const levelId = editor.getDocument().levels[0]!.id;
    const square = [
        [1, 1],
        [4, 1],
        [4, 4],
        [1, 4],
    ] as [number, number][];
    editor.exec({ type: 'zone.add', levelId, zone: { id: 'Z1', shape: { outer: square } } });
    editor.exec({
        type: 'space.update',
        changes: {
            meta: {
                import: {
                    importedAt: '2026-12-14T10:00:00Z',
                    flags: [
                        { ref: { kind: 'zone', id: 'Z1', levelId }, reason: 'Category guessed' },
                        { ref: { kind: 'level', id: levelId }, reason: 'Outline from a shadow' },
                        { ref: { kind: 'zone', id: 'gone', levelId }, reason: 'Deleted since' },
                        { ref: { kind: 'zone', id: 'Z1', levelId }, reason: 7 },
                        'not a flag',
                    ],
                },
                other: 'kept',
            },
        },
    });
    return { editor, levelId };
}

describe('To check', () => {
    it("lists the flags of Elements still in the plan, passing over what isn't one", () => {
        const { editor, levelId } = flagged();
        expect(toCheck(editor.getDocument())).toEqual([
            { ref: { kind: 'zone', id: 'Z1', levelId }, reason: 'Category guessed' },
            { ref: { kind: 'level', id: levelId }, reason: 'Outline from a shadow' },
        ]);
    });

    it('is empty for a plan no assistant has flagged', () => {
        const doc = createSpace({ name: 'Plain', kind: 'office', size: [10, 10] });
        expect(toCheck(doc)).toEqual([]);
    });

    it('clears one flag, leaving everything else in meta as it was', () => {
        const { editor, levelId } = flagged();
        const flagsOf = () => (editor.getDocument().meta!['import'] as { flags: unknown[] }).flags;
        const command = clearFlag(editor.getDocument(), toCheck(editor.getDocument())[0]!)!;
        editor.exec(command);
        const doc = editor.getDocument();
        expect(toCheck(doc)).toEqual([
            { ref: { kind: 'level', id: levelId }, reason: 'Outline from a shadow' },
        ]);
        expect(doc.meta).toMatchObject({
            other: 'kept',
            import: { importedAt: '2026-12-14T10:00:00Z' },
        });
        // The flag on a deleted Zone and the entries that are no flag stay: not this Done's.
        expect(flagsOf()).toHaveLength(4);
        expect(flagsOf()).toContain('not a flag');
        // Done again finds nothing to clear: no empty undo step.
        expect(
            clearFlag(doc, {
                ref: { kind: 'zone', id: 'Z1', levelId },
                reason: 'Category guessed',
            }),
        ).toBeUndefined();
        editor.undo();
        expect(toCheck(editor.getDocument())).toHaveLength(2);
    });

    it('lists flags on any kind of Element, Objects and Connections too', () => {
        const editor = createEditor(createSpace({ name: 'Shop', kind: 'store', size: [10, 10] }));
        const levelId = editor.getDocument().levels[0]!.id;
        editor.exec({
            type: 'object.add',
            levelId,
            object: { id: 'desk', type: 'desk-1.6m', position: [5, 5], rotation: 0 },
        });
        editor.exec({
            type: 'space.update',
            changes: {
                meta: {
                    import: {
                        flags: [
                            {
                                ref: { kind: 'object', id: 'desk', levelId },
                                reason: 'Size guessed',
                            },
                            { ref: { kind: 'connection', id: 'lift' }, reason: 'Not drawn' },
                        ],
                    },
                },
            },
        });
        // The Object is there; the Connection is not, so its flag waits unseen.
        expect(toCheck(editor.getDocument())).toEqual([
            { ref: { kind: 'object', id: 'desk', levelId }, reason: 'Size guessed' },
        ]);
    });
});
