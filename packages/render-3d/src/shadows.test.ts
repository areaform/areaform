import { createEditor, createSpace, type Command, type AreaformDocument } from '@areaform/core';
import { defaultTheme } from '@areaform/render-2d';
import { describe, expect, it } from 'vitest';
import { buildLevelMeshes, type MeshData, type MeshOptions } from './meshes.ts';
import { SHADOW_LIFT, SHADOW_STRENGTH, SHADOW_WIDTH, shadowShades } from './shadows.ts';
import { defaultTheme3D } from './theme3d.ts';

const options: MeshOptions = {
    theme: defaultTheme,
    theme3d: defaultTheme3D,
    doorHeight: 2.1,
    color: () => [0.8, 0.8, 0.8],
};

/** A 20 × 10 office Space, its Outline from [0, 0] to [20, 10], with these Commands applied. */
function office(...commands: ((G: string) => Command)[]) {
    const doc = createSpace({ name: 'Office', kind: 'office', size: [20, 10] });
    const editor = createEditor(doc);
    const G = doc.levels[0]!.id;
    for (const command of commands) {
        const result = editor.exec(command(G));
        if (!result.ok) throw new Error(JSON.stringify(result.errors));
    }
    return editor.getDocument();
}

const shadows = (doc: AreaformDocument, extra: Partial<MeshOptions> = {}) =>
    buildLevelMeshes(doc, doc.levels[0]!, { ...options, ...extra }).shadows;

/**
 * What the floor's colour is multiplied by at a plan point, red channel: 1 where no band lies,
 * less under one, overlapping bands multiplied together as the blending does.
 */
function shadeAt(data: MeshData, [x, y]: [number, number]): number {
    const p = data.positions;
    let shade = 1;
    for (let v = 0; v < p.length / 3; v += 3) {
        const [ax, az, bx, bz, cx, cz] = [
            p[3 * v]!,
            p[3 * v + 2]!,
            p[3 * v + 3]!,
            p[3 * v + 5]!,
            p[3 * v + 6]!,
            p[3 * v + 8]!,
        ];
        const z = -y;
        const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
        if (det === 0) continue;
        const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det;
        const l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det;
        const l3 = 1 - l1 - l2;
        if (l1 < -1e-9 || l2 < -1e-9 || l3 < -1e-9) continue;
        const c = data.colors;
        shade *= l1 * c[4 * v]! + l2 * c[4 * v + 4]! + l3 * c[4 * v + 8]!;
    }
    return shade;
}

const all = (doc: AreaformDocument, extra: Partial<MeshOptions> = {}) => {
    const { walls, solids } = shadows(doc, extra);
    return (point: [number, number]) => shadeAt(walls, point) * shadeAt(solids, point);
};

const wall = (a: [number, number], b: [number, number], id?: string) => (G: string) =>
    ({ type: 'wall.add', levelId: G, ...(id && { id }), a, b, thickness: 0.2 }) as Command;

const opening = (wallId: string, kind: 'door' | 'window' | 'entrance', offset: number) =>
    ((G: string) => ({
        type: 'opening.add',
        levelId: G,
        opening: { id: `O-${kind}`, kind, host: 'wall', wallId, offset, width: 1 },
    })) as (G: string) => Command;

const rect = (x: number, y: number, w: number, h: number): [number, number][] => [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
];

describe('contact shadows', () => {
    it('lie along both faces of a Wall, darkest at its foot and gone past the band', () => {
        const shade = all(office(wall([2, 5], [10, 5])));
        // The Wall's faces are at y = 4.9 and 5.1.
        expect(shade([6, 5.12])).toBeLessThan(0.9);
        expect(shade([6, 4.88])).toBeLessThan(0.9);
        expect(shade([6, 5.1 + SHADOW_WIDTH / 2])).toBeGreaterThan(shade([6, 5.12]));
        expect(shade([6, 5.1 + SHADOW_WIDTH + 0.05])).toBe(1);
    });

    it('lie a hair over Zones and under door thresholds', () => {
        const { walls } = shadows(office(wall([2, 5], [10, 5])));
        const heights = new Set<number>();
        for (let i = 1; i < walls.positions.length; i += 3) heights.add(walls.positions[i]!);
        expect([...heights]).toEqual([expect.closeTo(SHADOW_LIFT, 6)]);
    });

    it('round a free end of a Wall', () => {
        const shade = all(office(wall([2, 5], [10, 5])));
        expect(shade([10.15, 5])).toBeLessThan(1);
        expect(shade([1.85, 5])).toBeLessThan(1);
    });

    it('leave a doorway clear, and run on under a window', () => {
        const door = all(office(wall([0, 5], [20, 5], 'W'), opening('W', 'door', 10)));
        expect(door([10, 5.2])).toBe(1);
        expect(door([8, 5.2])).toBeLessThan(1);
        const window = all(office(wall([0, 5], [20, 5], 'W'), opening('W', 'window', 10)));
        expect(window([10, 5.2])).toBeLessThan(1);
    });

    it('do not round the end of a Wall that a doorway opens at', () => {
        // The entrance takes the Wall's first metre: its end there is a jamb, not a free end.
        const shade = all(office(wall([2, 5], [10, 5], 'W'), opening('W', 'entrance', 0.5)));
        expect(shade([1.85, 5])).toBe(1);
    });

    it('round the outside of a bend', () => {
        const shade = all(office(wall([2, 2], [8, 2]), wall([8, 2], [8, 8])));
        // The outer corner of the mitre is at [8.1, 1.9].
        expect(shade([8.25, 1.75])).toBeLessThan(1);
    });

    it('fall only on the floor: not past the Outline, nor into a void', () => {
        const edge = all(office(wall([0, 0], [20, 0])));
        expect(edge([10, 0.2])).toBeLessThan(1);
        expect(edge([10, -0.2])).toBe(1);

        const atrium = all(
            office(wall([4, 3], [12, 3]), (G) => ({
                type: 'obstacle.add',
                levelId: G,
                obstacle: { id: 'V', kind: 'void', shape: { outer: rect(4, 3.1, 8, 3) } },
            })),
        );
        expect(atrium([8, 2.8])).toBeLessThan(1);
        expect(atrium([8, 3.3])).toBe(1);
    });

    it('are cut exactly at the edge of the floor, not in whole pieces', () => {
        // A column 0.3 m from the Outline, and another 0.3 m from a void: the band reaches the
        // edge and stops there.
        const doc = office(
            (G) => ({
                type: 'obstacle.add',
                levelId: G,
                obstacle: { id: 'C', kind: 'column', shape: { outer: rect(4, 0.3, 1, 1) } },
            }),
            (G) => ({
                type: 'obstacle.add',
                levelId: G,
                obstacle: { id: 'V', kind: 'void', shape: { outer: rect(10, 3, 4, 4) } },
            }),
            (G) => ({
                type: 'obstacle.add',
                levelId: G,
                obstacle: { id: 'D', kind: 'column', shape: { outer: rect(11, 1.7, 1, 1) } },
            }),
        );
        const shade = all(doc);
        expect(shade([4.5, 0.05])).toBeLessThan(1);
        expect(shade([4.5, -0.05])).toBe(1);
        expect(shade([11.5, 2.95])).toBeLessThan(1);
        expect(shade([11.5, 3.05])).toBe(1);
        // Nothing at all is drawn off the floor.
        const { solids } = shadows(doc);
        for (let i = 0; i < solids.positions.length; i += 3) {
            const [x, y] = [solids.positions[i]!, -solids.positions[i + 2]!];
            expect(y).toBeGreaterThanOrEqual(-1e-9);
            expect(x > 10 + 1e-9 && x < 14 - 1e-9 && y > 3 + 1e-9 && y < 7 - 1e-9).toBe(false);
        }
    });

    it('do not round a bend sharper than the mitre the Walls are cut square at', () => {
        // About 11°: wallOutlines cuts this mitre square, so no corner is drawn far off.
        const { walls } = shadows(office(wall([2, 5], [12, 5]), wall([12, 5], [2, 7])));
        const near = (x: number, y: number, [a, b]: [[number, number], [number, number]]) => {
            const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
            const t = Math.max(
                0,
                Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)),
            );
            return Math.hypot(x - (a[0] + dx * t), y - (a[1] + dy * t));
        };
        for (let i = 0; i < walls.positions.length; i += 3) {
            const [x, y] = [walls.positions[i]!, -walls.positions[i + 2]!];
            const distance = Math.min(
                near(x, y, [
                    [2, 5],
                    [12, 5],
                ]),
                near(x, y, [
                    [12, 5],
                    [2, 7],
                ]),
            );
            expect(distance).toBeLessThanOrEqual(0.1 + SHADOW_WIDTH + 1e-6);
        }
    });

    it('round a bend in two halves, each going down with its own Wall', () => {
        const { walls } = shadows(office(wall([2, 2], [8, 2]), wall([8, 2], [8, 8])));
        // Vertices out past the outer corner, [8.1, 1.9], belong to the corner's fan.
        const anchors = new Set<string>();
        for (let v = 0; v < walls.positions.length / 3; v++) {
            const [x, y] = [walls.positions[3 * v]!, -walls.positions[3 * v + 2]!];
            if (x > 8.1 + 1e-6 && y < 1.9 - 1e-6)
                anchors.add(`${walls.anchors[2 * v]},${-walls.anchors[2 * v + 1]!}`);
        }
        expect([...anchors].sort()).toEqual(['5,2', '8,5']);
    });

    it('ring an Obstacle, its corners rounded, and stay out from under it', () => {
        const doc = office((G) => ({
            type: 'obstacle.add',
            levelId: G,
            obstacle: { id: 'C', kind: 'column', shape: { outer: rect(4, 4, 1, 1) } },
        }));
        const shade = all(doc);
        for (const point of [
            [4.5, 3.9],
            [5.1, 4.5],
            [4.5, 5.1],
            [3.9, 4.5],
            [5.1, 5.1],
        ] as [number, number][])
            expect(shade(point)).toBeLessThan(1);
        expect(shade([4.5, 4.5])).toBe(1);
        // Obstacles never go down, so their band has no anchors.
        expect(shadows(doc).solids.anchors).toBeUndefined();
    });

    it('go down with their Wall: every vertex anchored at its middle', () => {
        const { walls } = shadows(office(wall([2, 5], [10, 5])));
        expect(walls.anchors.length).toBe((walls.positions.length / 3) * 2);
        for (let i = 0; i < walls.anchors.length; i += 2) {
            expect(walls.anchors[i]).toBeCloseTo(6);
            expect(walls.anchors[i + 1]).toBeCloseTo(-5);
        }
    });

    it('darken the sides of a Wall at its foot, unless turned off', () => {
        const doc = office(wall([2, 5], [10, 5]));
        const footAndTop = (extra: Partial<MeshOptions>) => {
            const { walls } = buildLevelMeshes(doc, doc.levels[0]!, { ...options, ...extra });
            const red = new Map<number, number>();
            for (let v = 0; v < walls.positions.length / 3; v++) {
                // Side faces only: their normals lie flat.
                if (Math.abs(walls.normals[3 * v + 1]!) > 0.5) continue;
                red.set(walls.positions[3 * v + 1]!, walls.colors[4 * v]!);
            }
            return [red.get(0)!, red.get(doc.levels[0]!.height)!];
        };
        const [foot, top] = footAndTop({});
        expect(foot).toBeLessThan(top!);
        const [plainFoot, plainTop] = footAndTop({ shadows: false });
        expect(plainFoot).toBe(plainTop);
    });

    it('darken a Wall by height above the floor, so the Wall below a sill matches the Wall beside it', () => {
        const doc = office(wall([0, 5], [20, 5], 'W'), opening('W', 'window', 10));
        const { walls } = buildLevelMeshes(doc, doc.levels[0]!, options);
        // Red of the sides' vertices, by height: only the piece below the sill has a row at 0.9 m.
        const red = new Map<string, number>();
        for (let v = 0; v < walls.positions.length / 3; v++) {
            if (Math.abs(walls.normals[3 * v + 1]!) > 0.5) continue;
            red.set(walls.positions[3 * v + 1]!.toFixed(3), walls.colors[4 * v]!);
        }
        const [floor, atSill, faded] = ['0.000', '0.900', '1.000'].map((y) => red.get(y)!) as [
            number,
            number,
            number,
        ];
        // The full Walls beside it fade from the floor to 1 m: at 0.9 m they are where it is.
        expect(atSill).toBeCloseTo(floor + (faded - floor) * 0.9, 4);
    });

    it('are left out when turned off', () => {
        const off = shadows(office(wall([2, 5], [10, 5])), { shadows: false });
        expect(off.walls.positions.length).toBe(0);
        expect(off.solids.positions.length).toBe(0);
    });
});

describe('shadowShades', () => {
    const screen = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

    it('darken a grey floor by the strength on screen at the foot, and not at all at the edge', () => {
        const rows = shadowShades([0.5, 0.5, 0.5], SHADOW_STRENGTH);
        for (const c of rows[0]!.slice(0, 3)) expect(screen(c)).toBeCloseTo(1 - SHADOW_STRENGTH);
        expect(rows.at(-1)).toEqual([1, 1, 1, 1]);
    });

    it('take the hue of a coloured floor, as dark on average', () => {
        const [r, g, b] = shadowShades([0.05, 0.2, 0.8], SHADOW_STRENGTH)[0]!.map(screen);
        expect(b!).toBeGreaterThan(r!);
        expect((r! + g! + b!) / 3).toBeLessThanOrEqual(1 - SHADOW_STRENGTH + 1e-9);
    });
});
