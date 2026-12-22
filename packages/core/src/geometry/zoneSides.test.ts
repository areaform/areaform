import { describe, expect, it } from 'vitest';
import {
    createEditor,
    createSpace,
    standSides,
    zoneSides,
    type Level,
    type Ring,
    type Vec2,
    type ZoneStand,
} from '../index.ts';

const box = (x0: number, y0: number, x1: number, y1: number): Ring => [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
];

/**
 * A 30 × 20 m hall with the Zones given (booths unless the category says otherwise) and the Walls
 * given, built through the Editor.
 */
function hall(
    zones: { id: string; ring: Ring; category?: string; stand?: ZoneStand }[],
    walls: [Vec2, Vec2][] = [],
): Level {
    const doc = createSpace({ name: 'Expo', kind: 'exhibition', size: [30, 20] });
    const editor = createEditor(doc);
    const levelId = doc.levels[0]!.id;
    for (const [a, b] of walls) editor.exec({ type: 'wall.add', levelId, a, b, thickness: 0.2 });
    for (const { id, ring, category, stand } of zones)
        editor.exec({
            type: 'zone.add',
            levelId,
            zone: {
                id,
                shape: { outer: ring },
                category: category ?? 'booth',
                walkAround: true,
                ...(stand && { stand }),
            },
        });
    return editor.getDocument().levels[0]!;
}

/** Each side's kind, by the index of its first point: for a `box`, 0 south, 1 east, 2 north, 3 west. */
function kinds(level: Level, id: string) {
    const zone = level.zones.find((z) => z.id === id)!;
    return Object.fromEntries(zoneSides(level, zone).map((s) => [s.index, s.kind]));
}

/** A row of three 3 × 3 m booths against the south Wall, an aisle east of them. */
const row = () =>
    hall(
        [
            { id: 'A', ring: box(0.1, 0.1, 3.1, 3.1) },
            { id: 'B', ring: box(3.1, 0.1, 6.1, 3.1) },
            { id: 'C', ring: box(6.1, 0.1, 9.1, 3.1) },
            { id: 'aisle', ring: box(9.1, 0.1, 11, 20), category: 'aisle' },
            { id: 'P', ring: box(14, 0.1, 17, 3.1) },
            { id: 'D', ring: box(14, 9, 17, 12) },
        ],
        [
            [
                [0, 0],
                [30, 0],
            ],
        ],
    );

describe('zoneSides', () => {
    it('gives a booth in a row one open side: the Wall behind, neighbours either side', () => {
        expect(kinds(row(), 'B')).toEqual({ 0: 'wall', 1: 'neighbour', 2: 'open', 3: 'neighbour' });
    });

    it('gives a corner booth two, open to the aisle Zone beside it', () => {
        expect(kinds(row(), 'C')).toEqual({ 0: 'wall', 1: 'open', 2: 'open', 3: 'neighbour' });
    });

    it('gives a peninsula three, and an island four', () => {
        expect(kinds(row(), 'P')).toEqual({ 0: 'wall', 1: 'open', 2: 'open', 3: 'open' });
        expect(kinds(row(), 'D')).toEqual({ 0: 'open', 1: 'open', 2: 'open', 3: 'open' });
    });

    it('lets booths drawn 15 cm apart touch, but not 40 cm apart', () => {
        const level = hall([
            { id: 'E', ring: box(5, 5, 8, 8) },
            { id: 'F', ring: box(8.15, 5, 11, 8) },
            { id: 'G', ring: box(5, 12, 8, 15) },
            { id: 'H', ring: box(8.4, 12, 11, 15) },
        ]);
        expect(kinds(level, 'E')[1]).toBe('neighbour');
        expect(kinds(level, 'G')[1]).toBe('open');
    });

    it('closes a side against a neighbour along at least half of it, wherever that half is', () => {
        const level = hall([
            { id: 'long', ring: box(5, 9, 11, 12) },
            { id: 'third', ring: box(5, 6, 7, 9) },
            { id: 'other', ring: box(15, 9, 21, 12) },
            { id: 'beside', ring: box(15, 6, 19, 9) },
        ]);
        // A neighbour along the first third of the south side, clear of its middle: still open.
        expect(kinds(level, 'long')[0]).toBe('open');
        // One along the first two thirds, clear of the far end: closed.
        expect(kinds(level, 'other')[0]).toBe('neighbour');
    });

    it('closes a side partly against a Wall and the rest against a neighbour', () => {
        const level = hall(
            [
                { id: 'K', ring: box(5, 5, 11, 8) },
                { id: 'L', ring: box(7.5, 2, 11, 5) },
            ],
            [
                [
                    [4, 4.9],
                    [7.5, 4.9],
                ],
            ],
        );
        expect(kinds(level, 'K')[0]).toBe('neighbour');
    });

    it('finds a door in a side, and how far along it is', () => {
        const doc = createSpace({ name: 'Expo', kind: 'exhibition', size: [30, 20] });
        const editor = createEditor(doc);
        const levelId = doc.levels[0]!.id;
        editor.exec({ type: 'wall.add', levelId, id: 'W', a: [0, 0], b: [30, 0], thickness: 0.2 });
        editor.exec({
            type: 'opening.add',
            levelId,
            opening: { id: 'D', kind: 'door', width: 0.9, host: 'wall', wallId: 'W', offset: 2 },
        });
        editor.exec({
            type: 'zone.add',
            levelId,
            zone: { id: 'room', shape: { outer: box(0.1, 0.1, 4, 3) } },
        });
        const level = editor.getDocument().levels[0]!;
        const south = zoneSides(level, level.zones[0]!)[0]!;
        expect(south.kind).toBe('wall');
        expect(south.doors).toHaveLength(1);
        expect(south.doors[0]!.t).toBeCloseTo(1.9);
        expect(south.doors[0]!.kind).toBe('door');
    });

    it('opens a side past the building with no Wall drawn', () => {
        const level = hall([{ id: 'edge', ring: box(0, 0, 3, 3) }]);
        expect(kinds(level, 'edge')).toEqual({ 0: 'open', 1: 'open', 2: 'open', 3: 'open' });
    });

    it('points each side into the Zone, whichever way its ring runs', () => {
        const level = hall([{ id: 'D', ring: [...box(14, 9, 17, 12)].reverse() }]);
        for (const side of zoneSides(level, level.zones[0]!)) {
            const x = (side.a[0] + side.b[0]) / 2 + side.inward[0] * 0.5;
            const y = (side.a[1] + side.b[1]) / 2 + side.inward[1] * 0.5;
            expect(x > 14 && x < 17 && y > 9 && y < 12).toBe(true);
        }
    });

    it('leaves out a side too short to be one, keeping the others’ indexes', () => {
        const level = hall([
            {
                id: 'D',
                ring: [
                    [14, 9],
                    [17, 9],
                    [17, 9.01],
                    [17, 12],
                    [14, 12],
                ],
            },
        ]);
        expect(zoneSides(level, level.zones[0]!).map((s) => s.index)).toEqual([0, 2, 3, 4]);
    });
});

describe('standSides', () => {
    /** Booth B of the row, with a stand: the Wall behind, neighbours either side, the north open. */
    const withStand = (sides?: Record<number, boolean>) => ({
        level: hall(
            [
                { id: 'A', ring: box(0.1, 0.1, 3.1, 3.1) },
                {
                    id: 'B',
                    ring: box(3.1, 0.1, 6.1, 3.1),
                    stand: { style: 'shell', ...(sides && { sides }) },
                },
                { id: 'C', ring: box(6.1, 0.1, 9.1, 3.1) },
            ],
            [
                [
                    [0, 0],
                    [30, 0],
                ],
            ],
        ),
    });
    const open = (level: Level, id: string) =>
        standSides(
            level,
            level.zones.find((z) => z.id === id)!,
        ).map((s) => s.open);

    it('is open where the Zone gives onto a walkway, closed elsewhere', () => {
        const { level } = withStand();
        expect(open(level, 'B')).toEqual([false, false, true, false]);
    });

    it('takes the sides switched by hand over what lies beyond them', () => {
        const { level } = withStand({ 0: true, 2: false });
        expect(open(level, 'B')).toEqual([true, false, false, false]);
    });

    it('is nothing for a Zone without a stand', () => {
        expect(standSides(row(), row().zones[0]!)).toEqual([]);
    });
});
