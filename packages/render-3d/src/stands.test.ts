import { createEditor, createSpace, STAND_HEIGHT, type Level, type Zone } from '@areaform/core';
import { defaultTheme } from '@areaform/render-2d';
import { describe, expect, it } from 'vitest';
import { ZONE_LIFT, type MeshData } from './meshes.ts';
import { PLINTH_HEIGHT } from './plinths.ts';
import {
    buildFasciaLabels,
    FASCIA_FONT,
    FASCIA_MIN_FONT,
    BEAM_HEIGHT,
    FASCIA_HEIGHT,
    PANEL_THICKNESS,
    POST_SIZE,
    RECESS,
} from './stands.ts';
import { defaultTheme3D } from './theme3d.ts';
import { buildZoneLayer, type ZoneLayerOptions } from './zones.ts';

const PALETTE: Record<string, [number, number, number]> = {
    booth: [0.2, 0, 0],
    sold: [0.3, 0, 0],
    panel: [0.7, 0, 0],
    post: [0.8, 0, 0],
};
const byValue = new Map(Object.entries(PALETTE).map(([name, rgb]) => [rgb.join(), name]));

const options: ZoneLayerOptions = {
    theme: { ...defaultTheme, categories: { booth: { fill: 'booth' } } },
    theme3d: { ...defaultTheme3D, stand: { panel: 'panel', post: 'post' } },
    color: (css) => PALETTE[css] ?? [1, 1, 1],
};

function level(...zones: Zone[]): Level {
    const doc = createSpace({ name: 'Expo', kind: 'exhibition', size: [20, 10] });
    const editor = createEditor(doc);
    const levelId = doc.levels[0]!.id;
    for (const zone of zones) {
        const result = editor.exec({ type: 'zone.add', levelId, zone });
        if (!result.ok) throw new Error(JSON.stringify(result.errors));
    }
    return editor.getDocument().levels[0]!;
}

/** A 2 × 2 m booth at x, on a plinth, with a stand. */
const booth = (id: string, x: number, extra: Partial<Zone> = {}): Zone => ({
    id,
    category: 'booth',
    walkAround: true,
    shape: {
        outer: [
            [x, 4],
            [x + 2, 4],
            [x + 2, 6],
            [x, 6],
        ],
    },
    stand: { style: 'shell' },
    ...extra,
});

/** Each triangle's colour name and its three plan points with heights: [x, y, h]. */
function triangles(data: MeshData) {
    const out: { color: string; points: [number, number, number][] }[] = [];
    for (let v = 0; v < data.positions.length / 3; v += 3) {
        const c = [...data.colors.slice(4 * v, 4 * v + 3)].map((n) => Number(n.toFixed(2)));
        const points = [0, 1, 2].map((k): [number, number, number] => {
            const [x, h, z] = data.positions.slice(3 * (v + k), 3 * (v + k) + 3);
            return [x!, -z!, h!];
        });
        out.push({ color: byValue.get(c.join()) ?? 'other', points });
    }
    return out;
}
const pointsOf = (data: MeshData, color: string) =>
    triangles(data)
        .filter((t) => t.color === color)
        .flatMap((t) => t.points);
const span = (values: number[]) => [Math.min(...values), Math.max(...values)];

const BASE = PLINTH_HEIGHT + ZONE_LIFT;

/** The same booth with no stand. */
function bare(id: string, x: number): Zone {
    const zone = booth(id, x);
    delete zone.stand;
    return zone;
}

describe('stands in 3D (ADR-0043)', () => {
    it('stands a white panel inside the side against a neighbour, as high as the stand', () => {
        // Without shadows, so the panel's foot is not darkened out of its colour.
        const l = level(booth('A', 2), bare('B', 4));
        const { stands } = buildZoneLayer(l, { ...options, shadows: false });
        const panel = pointsOf(stands, 'panel');
        expect(span(panel.map((p) => p[0]))).toEqual([
            expect.closeTo(4 - PANEL_THICKNESS),
            expect.closeTo(4 - RECESS),
        ]);
        expect(span(panel.map((p) => p[2]))).toEqual([
            expect.closeTo(BASE),
            expect.closeTo(BASE + STAND_HEIGHT - BEAM_HEIGHT),
        ]);
        // The frame reaches the top.
        expect(Math.max(...pointsOf(stands, 'post').map((p) => p[2]))).toBeCloseTo(
            BASE + STAND_HEIGHT,
        );
    });

    it('puts a fascia in the booth’s colour over each open side, and no panel there', () => {
        const { stands } = buildZoneLayer(level(booth('A', 2), bare('B', 4)), options);
        const fascia = pointsOf(stands, 'booth');
        expect(span(fascia.map((p) => p[2]))).toEqual([
            expect.closeTo(BASE + STAND_HEIGHT - BEAM_HEIGHT - FASCIA_HEIGHT),
            expect.closeTo(BASE + STAND_HEIGHT - BEAM_HEIGHT),
        ]);
        // Over the three open sides: x = 2, y = 4 and y = 6; never on the closed side at x = 4.
        expect(span(fascia.map((p) => p[0]))).toEqual([
            expect.closeTo(2 + RECESS),
            expect.closeTo(4 - RECESS),
        ]);
        expect(fascia.some((p) => p[0] > 3.9 && p[1] > 4.1 && p[1] < 5.9)).toBe(false);
    });

    it('makes an island all frame and fascia, with no panels', () => {
        const { stands } = buildZoneLayer(level(booth('A', 2)), options);
        expect(pointsOf(stands, 'panel')).toEqual([]);
        expect(pointsOf(stands, 'booth').length).toBeGreaterThan(0);
    });

    it('is as high as the stand says', () => {
        const tall = booth('A', 2, { stand: { style: 'shell', height: 4 } });
        const { stands } = buildZoneLayer(level(tall), options);
        expect(Math.max(...pointsOf(stands, 'post').map((p) => p[2]))).toBeCloseTo(BASE + 4);
    });

    it('takes the colour a host gives the booth, and goes with a booth the host hides', () => {
        const l = level(booth('A', 2), booth('B', 6));
        const { stands } = buildZoneLayer(l, {
            ...options,
            styleResolver: (ref) =>
                ref.id === 'A' ? { fill: 'sold' } : ref.id === 'B' ? { opacity: 0 } : undefined,
        });
        expect(pointsOf(stands, 'sold').length).toBeGreaterThan(0);
        // Only A's stand: nothing right of x = 4.
        expect(
            Math.max(...triangles(stands).flatMap((t) => t.points.map((p) => p[0]))),
        ).toBeLessThanOrEqual(4);
    });

    it('anchors every vertex, so it goes down in the cutaway', () => {
        const { stands } = buildZoneLayer(level(booth('A', 2), booth('B', 4)), options);
        expect(stands.anchors.length).toBe((stands.positions.length / 3) * 2);
    });

    it('darkens the panels at their foot as Walls are, unless shadows are off', () => {
        const l = level(booth('A', 2), bare('B', 4));
        const darkened = (shadows: boolean) =>
            triangles(buildZoneLayer(l, { ...options, shadows }).stands).filter(
                (t) => t.color === 'other',
            ).length;
        expect(darkened(true)).toBeGreaterThan(0);
        expect(darkened(false)).toBe(0);
    });

    it('keeps the posts proud of the panels, so their faces never share a plane', () => {
        const l = level(booth('A', 2), bare('B', 4));
        const { stands } = buildZoneLayer(l, { ...options, shadows: false });
        const outer = (color: string) => Math.max(...pointsOf(stands, color).map((p) => p[0]));
        expect(outer('post')).toBeCloseTo(4);
        expect(outer('panel')).toBeCloseTo(4 - RECESS);
        expect(POST_SIZE).toBeGreaterThan(PANEL_THICKNESS);
    });

    it('stays under 300 triangles for a big booth closed on three sides', () => {
        const big: Zone = {
            ...booth('A', 2),
            shape: {
                outer: [
                    [2, 1],
                    [14, 1],
                    [14, 9],
                    [2, 9],
                ],
            },
        };
        // Closed on three sides by a Wall-less neighbour all round but the front.
        const around: Zone[] = [
            {
                id: 'L',
                shape: {
                    outer: [
                        [0, 1],
                        [2, 1],
                        [2, 9],
                        [0, 9],
                    ],
                },
            },
            {
                id: 'R',
                shape: {
                    outer: [
                        [14, 1],
                        [16, 1],
                        [16, 9],
                        [14, 9],
                    ],
                },
            },
            {
                id: 'T',
                shape: {
                    outer: [
                        [0, 9],
                        [16, 9],
                        [16, 10],
                        [0, 10],
                    ],
                },
            },
        ];
        const { stands } = buildZoneLayer(level(big, ...around), options);
        expect(stands.positions.length / 9).toBeLessThanOrEqual(300);
    });

    it('draws nothing for a booth without a stand', () => {
        const { stands } = buildZoneLayer(level(bare('A', 2)), options);
        expect(stands.positions).toHaveLength(0);
    });
});

describe('names on the fasciae (ADR-0043)', () => {
    /** Every character a font height wide. */
    const measure = (text: string) => text.length;
    const options = { color: '#222', measure };

    it('puts the booth’s name on each open side, upright, in the middle of the board', () => {
        const l = level(booth('A', 2, { label: 'Acme' }), bare('B', 4));
        const labels = buildFasciaLabels(l, options);
        // Three open sides: west, south and north; not the east side against B.
        expect(labels).toHaveLength(3);
        for (const label of labels) {
            expect(label.lines).toEqual(['Acme']);
            expect(label.position[1]).toBeCloseTo(
                BASE + STAND_HEIGHT - BEAM_HEIGHT - FASCIA_HEIGHT / 2,
            );
            expect(label.upright).toBeDefined();
        }
        const south = labels.find((l) => l.upright!.anchor[1] === 4)!;
        // Read from the aisle to the south: the text runs east, just outside the board.
        expect(south.upright!.right[0]).toBeCloseTo(1);
        expect(south.upright!.right[1]).toBeCloseTo(0);
        expect(-south.position[2]).toBeLessThan(4 + RECESS);
        expect(-south.position[2]).toBeGreaterThan(4);
    });

    it('takes the stand’s own fascia text before the name, and a host’s name before the label', () => {
        const own = level(
            booth('A', 2, { label: 'Acme', stand: { style: 'shell', fascia: 'ACME Ltd' } }),
        );
        expect(buildFasciaLabels(own, options)[0]!.lines).toEqual(['ACME Ltd']);
        const hosted = level(booth('A', 2, { label: 'A-1' }));
        const labels = buildFasciaLabels(hosted, {
            ...options,
            labelResolver: () => ({ text: 'Bolt' }),
        });
        expect(labels[0]!.lines).toEqual(['Bolt']);
    });

    it('shrinks a long name to fit between the posts, and leaves out one too small to read', () => {
        const l = level(booth('A', 2, { label: 'Northwind Traders' }));
        const size = buildFasciaLabels(l, options)[0]!.size;
        expect(size).toBeLessThan(FASCIA_FONT);
        expect(size * 'Northwind Traders'.length).toBeLessThanOrEqual(2 - 2 * POST_SIZE);
        const long = level(
            booth('A', 2, { label: 'International Widgets and Gadgets Corporation' }),
        );
        expect(buildFasciaLabels(long, options)).toEqual([]);
        expect(FASCIA_MIN_FONT).toBeGreaterThan(0);
    });

    it('shows nothing for a booth without a stand or a name', () => {
        expect(buildFasciaLabels(level(bare('A', 2)), options)).toEqual([]);
        expect(buildFasciaLabels(level(booth('A', 2)), options)).toEqual([]);
    });
});
