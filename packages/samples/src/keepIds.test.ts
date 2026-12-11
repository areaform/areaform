import { createEditor, createSpace, type Command, type Vec2 } from '@areaform/core';
import { describe, expect, it } from 'vitest';
import { keepIds } from './keepIds.ts';

/** A room drawn with Commands: new random Wall and corner ids on each call. */
function room(extra = false) {
    const doc = createSpace({ name: 'Room', kind: 'flat', size: [10, 10] });
    const editor = createEditor({ ...doc, levels: [{ ...doc.levels[0]!, id: 'l' }] });
    const exec = (command: Command) => {
        const result = editor.exec(command);
        if (!result.ok) throw new Error(JSON.stringify(result));
    };
    const wall = (a: Vec2, b: Vec2) =>
        exec({ type: 'wall.add', levelId: 'l', a, b, thickness: 0.1 });
    wall([0, 0], [10, 0]);
    wall([10, 0], [10, 10]);
    if (extra) wall([10, 10], [0, 10]);
    const first = editor.getDocument().levels[0]!.walls[0]!;
    exec({
        type: 'opening.add',
        levelId: 'l',
        opening: { id: 'door', kind: 'door', width: 1, host: 'wall', wallId: first.id, offset: 5 },
    });
    return editor.getDocument();
}

describe('writing a sample plan again', () => {
    it('keeps the Wall and corner ids the file has, by place', () => {
        const first = keepIds(room(), null);
        const again = keepIds(room(), first);
        expect(again).toEqual(first);
        expect(first.levels[0]!.walls.map((w) => w.id)).toEqual(['l-w0', 'l-w1']);
        expect(first.levels[0]!.openings[0]).toMatchObject({ wallId: 'l-w0' });
    });

    it('gives what is new an id of its own, clear of those kept', () => {
        const first = keepIds(room(), null);
        const grown = keepIds(room(true), first).levels[0]!;
        expect(grown.walls.map((w) => w.id)).toEqual(['l-w0', 'l-w1', 'l-w2']);
        expect(new Set(grown.wallNodes.map((n) => n.id)).size).toBe(grown.wallNodes.length);
    });
});
