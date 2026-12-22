import { describe, expect, it } from 'vitest';
import { createEditor, createSpace, type Ring } from '../index.ts';

function expoEditor() {
    const doc = createSpace({ name: 'Expo', kind: 'exhibition', size: [40, 25] });
    const editor = createEditor(doc);
    const levelId = doc.levels[0]!.id;
    const level = () => editor.getDocument().levels[0]!;
    const zone = (id: string) => level().zones.find((z) => z.id === id);
    return { editor, levelId, level, zone };
}

const square: Ring = [
    [0, 0],
    [3, 0],
    [3, 3],
    [0, 3],
];
const bowTie: Ring = [
    [0, 0],
    [3, 3],
    [3, 0],
    [0, 3],
];

describe('zone.add', () => {
    it('adds a Zone with its label, category and client data', () => {
        const { editor, levelId, zone } = expoEditor();

        const result = editor.exec({
            type: 'zone.add',
            levelId,
            zone: {
                id: 'A-12',
                shape: { outer: square },
                label: 'A-12',
                category: 'booth',
                data: { exhibitor: 'Acme' },
            },
        });

        expect(result.ok).toBe(true);
        expect(zone('A-12')).toEqual({
            id: 'A-12',
            shape: { outer: square },
            label: 'A-12',
            category: 'booth',
            data: { exhibitor: 'Acme' },
        });
    });

    it('normalises winding: outer ring counter-clockwise, holes clockwise', () => {
        const { editor, levelId, zone } = expoEditor();
        const clockwise: Ring = [
            [0, 0],
            [0, 10],
            [10, 10],
            [10, 0],
        ];
        const counterClockwiseHole: Ring = [
            [4, 4],
            [6, 4],
            [6, 6],
            [4, 6],
        ];

        editor.exec({
            type: 'zone.add',
            levelId,
            zone: { id: 'Z', shape: { outer: clockwise, holes: [counterClockwiseHole] } },
        });

        expect(zone('Z')?.shape).toEqual({
            outer: [
                [10, 0],
                [10, 10],
                [0, 10],
                [0, 0],
            ],
            holes: [
                [
                    [4, 6],
                    [6, 6],
                    [6, 4],
                    [4, 4],
                ],
            ],
        });
    });

    it.each([
        ['self-intersecting', bowTie],
        ['too few points', square.slice(0, 2)],
        [
            'zero area',
            [
                [0, 0],
                [1, 0],
                [2, 0],
            ] as Ring,
        ],
        [
            'non-finite coordinates',
            [
                [0, 0],
                [Number.NaN, 0],
                [1, 1],
            ] as Ring,
        ],
    ])('rejects a Zone whose ring is invalid (%s)', (_, ring) => {
        const { editor, levelId, level } = expoEditor();

        const result = editor.exec({
            type: 'zone.add',
            levelId,
            zone: { id: 'Z', shape: { outer: ring } },
        });

        expect(result).toEqual({ ok: false, errors: [{ code: 'invalid-shape', id: 'Z' }] });
        expect(level().zones).toEqual([]);
    });
});

describe('zone.update and zone.delete', () => {
    it('changes only the given properties, and can clear optional ones', () => {
        const { editor, levelId, zone } = expoEditor();
        editor.exec({
            type: 'zone.add',
            levelId,
            zone: { id: 'Z', shape: { outer: square }, label: 'Old', category: 'booth' },
        });

        editor.exec({
            type: 'zone.update',
            levelId,
            zoneId: 'Z',
            changes: { label: 'New', restricted: true, walkAround: true, category: undefined },
        });

        expect(zone('Z')).toEqual({
            id: 'Z',
            shape: { outer: square },
            label: 'New',
            restricted: true,
            walkAround: true,
        });
    });

    it('names an Inner Space with its fit, and takes it away again', () => {
        const { editor, levelId, zone } = expoEditor();
        editor.exec({ type: 'zone.add', levelId, zone: { id: 'Z', shape: { outer: square } } });
        const innerSpace = { space: 'sp_volt', fit: { x: 2, y: 3, rotation: Math.PI / 2 } };

        editor.exec({ type: 'zone.update', levelId, zoneId: 'Z', changes: { innerSpace } });
        expect(zone('Z')?.innerSpace).toEqual(innerSpace);

        editor.exec({
            type: 'zone.update',
            levelId,
            zoneId: 'Z',
            changes: { innerSpace: undefined },
        });
        expect(zone('Z')).toEqual({ id: 'Z', shape: { outer: square } });
    });

    it('validates a changed shape', () => {
        const { editor, levelId } = expoEditor();
        editor.exec({ type: 'zone.add', levelId, zone: { id: 'Z', shape: { outer: square } } });

        const result = editor.exec({
            type: 'zone.update',
            levelId,
            zoneId: 'Z',
            changes: { shape: { outer: bowTie } },
        });

        expect(result.ok).toBe(false);
    });

    it('deletes a Zone', () => {
        const { editor, levelId, level } = expoEditor();
        editor.exec({ type: 'zone.add', levelId, zone: { id: 'Z', shape: { outer: square } } });

        editor.exec({ type: 'zone.delete', levelId, zoneId: 'Z' });

        expect(level().zones).toEqual([]);
    });

    it('rejects updating or deleting an unknown Zone', () => {
        const { editor, levelId } = expoEditor();

        expect(editor.exec({ type: 'zone.delete', levelId, zoneId: 'ghost' })).toEqual({
            ok: false,
            errors: [{ code: 'unknown-element', id: 'ghost' }],
        });
        expect(
            editor.exec({ type: 'zone.update', levelId, zoneId: 'ghost', changes: { label: 'x' } })
                .ok,
        ).toBe(false);
    });
});

describe('level.setOutline', () => {
    it('replaces the Outline, normalising its winding', () => {
        const { editor, levelId, level } = expoEditor();
        const lShapeClockwise: Ring = [
            [0, 0],
            [0, 20],
            [10, 20],
            [10, 10],
            [30, 10],
            [30, 0],
        ];

        editor.exec({ type: 'level.setOutline', levelId, outline: { outer: lShapeClockwise } });

        expect(level().outline.outer).toEqual([...lShapeClockwise].reverse());
    });

    it('rejects a self-intersecting Outline', () => {
        const { editor, levelId } = expoEditor();

        const result = editor.exec({
            type: 'level.setOutline',
            levelId,
            outline: { outer: bowTie },
        });

        expect(result).toEqual({ ok: false, errors: [{ code: 'invalid-shape', id: levelId }] });
    });
});

describe('a stand on a Zone (ADR-0043)', () => {
    /** A 6 × 3 m booth, its sides 0 south, 1 east, 2 north, 3 west, with its north side open by hand. */
    function booth() {
        const ctx = expoEditor();
        const outer: Ring = [
            [0, 0],
            [6, 0],
            [6, 3],
            [0, 3],
        ];
        ctx.editor.exec({
            type: 'zone.add',
            levelId: ctx.levelId,
            zone: { id: 'B', shape: { outer }, category: 'booth' },
        });
        ctx.editor.exec({
            type: 'zone.update',
            levelId: ctx.levelId,
            zoneId: 'B',
            changes: { stand: { style: 'shell', sides: { 2: true, 3: false } } },
        });
        const reshape = (ring: Ring) =>
            ctx.editor.exec({
                type: 'zone.update',
                levelId: ctx.levelId,
                zoneId: 'B',
                changes: { shape: { outer: ring } },
            });
        return { ...ctx, reshape };
    }

    it('is set and cleared with zone.update', () => {
        const { editor, levelId, zone } = booth();
        expect(zone('B')?.stand).toEqual({ style: 'shell', sides: { 2: true, 3: false } });
        editor.exec({ type: 'zone.update', levelId, zoneId: 'B', changes: { stand: undefined } });
        expect(zone('B')?.stand).toBeUndefined();
    });

    it.each([
        ['too low', { style: 'shell' as const, height: 0.5 }],
        ['too high', { style: 'shell' as const, height: 7 }],
        ['a side past the outline', { style: 'shell' as const, sides: { 4: true } }],
        ['a side that is not a point', { style: 'shell' as const, sides: { 1.5: true } }],
    ])('is refused %s', (_, stand) => {
        const { editor, levelId } = booth();
        const result = editor.exec({
            type: 'zone.update',
            levelId,
            zoneId: 'B',
            changes: { stand },
        });
        expect(result).toEqual({ ok: false, errors: [{ code: 'invalid-stand', id: 'B' }] });
    });

    it('keeps its hand-set sides when a corner is dragged', () => {
        const { reshape, zone } = booth();
        reshape([
            [0, 0],
            [6, 0],
            [7, 4],
            [0, 3],
        ]);
        expect(zone('B')?.stand?.sides).toEqual({ 2: true, 3: false });
    });

    it('gives both pieces of a side its setting when a point splits it', () => {
        const { reshape, zone } = booth();
        reshape([
            [0, 0],
            [6, 0],
            [6, 3],
            [3, 3],
            [0, 3],
        ]);
        expect(zone('B')?.stand?.sides).toEqual({ 2: true, 3: true, 4: false });
    });

    it('moves the settings along when a point before them is added or removed', () => {
        const { reshape, zone } = booth();
        reshape([
            [0, 0],
            [3, -1],
            [6, 0],
            [6, 3],
            [0, 3],
        ]);
        expect(zone('B')?.stand?.sides).toEqual({ 3: true, 4: false });
        reshape([
            [0, 0],
            [6, 0],
            [6, 3],
            [0, 3],
        ]);
        expect(zone('B')?.stand?.sides).toEqual({ 2: true, 3: false });
    });

    it('keeps them when the outline is given the other way round', () => {
        const { reshape, zone } = booth();
        reshape([
            [0, 3],
            [6, 3],
            [6, 0],
            [0, 0],
        ]);
        expect(zone('B')?.stand?.sides).toEqual({ 2: true, 3: false });
    });

    it('drops a setting whose side is gone, and leaves the stand', () => {
        const { reshape, zone } = booth();
        reshape([
            [0, 0],
            [6, 0],
            [3, 3],
        ]);
        expect(zone('B')?.stand).toEqual({ style: 'shell' });
    });

    it('turns sides given with a clockwise outline, which is stored the other way round', () => {
        const { editor, levelId, zone } = expoEditor();
        // Clockwise: its side 0 runs west along y = 3, the north side once stored.
        const clockwise: Ring = [
            [6, 3],
            [0, 3],
            [0, 0],
            [6, 0],
        ];
        editor.exec({
            type: 'zone.add',
            levelId,
            zone: {
                id: 'C',
                shape: { outer: clockwise },
                stand: { style: 'shell', sides: { 0: true } },
            },
        });
        const stored = zone('C')!;
        const [i] = Object.keys(stored.stand!.sides!).map(Number);
        const a = stored.shape.outer[i!]!;
        const b = stored.shape.outer[(i! + 1) % 4]!;
        expect([a[1], b[1]]).toEqual([3, 3]);

        editor.exec({
            type: 'zone.update',
            levelId,
            zoneId: 'C',
            changes: {
                shape: { outer: clockwise },
                stand: { style: 'shell', sides: { 1: false } },
            },
        });
        const west = zone('C')!;
        const [j] = Object.keys(west.stand!.sides!).map(Number);
        expect(west.shape.outer[j!]![0]).toBe(0);
        expect(west.shape.outer[(j! + 1) % 4]![0]).toBe(0);
    });

    it('refuses a side below the first point', () => {
        const { editor, levelId } = booth();
        const result = editor.exec({
            type: 'zone.update',
            levelId,
            zoneId: 'B',
            changes: { stand: { style: 'shell', sides: { [-1]: true } } },
        });
        expect(result).toEqual({ ok: false, errors: [{ code: 'invalid-stand', id: 'B' }] });
    });

    it('takes a stand given with the new outline as it is', () => {
        const { editor, levelId, zone } = booth();
        editor.exec({
            type: 'zone.update',
            levelId,
            zoneId: 'B',
            changes: {
                shape: { outer: square },
                stand: { style: 'shell', sides: { 0: true } },
            },
        });
        expect(zone('B')?.stand?.sides).toEqual({ 0: true });
    });
});
