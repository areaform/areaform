import { describe, expect, it } from 'vitest';
import { createEditor, createSpace, fromJSON, toJSON, walksThrough } from './index.ts';
import type { Opening } from './model.ts';

// Windows (ADR-0037): an Opening for looks only, on a Wall, with a sill and a top.

const room = () => {
    const editor = createEditor(createSpace({ name: 'Flat', kind: 'flat', size: [10, 8] }));
    const levelId = editor.getDocument().levels[0]!.id;
    editor.exec({ type: 'wall.add', levelId, id: 'W', a: [0, 0], b: [10, 0], thickness: 0.2 });
    return { editor, levelId };
};

const window = (extra: Partial<Opening> = {}) =>
    ({
        id: 'WIN',
        kind: 'window',
        width: 1.5,
        host: 'wall',
        wallId: 'W',
        offset: 5,
        ...extra,
    }) as Opening;

describe('windows', () => {
    it('stand on a Wall with a sill and a top', () => {
        const { editor, levelId } = room();
        const result = editor.exec({
            type: 'opening.add',
            levelId,
            opening: window({ sill: 0, top: 2.4 }),
        });
        expect(result.ok).toBe(true);
        expect(editor.getDocument().levels[0]!.openings[0]).toMatchObject({ sill: 0, top: 2.4 });
    });

    it('are rejected free-standing, or with a top not above the sill', () => {
        const { editor, levelId } = room();
        for (const opening of [
            {
                id: 'F',
                kind: 'window',
                width: 1,
                host: 'free',
                position: [5, 5],
                angle: 0,
            } as Opening,
            window({ sill: 1.5, top: 1.5 }),
            window({ sill: -0.1 }),
        ]) {
            expect(editor.exec({ type: 'opening.add', levelId, opening }).ok).toBe(false);
        }
    });

    it('are never walked through; every other Opening is', () => {
        expect(walksThrough({ kind: 'window' })).toBe(false);
        for (const kind of ['door', 'entrance', 'passage', 'emergency-exit'] as const)
            expect(walksThrough({ kind })).toBe(true);
    });

    it('a repaired load drops a broken window and keeps the rest', () => {
        const { editor } = room();
        const data = JSON.parse(toJSON(editor.getDocument())) as {
            levels: { openings: unknown[] }[];
        };
        data.levels[0]!.openings.push(window({ sill: 2, top: 1 }));
        expect(fromJSON(data).ok).toBe(false);
        const repaired = fromJSON(data, { repair: true });
        expect(repaired.ok && repaired.doc.levels[0]!.openings).toEqual([]);
    });

    it('a load skips an Opening of a kind added after this version, rather than refusing', () => {
        const { editor } = room();
        const data = JSON.parse(toJSON(editor.getDocument())) as {
            levels: { openings: unknown[] }[];
        };
        data.levels[0]!.openings.push({ ...window(), id: 'S', kind: 'skylight' }, window());
        const loaded = fromJSON(data);
        expect(loaded.ok && loaded.doc.levels[0]!.openings.map((o) => o.id)).toEqual(['WIN']);
    });
});
