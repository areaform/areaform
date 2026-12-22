import {
    createEditor,
    createSpace,
    type Command,
    type HostedOpening,
    type Ring,
    type Vec2,
} from '@areaform/core';
import { describe, expect, it } from 'vitest';
import {
    buildScene,
    defaultTheme,
    drawnZoneColor,
    zoneLabelBoxes,
    type Box,
    type SceneItem,
    type SceneOptions,
} from './index.ts';
import { itemKey } from './scene.ts';

function square(x: number, y: number, size: number): Ring {
    return [
        [x, y],
        [x + size, y],
        [x + size, y + size],
        [x, y + size],
    ];
}

/** An expo Space; `G` is its ground Level id. Commands must all succeed. */
function expo(...commands: ((G: string) => Command)[]) {
    const doc = createSpace({ name: 'Expo', kind: 'exhibition', size: [40, 25] });
    const editor = createEditor(doc);
    const G = doc.levels[0]!.id;
    for (const command of commands) {
        const result = editor.exec(command(G));
        if (!result.ok) throw new Error(JSON.stringify(result.errors));
    }
    return { doc: editor.getDocument(), G };
}

const booth =
    (id: string, x: number, y: number, extra: object = {}) =>
    (levelId: string): Command => ({
        type: 'zone.add',
        levelId,
        zone: { id, shape: { outer: square(x, y, 3) }, category: 'booth', label: id, ...extra },
    });

const byRef = (items: SceneItem[], id: string) => items.filter((i) => i.ref.id === id);

describe('buildScene', () => {
    // The Outline's floor fill is opaque, so Underlays go above it (and below everything else).
    it('lists items in paint order: outline, underlay, zones, obstacles, stops, walls, openings, icons, labels', () => {
        const { doc, G } = expo(
            (G) => ({
                type: 'underlay.add',
                levelId: G,
                underlay: {
                    id: 'U',
                    src: 'a.png',
                    position: [0, 25],
                    scale: 0.1,
                    rotation: 0,
                    opacity: 1,
                    locked: true,
                },
            }),
            booth('A-1', 1, 1),
            (G) => ({
                type: 'obstacle.add',
                levelId: G,
                obstacle: { id: 'COL', kind: 'column', shape: { outer: square(10, 10, 1) } },
            }),
            () => ({ type: 'level.add', id: 'L2', name: 'Gallery' }),
            (G) => ({
                type: 'connection.add',
                connection: {
                    id: 'LIFT',
                    kind: 'elevator',
                    stops: [G, 'L2'].map((levelId) => ({
                        levelId,
                        shape: { outer: square(20, 20, 2) },
                    })),
                    bidirectional: true,
                },
            }),
            (G) => ({
                type: 'wall.add',
                levelId: G,
                id: 'W',
                a: [0, 8],
                b: [10, 8],
                thickness: 0.2,
            }),
            (G) => ({
                type: 'opening.add',
                levelId: G,
                opening: { id: 'D', kind: 'door', width: 1, host: 'wall', wallId: 'W', offset: 5 },
            }),
        );

        const scene = buildScene(doc, G, { zoom: 20 });

        expect(scene.map((i) => `${i.type}:${i.ref.kind}`)).toEqual([
            'polygon:level',
            'image:underlay',
            'polygon:zone',
            'polygon:obstacle',
            'polygon:stop',
            'polygon:wall',
            'opening:opening',
            'icon:stop',
            'label:zone',
        ]);
    });

    it('only includes the requested Level', () => {
        const { doc } = expo(booth('A-1', 1, 1), () => ({
            type: 'level.add',
            id: 'L2',
            name: 'Gallery',
        }));

        const scene = buildScene(doc, 'L2', { zoom: 20 });

        expect(byRef(scene, 'A-1')).toEqual([]);
    });
});

describe('styles', () => {
    it('layers theme default → Zone Category → Document style → Style Override → highlight', () => {
        const { doc, G } = expo(
            booth('PLAIN', 1, 1, { category: undefined }),
            booth('BOOTH', 5, 1),
            booth('STYLED', 9, 1, { style: { fill: '#00ff00', opacity: 0.5 } }),
            booth('SOLD', 13, 1, { style: { fill: '#00ff00' } }),
            booth('PICKED', 17, 1),
        );
        const theme = {
            ...defaultTheme,
            zone: { fill: '#dddddd', stroke: '#999999', opacity: 1 },
            categories: { booth: { fill: '#ffcc00' } },
            highlight: { stroke: '#ff0000', strokeWidth: 3 },
        };

        const scene = buildScene(doc, G, {
            zoom: 20,
            theme,
            styleResolver: (ref) => (ref.id === 'SOLD' ? { fill: '#888888' } : undefined),
            highlight: [{ kind: 'zone', id: 'PICKED', levelId: G }],
        });
        const style = (id: string) => byRef(scene, id).find((i) => i.type === 'polygon')!.style;

        expect(style('PLAIN')).toMatchObject({ fill: '#dddddd', stroke: '#999999', opacity: 1 });
        expect(style('BOOTH')).toMatchObject({ fill: '#ffcc00', stroke: '#999999' });
        expect(style('STYLED')).toMatchObject({ fill: '#00ff00', opacity: 0.5 });
        expect(style('SOLD')).toMatchObject({ fill: '#888888' });
        expect(style('PICKED')).toMatchObject({
            fill: '#ffcc00',
            stroke: '#ff0000',
            strokeWidth: 3,
        });
    });

    it('focus keeps the picked Zones and their names, and fades every other Zone (ADR-0038)', () => {
        const { doc, G } = expo(
            booth('PICKED', 1, 1, { category: 'cafe' }),
            booth('OTHER', 5, 1, { category: 'wc', style: { fill: '#00ff00' } }),
        );
        const scene = buildScene(doc, G, {
            zoom: 40,
            focus: ['PICKED'],
            // The host's status colours give way to the focus.
            styleResolver: () => ({ fill: '#888888' }),
        });
        const polygon = (id: string) => byRef(scene, id).find((i) => i.type === 'polygon')!.style;
        const label = (id: string) => byRef(scene, id).find((i) => i.type === 'label')!;

        expect(polygon('PICKED')).toMatchObject({ fill: '#888888', strokeWidth: 3 });
        expect(polygon('OTHER')).toMatchObject(defaultTheme.unfocused);
        expect(label('PICKED').type === 'label' && label('PICKED').style.opacity).toBeUndefined();
        expect(label('OTHER').type === 'label' && label('OTHER').style.opacity).toBe(
            defaultTheme.unfocusedLabelOpacity,
        );
        const icon = byRef(scene, 'OTHER').find((i) => i.type === 'icon');
        expect(icon?.type === 'icon' && icon.style.opacity).toBe(
            defaultTheme.unfocusedLabelOpacity,
        );

        // An empty focus is none.
        const plain = buildScene(doc, G, { zoom: 40, focus: [] });
        expect(byRef(plain, 'OTHER').find((i) => i.type === 'polygon')!.style).toMatchObject({
            fill: '#00ff00',
        });
    });

    it('draws Restricted Zones with the restricted style', () => {
        const { doc, G } = expo(booth('AISLE', 1, 1, { category: 'aisle', restricted: true }));

        const scene = buildScene(doc, G, { zoom: 20 });

        const aisle = byRef(scene, 'AISLE').find((i) => i.type === 'polygon');
        expect(aisle?.type === 'polygon' && aisle.style).toMatchObject(defaultTheme.restricted);
    });
});

describe('labels', () => {
    it('places a label at the visual centre of the Zone, sized in metres', () => {
        const { doc, G } = expo(booth('A-1', 1, 1));

        const label = buildScene(doc, G, { zoom: 20 }).find((i) => i.type === 'label');

        expect(label).toMatchObject({ text: 'A-1', size: defaultTheme.labelSize });
        if (label?.type !== 'label') throw new Error('expected a label');
        expect(label.position[0]).toBeCloseTo(2.5);
        expect(label.position[1]).toBeCloseTo(2.5);
    });

    it('keeps the label inside an L-shaped Zone, where the centroid falls outside', () => {
        const lShape: Ring = [
            [0, 0],
            [10, 0],
            [10, 2],
            [2, 2],
            [2, 10],
            [0, 10],
        ];
        const { doc, G } = expo((G) => ({
            type: 'zone.add',
            levelId: G,
            zone: { id: 'L', shape: { outer: lShape }, label: 'L' },
        }));

        const label = buildScene(doc, G, { zoom: 20 }).find((i) => i.type === 'label');

        if (label?.type !== 'label') throw new Error('expected a label');
        const [x, y] = label.position;
        expect(x < 2 || y < 2).toBe(true);
    });

    it('fades a name by the opacity a resolver gives it', () => {
        const { doc, G } = expo(booth('A-1', 1, 1));

        const label = buildScene(doc, G, {
            zoom: 20,
            labelResolver: () => ({ opacity: 0.4 }),
        }).find((i) => i.type === 'label');

        expect(label).toMatchObject({ text: 'A-1', style: { opacity: 0.4 } });
    });

    it('uses the Zone labelAnchor and labelSize when given', () => {
        const { doc, G } = expo(booth('A-1', 1, 1, { labelAnchor: [2.5, 3], labelSize: 0.9 }));

        const label = buildScene(doc, G, { zoom: 20 }).find((i) => i.type === 'label');

        expect(label).toMatchObject({ position: [2.5, 3], size: 0.9 });
    });

    it('wraps a long name onto two lines inside its Zone, as the 3D view does', () => {
        const { doc, G } = expo(booth('A-1', 1, 1, { label: 'Acme Robotics', labelSize: 1 }));

        const label = buildScene(doc, G, { zoom: 20, measure: (t) => t.length * 0.5 }).find(
            (i) => i.type === 'label',
        );

        expect(label).toMatchObject({ text: 'Acme Robotics', lines: ['Acme', 'Robotics'] });
        if (label?.type !== 'label') throw new Error('expected a label');
        // Robotics, 4 font heights wide plus margins, in a 3 m booth.
        expect(label.size).toBeLessThan(1);
    });

    it("draws the label in the Zone's labelColor, or the Theme's label colour", () => {
        const { doc, G } = expo(booth('A-1', 1, 1, { labelColor: '#ffffff' }), booth('A-2', 5, 1));

        const labels = buildScene(doc, G, { zoom: 20 }).filter((i) => i.type === 'label');

        expect(labels.map((l) => l.style.fill)).toEqual(['#ffffff', defaultTheme.label.fill]);
    });

    it('hides labels that would be smaller than the minimum on-screen size', () => {
        const { doc, G } = expo(booth('A-1', 1, 1, { labelSize: 0.5 }));
        const minPx = defaultTheme.minLabelPx;

        expect(
            buildScene(doc, G, { zoom: (minPx / 0.5) * 0.9 }).some((i) => i.type === 'label'),
        ).toBe(false);
        expect(
            buildScene(doc, G, { zoom: (minPx / 0.5) * 1.1 }).some((i) => i.type === 'label'),
        ).toBe(true);
    });
});

describe('Connection icons', () => {
    const lift =
        (kind: 'stairs' | 'elevator' | 'escalator' | 'ramp', size: number) =>
        (G: string): Command => ({
            type: 'connection.add',
            connection: {
                id: 'C',
                kind,
                stops: [G, 'L2'].map((levelId) => ({
                    levelId,
                    shape: { outer: square(20, 10, size) },
                })),
                bidirectional: true,
            },
        });
    const withLevel2 = () => ({ type: 'level.add', id: 'L2', name: 'Gallery' }) as const;
    const iconOf = (items: SceneItem[]) => items.find((i) => i.type === 'icon');

    it("puts the Connection kind's icon in the middle of each Stop on the Level", () => {
        for (const kind of ['stairs', 'elevator', 'escalator', 'ramp'] as const) {
            const { doc, G } = expo(withLevel2, lift(kind, 3));

            const icon = iconOf(buildScene(doc, G, { zoom: 20 }));

            expect(icon).toMatchObject({
                type: 'icon',
                ref: { kind: 'stop', id: 'C', levelId: G },
                kind,
                svg: defaultTheme.connectionIcons[kind],
                size: defaultTheme.connectionIconSize,
            });
            if (icon?.type !== 'icon') throw new Error('expected an icon');
            expect(icon.position[0]).toBeCloseTo(21.5);
            expect(icon.position[1]).toBeCloseTo(11.5);
        }
    });

    it('has a distinct SVG icon for every kind', () => {
        const icons = Object.values(defaultTheme.connectionIcons);
        expect(icons).toHaveLength(4);
        expect(new Set(icons).size).toBe(4);
        for (const svg of icons) expect(svg).toMatch(/^<svg[\s\S]*<\/svg>$/);
    });

    it('shrinks the icon to fit a small Stop, and leaves it out when too small to see', () => {
        const { doc, G } = expo(withLevel2, lift('elevator', 1));

        const icon = iconOf(buildScene(doc, G, { zoom: 20 }));
        expect(icon?.type === 'icon' && icon.size).toBeLessThan(1);
        expect(iconOf(buildScene(doc, G, { zoom: 2 }))).toBeUndefined();
    });

    it('takes its icons from the Theme, so a host can replace them', () => {
        const { doc, G } = expo(withLevel2, lift('stairs', 3));
        const svg = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg>';
        const theme = {
            ...defaultTheme,
            connectionIcons: { ...defaultTheme.connectionIcons, stairs: svg },
        };

        expect(iconOf(buildScene(doc, G, { zoom: 20, theme }))).toMatchObject({ svg });
    });
});

describe('zoneLabelBoxes', () => {
    it('gives the box each shown Zone name covers, centred where the scene draws it', () => {
        const { doc, G } = expo(
            booth('A-1', 1, 1),
            booth('B-1', 10, 1, { label: 'Meeting room', labelAnchor: [11, 2] }),
            booth('C-1', 20, 1, { label: undefined }),
        );
        const level = doc.levels.find((l) => l.id === G)!;

        const boxes = zoneLabelBoxes(level, 20);

        expect(boxes).toHaveLength(2);
        const [short, long] = boxes as [Box, Box];
        const middle = (b: Box): Vec2 => [(b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2];
        expect(middle(short)[0]).toBeCloseTo(2.5);
        expect(middle(short)[1]).toBeCloseTo(2.5);
        expect(middle(long)).toEqual([11, 2]);
        expect(short.maxY - short.minY).toBeCloseTo(defaultTheme.labelSize);
        // A longer name is wider, and wider than it is tall.
        expect(long.maxX - long.minX).toBeGreaterThan(short.maxX - short.minX);
        expect(long.maxX - long.minX).toBeGreaterThan(long.maxY - long.minY);
    });

    it('leaves out names too small to be drawn', () => {
        const { doc, G } = expo(booth('A-1', 1, 1));
        const level = doc.levels.find((l) => l.id === G)!;

        expect(zoneLabelBoxes(level, 1)).toEqual([]);
    });
});

describe('walls and openings', () => {
    it('draws a lone Wall as a rectangle along its centre-line', () => {
        const { doc, G } = expo((G) => ({
            type: 'wall.add',
            levelId: G,
            id: 'W',
            a: [0, 5],
            b: [10, 5],
            thickness: 0.2,
        }));

        const wall = byRef(buildScene(doc, G, { zoom: 20 }), 'W')[0];

        expect(wall?.type === 'polygon' && wall.shape.outer).toEqual([
            [0, 4.9],
            [10, 4.9],
            [10, 5.1],
            [0, 5.1],
        ]);
    });

    it('places an Opening on its Wall with the Wall thickness', () => {
        const { doc, G } = expo(
            (G) => ({
                type: 'wall.add',
                levelId: G,
                id: 'W',
                a: [0, 5],
                b: [0, 15],
                thickness: 0.2,
            }),
            (G) => ({
                type: 'opening.add',
                levelId: G,
                opening: {
                    id: 'D',
                    kind: 'door',
                    width: 0.9,
                    host: 'wall',
                    wallId: 'W',
                    offset: 3,
                },
            }),
        );

        const opening = byRef(buildScene(doc, G, { zoom: 20 }), 'D')[0];

        expect(opening).toMatchObject({ type: 'opening', kind: 'door', width: 0.9, depth: 0.2 });
        if (opening?.type !== 'opening') throw new Error('expected an opening');
        expect(opening.position[0]).toBeCloseTo(0);
        expect(opening.position[1]).toBeCloseTo(8);
        expect(opening.angle).toBeCloseTo(Math.PI / 2);
    });

    it('passes on which jamb a door hangs from and which way it swings', () => {
        const door =
            (id: string, offset: number, swing: Pick<HostedOpening, 'hinge' | 'swing'> = {}) =>
            (G: string): Command => ({
                type: 'opening.add',
                levelId: G,
                opening: {
                    id,
                    kind: 'door',
                    width: 0.9,
                    host: 'wall',
                    wallId: 'W',
                    offset,
                    ...swing,
                },
            });
        const { doc, G } = expo(
            (G) => ({
                type: 'wall.add',
                levelId: G,
                id: 'W',
                a: [0, 5],
                b: [10, 5],
                thickness: 0.2,
            }),
            door('D1', 2),
            door('D2', 5, { hinge: 'end', swing: 'right' }),
        );
        const scene = buildScene(doc, G, { zoom: 20 });

        expect(byRef(scene, 'D1')[0]).toMatchObject({ hinge: 'start', swing: 'left' });
        expect(byRef(scene, 'D2')[0]).toMatchObject({ hinge: 'end', swing: 'right' });
    });

    it('tells which side of an Opening on the Outline is inside, so entrances can point in', () => {
        // The expo Outline is 40 × 25 from the origin.
        const { doc, G } = expo(
            (G) => ({
                type: 'wall.add',
                levelId: G,
                id: 'S',
                a: [0, 0],
                b: [40, 0],
                thickness: 0.3,
            }),
            (G) => ({
                type: 'wall.add',
                levelId: G,
                id: 'N',
                a: [40, 25],
                b: [0, 25],
                thickness: 0.3,
            }),
            (G) => ({
                type: 'wall.add',
                levelId: G,
                id: 'X',
                a: [10, 5],
                b: [10, 15],
                thickness: 0.1,
            }),
            ...(
                [
                    ['E1', 'S'],
                    ['E2', 'N'],
                    ['P', 'X'],
                ] as const
            ).map(([id, wallId]) => (G: string): Command => ({
                type: 'opening.add',
                levelId: G,
                opening: { id, kind: 'entrance', width: 3, host: 'wall', wallId, offset: 5 },
            })),
            (G) => ({
                type: 'opening.add',
                levelId: G,
                opening: {
                    id: 'F',
                    kind: 'emergency-exit',
                    width: 2,
                    host: 'free',
                    position: [0, 12],
                    angle: Math.PI / 2,
                },
            }),
        );
        const scene = buildScene(doc, G, { zoom: 20 });
        const inside = (id: string) => {
            const item = byRef(scene, id)[0];
            return item?.type === 'opening' ? item.inside : 'missing';
        };

        expect(inside('E1')).toBe('left');
        expect(inside('E2')).toBe('left');
        // Facing north along the west edge, the building is on the right.
        expect(inside('F')).toBe('right');
        // A gap in an inner Wall has building on both sides.
        expect(inside('P')).toBeUndefined();
    });

    it('marks a free Opening, drawn as a narrow gap, and not one in a Wall', () => {
        const { doc, G } = expo(
            (G) => ({
                type: 'wall.add',
                levelId: G,
                id: 'W',
                a: [0, 5],
                b: [10, 5],
                thickness: 0.2,
            }),
            (G) => ({
                type: 'opening.add',
                levelId: G,
                opening: { id: 'D', kind: 'door', width: 1, host: 'wall', wallId: 'W', offset: 3 },
            }),
            (G) => ({
                type: 'opening.add',
                levelId: G,
                opening: {
                    id: 'F',
                    kind: 'entrance',
                    width: 2,
                    host: 'free',
                    position: [0, 12],
                    angle: Math.PI / 2,
                },
            }),
        );
        const scene = buildScene(doc, G, { zoom: 20 });

        expect(byRef(scene, 'F')[0]).toMatchObject({ type: 'opening', free: true });
        expect(byRef(scene, 'D')[0]).not.toHaveProperty('free');
    });

    it('draws emergency exits in their own colour', () => {
        const { doc, G } = expo((G) => ({
            type: 'opening.add',
            levelId: G,
            opening: {
                id: 'F',
                kind: 'emergency-exit',
                width: 2,
                host: 'free',
                position: [0, 12],
                angle: Math.PI / 2,
            },
        }));

        const exit = byRef(buildScene(doc, G, { zoom: 20 }), 'F')[0];

        expect(exit).toMatchObject({ style: defaultTheme.emergencyExit });
        expect(defaultTheme.emergencyExit.stroke).not.toBe(defaultTheme.opening.stroke);
    });

    it('drops Openings and small Obstacles when they would be too small to see', () => {
        const { doc, G } = expo(
            (G) => ({
                type: 'wall.add',
                levelId: G,
                id: 'W',
                a: [0, 5],
                b: [10, 5],
                thickness: 0.2,
            }),
            (G) => ({
                type: 'opening.add',
                levelId: G,
                opening: { id: 'D', kind: 'door', width: 1, host: 'wall', wallId: 'W', offset: 3 },
            }),
            (G) => ({
                type: 'obstacle.add',
                levelId: G,
                obstacle: { id: 'COL', kind: 'column', shape: { outer: square(20, 20, 0.4) } },
            }),
        );
        const tiny = defaultTheme.minFeaturePx / 2;

        const scene = buildScene(doc, G, { zoom: tiny });

        expect(byRef(scene, 'D')).toEqual([]);
        expect(byRef(scene, 'COL')).toEqual([]);
        expect(byRef(scene, 'W')).toHaveLength(1);
    });

    it('resolves Underlay images through the host, keeping the Document as it is', () => {
        const { doc } = expo((G) => ({
            type: 'underlay.add',
            levelId: G,
            underlay: {
                id: 'U',
                src: 'source.png',
                position: [0, 25],
                scale: 0.1,
                rotation: 0,
                opacity: 0.5,
                locked: true,
            },
        }));
        const levelId = doc.levels[0]!.id;
        const images = (options: SceneOptions) =>
            buildScene(doc, levelId, options).filter((item) => item.type === 'image');
        expect(images({ zoom: 10, resolveAsset: (src) => `blob:test/${src}` })).toMatchObject([
            { src: 'blob:test/source.png' },
        ]);
        expect(images({ zoom: 10 })).toMatchObject([{ src: 'source.png' }]);
        expect(doc.levels[0]!.underlays[0]!.src).toBe('source.png');
    });
});

describe('objects', () => {
    const object =
        (id: string, type: string, position: Vec2, rotation = 0) =>
        (levelId: string): Command => ({
            type: 'object.add',
            levelId,
            object: { id, type, position, rotation },
        });
    const objectsOf = (items: SceneItem[]) =>
        items.filter((i): i is Extract<SceneItem, { type: 'object' }> => i.type === 'object');

    it('draws footprints over the Zones and under the Walls', () => {
        const { doc, G } = expo(
            booth('A', 10, 10),
            object('desk', 'desk-1.6m', [11.5, 11.5]),
            (G) => ({ type: 'wall.add', levelId: G, a: [0, 0], b: [10, 0], thickness: 0.2 }),
        );
        const items = buildScene(doc, G, { zoom: 40 });
        const at = (kind: string) => items.findIndex((i) => i.ref.kind === kind);
        expect(at('object')).toBeGreaterThan(at('zone'));
        expect(at('object')).toBeLessThan(at('wall'));
    });

    it('turns the footprint by its rotation and marks the front in the Editor', () => {
        const { doc, G } = expo(object('desk', 'desk-1.6m', [5, 5], 67.5));
        const [item] = objectsOf(buildScene(doc, G, { zoom: 40, objects: 'edit' }));
        expect(item!.size).toEqual([1.6, 0.8]);
        expect(item!.angle).toBeCloseTo((67.5 * Math.PI) / 180);
        expect(item!.front).toBe(true);
        expect(item!.style.fill).toBe(defaultTheme.object.fill);
    });

    it('draws faint footprints without a front for visitors, and none when off', () => {
        const { doc, G } = expo(object('desk', 'desk-1.6m', [5, 5]));
        const [faint] = objectsOf(buildScene(doc, G, { zoom: 40 }));
        expect(faint!.front).toBeUndefined();
        expect(faint!.style).toEqual(defaultTheme.objectFaint);
        expect(objectsOf(buildScene(doc, G, { zoom: 40, objects: 'off' }))).toEqual([]);
    });

    it('draws a pot plant round, a planter as its trough, an unknown Type as a plain box', () => {
        const { doc, G } = expo(
            object('plant', 'plant-pot', [5, 5]),
            object('planter', 'planter-1.2m', [8, 5]),
            object('mystery', 'no-such-type', [8, 5]),
        );
        const [plant, planter, mystery] = objectsOf(
            buildScene(doc, G, { zoom: 40, objects: 'edit' }),
        );
        expect(plant!.round).toBe(true);
        expect(planter!.round).toBeUndefined();
        expect(plant!.front).toBeUndefined();
        expect(mystery!.round).toBeUndefined();
        expect(mystery!.size).toEqual([0.6, 0.6]);
    });

    it('puts chairs under desks, so a desk covers a chair pushed under it', () => {
        const { doc, G } = expo(
            object('desk', 'desk-1.6m', [5, 5]),
            object('chair', 'chair-office', [5, 4.8]),
        );
        expect(objectsOf(buildScene(doc, G, { zoom: 40 })).map((i) => i.ref.id)).toEqual([
            'chair',
            'desk',
        ]);
    });

    it('leaves out Objects in a Zone the host hides, and those too small to see', () => {
        const { doc, G } = expo(
            booth('A', 10, 10),
            object('in', 'shelf-1.2m', [11.5, 11.5]),
            object('out', 'shelf-1.2m', [5, 5]),
        );
        const hidden = buildScene(doc, G, {
            zoom: 40,
            styleResolver: (ref) => (ref.id === 'A' ? { opacity: 0 } : undefined),
        });
        expect(objectsOf(hidden).map((i) => i.ref.id)).toEqual(['out']);
        expect(objectsOf(buildScene(doc, G, { zoom: 1 }))).toEqual([]);
    });

    it('fades Objects outside the focused Zones', () => {
        const { doc, G } = expo(
            booth('A', 10, 10),
            object('in', 'shelf-1.2m', [11.5, 11.5]),
            object('out', 'shelf-1.2m', [5, 5]),
        );
        const [inside, outside] = objectsOf(buildScene(doc, G, { zoom: 40, focus: ['A'] }));
        expect(inside!.style.opacity).toBe(defaultTheme.objectFaint.opacity);
        expect(outside!.style.opacity).toBeCloseTo(
            defaultTheme.objectFaint.opacity! * defaultTheme.unfocusedLabelOpacity,
        );
    });

    it('fades the front bar with its Object, whatever opacity the Theme gives Objects', () => {
        const { doc, G } = expo(
            booth('A', 10, 10),
            object('in', 'shelf-1.2m', [11.5, 11.5]),
            object('out', 'shelf-1.2m', [5, 5]),
        );
        const theme = { ...defaultTheme, object: { ...defaultTheme.object, opacity: 0.5 } };
        const [inside, outside] = objectsOf(
            buildScene(doc, G, { zoom: 40, objects: 'edit', focus: ['A'], theme }),
        );
        expect(inside!.frontStyle!.opacity).toBe(1);
        expect(outside!.frontStyle!.opacity).toBe(defaultTheme.unfocusedLabelOpacity);
    });
});

describe('name halo', () => {
    const labelOf = (items: SceneItem[], id: string) =>
        items.find((i) => i.type === 'label' && i.ref.id === id) as
            Extract<SceneItem, { type: 'label' }> | undefined;

    it("puts a halo round a name in its Zone's colour as drawn, the host's look included", () => {
        const { doc, G } = expo(booth('A', 10, 10), booth('B', 20, 10));
        const items = buildScene(doc, G, {
            zoom: 40,
            styleResolver: (ref) => (ref.id === 'B' ? { fill: '#ff0000' } : undefined),
        });
        expect(labelOf(items, 'A')!.halo).toEqual({
            color: defaultTheme.categories.booth!.fill,
            width: defaultTheme.labelHalo.width,
        });
        expect(labelOf(items, 'B')!.halo!.color).toBe('#ff0000');
    });

    it('lays a see-through Zone over the floor, and never changes the name’s own colour', () => {
        const { doc, G } = expo(booth('A', 10, 10, { labelColor: '#ffffff' }));
        const items = buildScene(doc, G, {
            zoom: 40,
            styleResolver: () => ({ fill: '#000000', opacity: 0.5 }),
        });
        const label = labelOf(items, 'A')!;
        expect(label.style.fill).toBe('#ffffff');
        // Half black over the floor's #f7f6f2.
        expect(label.halo!.color).toBe('#7c7b79');
    });

    it("takes the Theme's colour when it gives one, and draws none at width 0", () => {
        const { doc, G } = expo(booth('A', 10, 10));
        const fixed = { ...defaultTheme, labelHalo: { width: 3, color: '#ffffff' } };
        expect(labelOf(buildScene(doc, G, { zoom: 40, theme: fixed }), 'A')!.halo).toEqual({
            color: '#ffffff',
            width: 3,
        });
        const none = { ...defaultTheme, labelHalo: { width: 0 } };
        expect(labelOf(buildScene(doc, G, { zoom: 40, theme: none }), 'A')!.halo).toBeUndefined();
    });
});

describe('drawnZoneColor', () => {
    it('is the fill over the floor at its opacity, or the floor without a fill', () => {
        expect(drawnZoneColor({ fill: '#ff0000' }, '#ffffff')).toBe('#ff0000');
        expect(drawnZoneColor({ fill: '#000000', opacity: 0.5 }, '#ffffff')).toBe('#808080');
        expect(drawnZoneColor({}, '#f7f6f2')).toBe('#f7f6f2');
    });
});

describe('stands (ADR-0043)', () => {
    /** Two booths side by side, the left one with a stand; aisles everywhere else. */
    const row = (extra: object = { stand: { style: 'shell' } }) =>
        expo(booth('A', 5, 5, extra), booth('B', 8, 5));
    const bands = (items: SceneItem[], id: string) =>
        byRef(items, id).filter(
            (i): i is Extract<SceneItem, { type: 'polygon' }> =>
                i.type === 'polygon' && i.style.fill === defaultTheme.stand.fill,
        );

    it('draws a stand’s closed side as a thin band inside its edge, and nothing on its open sides', () => {
        const { doc, G } = row();
        const [band, ...rest] = bands(buildScene(doc, G, { zoom: 20 }), 'A');
        expect(rest).toEqual([]);
        // The side against B, x = 8, drawn just inside A.
        const xs = band!.shape.outer.map((p) => p[0]);
        expect(Math.max(...xs)).toBeCloseTo(8);
        expect(Math.min(...xs)).toBeCloseTo(8 - 0.06);
    });

    it('gives each band a key of its own, apart from its booth (the renderer keeps one shape per key)', () => {
        const { doc, G } = row({ stand: { style: 'shell', sides: { 2: false } } });
        const keys = buildScene(doc, G, { zoom: 20 }).map(itemKey);
        expect(new Set(keys).size).toBe(keys.length);
    });

    it('draws nothing for a booth without a stand', () => {
        const { doc, G } = row();
        expect(bands(buildScene(doc, G, { zoom: 20 }), 'B')).toEqual([]);
    });

    it('follows the sides switched by hand', () => {
        const { doc, G } = row({ stand: { style: 'shell', sides: { 0: false, 1: true } } });
        const [band, ...rest] = bands(buildScene(doc, G, { zoom: 20 }), 'A');
        expect(rest).toEqual([]);
        // Side 0 is the south one, y = 5.
        expect(Math.min(...band!.shape.outer.map((p) => p[1]))).toBeCloseTo(5);
    });

    it('is as wide as the Theme says at any zoom, so never wider than a Wall on screen', () => {
        const { doc, G } = row();
        const [band] = bands(buildScene(doc, G, { zoom: 2 }), 'A');
        const xs = band!.shape.outer.map((p) => p[0]);
        expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(defaultTheme.standWidth);
    });

    it('goes with its booth when a host hides the booth', () => {
        const { doc, G } = row();
        const scene = buildScene(doc, G, {
            zoom: 20,
            styleResolver: (ref) => (ref.id === 'A' ? { opacity: 0 } : undefined),
        });
        expect(bands(scene, 'A')).toEqual([]);
    });

    it('is drawn under the furniture, so a shelf against a closed side shows whole', () => {
        const { doc, G } = expo(
            booth('A', 5, 5, { stand: { style: 'shell' } }),
            booth('B', 8, 5),
            (levelId) => ({
                type: 'object.add',
                levelId,
                object: { id: 'S', type: 'shelf-1.2m', position: [7.7, 6.5], rotation: 90 },
            }),
        );
        const scene = buildScene(doc, G, { zoom: 20 });
        const band = scene.findIndex((i) => i.type === 'polygon' && i.part !== undefined);
        const shelf = scene.findIndex((i) => i.type === 'object');
        expect(band).toBeGreaterThanOrEqual(0);
        expect(band).toBeLessThan(shelf);
    });

    it('keeps its look under a host’s colours, and goes pale when another booth is in focus', () => {
        const { doc, G } = row();
        const sold = buildScene(doc, G, {
            zoom: 20,
            styleResolver: (ref) => (ref.id === 'A' ? { fill: '#00aa00' } : undefined),
        });
        expect(bands(sold, 'A')).toHaveLength(1);
        const focused = buildScene(doc, G, { zoom: 20, focus: ['B'] });
        const pale = byRef(focused, 'A').filter(
            (i) => i.type === 'polygon' && i.style.fill === defaultTheme.unfocused.stroke,
        );
        expect(pale).toHaveLength(1);
    });
});
