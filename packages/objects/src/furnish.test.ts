import { readFileSync } from 'node:fs';
import {
    createEditor,
    createSpace,
    diagnose,
    locateInShape,
    objectRing,
    rectangle,
    ringsOverlap,
    type AreaformDocument,
    type Level,
    type Vec2,
    type Zone,
} from '@areaform/core';
import { describe, expect, it } from 'vitest';
import { footprintOf, objectType } from './catalogue.ts';
import {
    furnishCommands,
    furnishPlan,
    furnishRule,
    furnishZone,
    longestSide,
    sideDirection,
    STAND_INSET,
    widestGap,
    zoneObjects,
    type Span,
} from './furnish.ts';

const square = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
];

/** A Space of `kind` with one walled room `w` × `d` m, a door in its south Wall, and its Zone. */
function room(kind: string, category: string, w: number, d: number, extra: Partial<Zone> = {}) {
    const doc = createSpace({ name: 'Test', kind, size: [w + 2, d + 2] });
    const level = doc.levels[0]!;
    const corners = square(1, 1, 1 + w, 1 + d);
    level.wallNodes = corners.map((position, i) => ({ id: `n${i}`, position }));
    level.walls = corners.map((_, i) => ({
        id: `w${i}`,
        a: `n${i}`,
        b: `n${(i + 1) % 4}`,
        thickness: 0.1,
    }));
    level.openings = [
        { id: 'door', kind: 'door', host: 'wall', wallId: 'w0', offset: w / 2, width: 0.9 },
    ];
    const zone: Zone = { id: 'z', shape: { outer: corners }, category, ...extra };
    level.zones = [zone];
    return { doc, level, zone };
}

const objectProblems = (doc: AreaformDocument) =>
    diagnose(doc, { objectTypes: (type) => objectType(type) }).filter((d) =>
        d.code.startsWith('object'),
    );

/** The Document with the proposal applied, as Apply does. */
function applied(doc: AreaformDocument, level: Level, zoneId: string, variant = 0) {
    const proposal = furnishZone(doc, level.id, zoneId, { variant })!;
    const replaced = new Set(proposal.replaces.map((o) => o.id));
    level.objects = [
        ...(level.objects ?? []).filter((o) => !replaced.has(o.id)),
        ...proposal.objects,
    ];
    return proposal;
}

describe('furnishRule', () => {
    it('gives each Category its rule, by the kind of Space where a Category is shared', () => {
        expect(furnishRule('office', 'open-space')).toBe('open-space');
        expect(furnishRule('office', 'room')).toBe('private-office');
        expect(furnishRule('exhibition', 'room')).toBeUndefined();
        expect(furnishRule('mall', 'unit')).toBe('shop');
        expect(furnishRule('storage', 'unit')).toBeUndefined();
        expect(furnishRule('mall', 'fashion')).toBe('shop');
        expect(furnishRule('cafe', 'table')).toBe('cafe-table');
        expect(furnishRule('exhibition', 'sponsor')).toBe('booth');
        expect(furnishRule('office', 'corridor')).toBe('plants');
        expect(furnishRule('office', 'wc')).toBeUndefined();
        for (const kind of ['office', 'cafe', 'flat'])
            expect(furnishRule(kind, 'kitchen')).toBe('kitchen');
        expect(furnishRule('office', undefined)).toBeUndefined();
    });
});

describe('furnishZone', () => {
    it('lays a meeting table with six chairs, and nothing it proposes is a Problem', () => {
        const { doc, level } = room('office', 'meeting-room', 5, 4);
        const proposal = applied(doc, level, 'z');
        const types = proposal.objects.map((o) => o.type);
        expect(types.filter((t) => t === 'table-meeting-2.4m')).toHaveLength(1);
        expect(types.filter((t) => t === 'chair-office')).toHaveLength(6);
        expect(objectProblems(doc)).toEqual([]);
    });

    it('puts a tall plant in some corners of a big Zone, never of a small one', () => {
        const tall = (w: number, d: number) =>
            [0, 1, 2, 3, 4, 5].flatMap((variant) => {
                const { doc, level } = room('office', 'reception', w, d);
                return furnishZone(doc, level.id, 'z', { variant })!.objects.map((o) => o.type);
            });
        expect(tall(8, 6)).toContain('plant-tall');
        expect(tall(5, 4)).not.toContain('plant-tall');
    });

    it('keeps the door clear', () => {
        const { doc, level } = room('mall', 'books', 8, 6);
        const proposal = applied(doc, level, 'z');
        expect(proposal.objects.length).toBeGreaterThan(5);
        // 1 m in from the Wall's face, which is half its 0.1 m thickness in from its middle.
        const doorway = { outer: square(4.55 - 0.2, 1, 5.45 + 0.2, 2.05) };
        for (const object of proposal.objects)
            expect(
                ringsOverlap(objectRing(object, objectType(object.type)!.footprint), doorway.outer),
            ).toBe(false);
        expect(objectProblems(doc)).toEqual([]);
    });

    it('gives the same layout for the same variant', () => {
        const { doc, level } = room('office', 'open-space', 12, 9);
        const strip = (v: number) =>
            furnishZone(doc, level.id, 'z', { variant: v })!.objects.map((o) => [
                o.type,
                o.position,
                o.rotation,
            ]);
        expect(strip(3)).toEqual(strip(3));
        const variants = new Set([0, 1, 2, 3, 4, 5, 6, 7].map((v) => JSON.stringify(strip(v))));
        expect(variants.size).toBeGreaterThan(1);
    });

    it('runs the rows along a direction given', () => {
        const { doc, level, zone } = room('office', 'meeting-room', 4, 6);
        // Along the longest side, the 6 m one: the table stands north–south.
        const along = furnishZone(doc, level.id, 'z')!.objects[0]!;
        expect(Math.abs(Math.sin((along.rotation * Math.PI) / 180))).toBeCloseTo(1);
        // Along the south side instead: east–west.
        const across = furnishZone(doc, level.id, 'z', { direction: sideDirection(zone, 0) })!
            .objects[0]!;
        expect(Math.abs(Math.cos((across.rotation * Math.PI) / 180))).toBeCloseTo(1);
    });

    it('leaves the Zones inside alone, and refuses a Restricted Zone', () => {
        const { doc, level } = room('cafe', 'dining-room', 10, 8);
        level.zones.push({ id: 'table', shape: { outer: square(4, 4, 6, 6) }, category: 'table' });
        const proposal = furnishZone(doc, level.id, 'z')!;
        for (const object of proposal.objects)
            expect(locateInShape(object.position, level.zones[1]!.shape)).toBe('outside');
        level.zones[0]!.restricted = true;
        expect(furnishZone(doc, level.id, 'z')).toBeUndefined();
    });

    it('seats a small café table for two and a larger one for four', () => {
        const chairs = (w: number, d: number) => {
            const { doc, level } = room('cafe', 'table', w, d);
            // A table Zone stands free in the room, as in the café demo.
            level.walls = [];
            level.openings = [];
            return furnishZone(doc, level.id, 'z')!.objects.filter((o) => o.type === 'chair-cafe')
                .length;
        };
        expect(chairs(1.5, 1.5)).toBe(2);
        expect(chairs(2, 2)).toBe(4);
    });

    it('replaces only the Zone’s own Objects, with Commands that delete and add', () => {
        const { doc, level } = room('mall', 'unit', 8, 6);
        level.zones.push({ id: 'inner', shape: { outer: square(6, 4, 8, 6) }, category: 'kids' });
        level.objects = [
            { id: 'own', type: 'plant-pot', position: [2, 5], rotation: 0 },
            { id: 'inner-plant', type: 'plant-pot', position: [7, 5], rotation: 0 },
        ];
        expect(zoneObjects(level, 'z').map((o) => o.id)).toEqual(['own']);
        const proposal = furnishZone(doc, level.id, 'z')!;
        const commands = furnishCommands(level.id, proposal);
        expect(commands[0]).toEqual({ type: 'object.delete', levelId: level.id, objectId: 'own' });
        expect(commands.filter((c) => c.type === 'object.add')).toHaveLength(
            proposal.objects.length,
        );
        // Applied, as Apply does, in one batch: the Zone's own plant goes, the inner Zone's stays.
        const editor = createEditor(doc);
        expect(editor.exec({ type: 'batch', commands }).ok).toBe(true);
        const after = editor.getDocument().levels[0]!.objects!.map((o) => o.id);
        expect(after).toContain('inner-plant');
        expect(after).not.toContain('own');
    });
});

describe('what a rule proposes (code review)', () => {
    const count = (objects: { type: string }[], type: string) =>
        objects.filter((o) => o.type === type).length;

    it('keeps clear of Objects that stay, a neighbour’s sticking in included', () => {
        const { doc, level } = room('office', 'meeting-room', 5, 4);
        // Another Zone's cabinet whose centre is outside this one but whose back reaches in.
        level.objects = [{ id: 'theirs', type: 'cabinet-0.8m', position: [3.5, 3], rotation: 0 }];
        level.zones.push({ id: 'next', shape: { outer: square(3.45, 2, 4, 4) } });
        const proposal = furnishZone(doc, level.id, 'z')!;
        expect(proposal.replaces).toEqual([]);
        const theirs = objectRing(level.objects[0]!, objectType('cabinet-0.8m')!.footprint);
        for (const object of proposal.objects)
            expect(
                ringsOverlap(objectRing(object, objectType(object.type)!.footprint), theirs),
            ).toBe(false);
    });

    it('gives a reception one sofa and a private office one plant', () => {
        for (let variant = 0; variant < 6; variant++) {
            const reception = room('office', 'reception', 10, 6);
            const sofas = count(
                furnishZone(reception.doc, reception.level.id, 'z', { variant })!.objects,
                'sofa-2m',
            );
            expect(sofas).toBe(1);
            const office = room('office', 'room', 4, 4);
            const plants = count(
                furnishZone(office.doc, office.level.id, 'z', { variant })!.objects,
                'plant-pot',
            );
            expect(plants).toBeLessThanOrEqual(1);
        }
    });

    it('seats a small open space in pairs and single desks when asked, groups otherwise', () => {
        // The owner's office (2026-12-14): rooms of 26 and 36 m² got two desks each. The person
        // chooses: the groups stay the default, and `pairs` seats more.
        for (const [w, d] of [
            [6.5, 4],
            [6, 6],
        ] as const)
            for (let variant = 0; variant < 4; variant++) {
                const { doc, level } = room('office', 'open-space', w, d);
                const groups = furnishZone(doc, level.id, 'z', { variant })!.objects;
                const proposal = furnishZone(doc, level.id, 'z', { variant, desks: 'pairs' })!;
                level.objects = proposal.objects;
                expect(count(proposal.objects, 'desk-1.6m'), `${w}×${d} v${variant}`).toBe(4);
                expect(count(proposal.objects, 'chair-office')).toBe(4);
                expect(count(groups, 'desk-1.6m')).toBeLessThanOrEqual(4);
                expect(objectProblems(doc)).toEqual([]);
            }
    });

    it('keeps the groups of four in a large open space, and fills round them', () => {
        const { doc, level } = room('office', 'open-space', 30, 20);
        // Variant 1 is the groups of four: 6 × 4 of them leave a strip for pairs.
        const proposal = applied(doc, level, 'z', 1);
        expect(count(proposal.objects, 'desk-1.6m')).toBeGreaterThan(4 * 20);
        expect(objectProblems(doc)).toEqual([]);
        // A walkway stays round every desk the fill added: no two desks of different groups
        // closer than 1.2 m. Desks of one group touch, so only desks 1.6 m apart or more along
        // their row, or facing the other way, are of another group; checked as: any desk's
        // footprint grown by 0.6 m overlaps only desks of its own group, those it touches.
        const desks = proposal.objects.filter((o) => o.type === 'desk-1.6m');
        const size = objectType('desk-1.6m')!.footprint;
        for (const desk of desks) {
            const grown = objectRing(desk, size, -0.6);
            const near = desks.filter(
                (other) => other !== desk && ringsOverlap(grown, objectRing(other, size)),
            );
            for (const other of near) {
                const touching = ringsOverlap(
                    objectRing(desk, size, -0.01),
                    objectRing(other, size),
                );
                expect(touching).toBe(true);
            }
        }
    });

    it('puts a kitchen’s counters along its longest Wall with no door, and a table from 10 m²', () => {
        // 6 × 4 m, the door in the south Wall: the counters go along the north one.
        const big = room('office', 'kitchen', 6, 4);
        const proposal = applied(big.doc, big.level, 'z');
        const counters = proposal.objects.filter((o) => o.type === 'counter-1.6m');
        expect(counters).toHaveLength(3);
        for (const counter of counters) {
            expect(counter.position[1]).toBeGreaterThan(4);
            expect(counter.rotation).toBe(0);
        }
        expect(count(proposal.objects, 'table-cafe-0.7m')).toBe(1);
        expect(count(proposal.objects, 'chair-cafe')).toBe(4);
        expect(objectProblems(big.doc)).toEqual([]);
        // 4 × 3.5 m: a table for two still fits beside the door.
        const small = room('flat', 'kitchen', 4, 3.5);
        const two = applied(small.doc, small.level, 'z').objects;
        expect(count(two, 'chair-cafe')).toBe(2);
        expect(objectProblems(small.doc)).toEqual([]);
        // Under 10 m²: counters only.
        const tiny = room('cafe', 'kitchen', 3, 2.5);
        expect(furnishZone(tiny.doc, tiny.level.id, 'z')!.objects.map((o) => o.type)).toEqual([
            'counter-1.6m',
        ]);
    });

    it('lines checkout counters up in one row', () => {
        const { doc, level } = room('mall', 'checkout', 12, 6);
        const counters = furnishZone(doc, level.id, 'z')!.objects;
        expect(counters.length).toBeGreaterThan(1);
        expect(new Set(counters.map((o) => o.position[1].toFixed(3))).size).toBe(1);
    });

    it('seats a café table with an even number of chairs', () => {
        for (const [w, d] of [
            [1.2, 1.2],
            [1.8, 1.8],
            [1.8, 1.2],
        ] as const) {
            const { doc, level } = room('cafe', 'table', w, d);
            level.walls = [];
            level.openings = [];
            const chairs = count(furnishZone(doc, level.id, 'z')!.objects, 'chair-cafe');
            expect(chairs % 2).toBe(0);
        }
    });

    it('seats a long, narrow table Zone along a counter with bar stools in a row', () => {
        const { doc, level } = room('cafe', 'table', 4.4, 1);
        level.openings = [];
        const objects = furnishZone(doc, level.id, 'z')!.objects;
        expect(objects.map((o) => o.type)).toEqual(Array(5).fill('stool-bar'));
        expect(new Set(objects.map((o) => o.rotation)).size).toBe(1);
    });

    it('keeps every footprint out of a Restricted Zone, not only its centre', () => {
        const { doc, level } = room('office', 'open-space', 12, 9);
        const restricted = square(6, 4, 8, 6);
        level.zones.push({ id: 'r', shape: { outer: restricted }, restricted: true });
        for (const object of furnishZone(doc, level.id, 'z')!.objects)
            expect(
                ringsOverlap(objectRing(object, objectType(object.type)!.footprint), restricted),
            ).toBe(false);
    });

    it('puts plants beside every door of a corridor', () => {
        const { doc, level } = room('office', 'corridor', 8, 2);
        const plants = furnishZone(doc, level.id, 'z')!.objects.filter(
            (o) => o.type === 'plant-pot',
        );
        // The door is a plain door, not an entrance: a plant on each side of it.
        expect(
            plants.filter((p) => Math.abs(p.position[0] - 5) < 1.2 && p.position[1] < 1.8),
        ).toHaveLength(2);
    });
});

describe('longestSide', () => {
    it('turns a round Zone square to the page', () => {
        const octagon: Vec2[] = Array.from({ length: 8 }, (_, i) => {
            const a = (Math.PI / 8) * (2 * i + 1);
            return [Math.cos(a), Math.sin(a)];
        });
        const angle = longestSide({ id: 'o', shape: { outer: octagon } });
        expect(Math.abs(Math.sin(2 * angle))).toBeLessThan(1e-6);
    });
});

describe('furnishPlan', () => {
    it.each(['office', 'cafe', 'expo', 'volt', 'mall'])(
        'furnishes %s Zone by Zone with no Problem, the same ids each time',
        (name) => {
            const doc: AreaformDocument = JSON.parse(
                readFileSync(new URL(`../../../samples/${name}.json`, import.meta.url), 'utf8'),
            );
            // Without the Objects a sample may hold already: furnished from bare.
            for (const level of doc.levels) delete level.objects;
            const furnished = furnishPlan(doc);
            const objects = furnished.levels.flatMap((l) => l.objects ?? []);
            expect(objects.length).toBeGreaterThan(0);
            expect(objectProblems(furnished)).toEqual([]);
            expect(new Set(objects.map((o) => o.id)).size).toBe(objects.length);
            const again = furnishPlan(doc).levels.flatMap((l) => l.objects ?? []);
            expect(again).toEqual(objects);
            // Furnishing a furnished plan adds nothing.
            expect(furnishPlan(furnished)).toEqual(furnished);
        },
        // The mall furnishes about 1,000 Objects three times: some 4 s alone, more under coverage.
        30_000,
    );

    it('leaves out the Zones `skip` names', () => {
        const { doc } = room('office', 'meeting-room', 5, 4);
        expect(furnishPlan(doc, { skip: (z) => z.id === 'z' }).levels[0]!.objects).toBeUndefined();
    });
});

describe('the demo plans as written', () => {
    it.each(['office', 'cafe', 'expo', 'volt', 'mall'])(
        '%s shows no Problem with its Objects',
        (name) => {
            const doc: AreaformDocument = JSON.parse(
                readFileSync(new URL(`../../../samples/${name}.json`, import.meta.url), 'utf8'),
            );
            expect(objectProblems(doc)).toEqual([]);
        },
    );
});

describe('widestGap', () => {
    it('gives the widest stretch nothing covers, at the ends too', () => {
        expect(widestGap(3, [])).toBe(3);
        expect(widestGap(3, [[0.1, 1.7]])).toBeCloseTo(1.3);
        expect(
            widestGap(3, [
                [2.5, 2.9],
                [0.1, 1.7],
            ]),
        ).toBeCloseTo(0.8);
        expect(
            widestGap(3, [
                [0, 2],
                [1, 3],
            ]),
        ).toBe(0);
    });
});

/** Each shelf, cabinet or counter whose 0.6 m in front holds another Object, by Type. */
function blockedFronts(objects: { type: string; position: Vec2; rotation: number }[]): string[] {
    const units = /^(shelf|cabinet|counter)/;
    const rings = objects.map((o) =>
        objectRing({ ...o, id: '' }, objectType(o.type)!.footprint, 0.01),
    );
    return objects.flatMap((o, i) => {
        if (!units.test(o.type)) return [];
        const [w, d] = objectType(o.type)!.footprint;
        const a = (o.rotation * Math.PI) / 180;
        // Rotation 0 faces south (-Y), counter-clockwise.
        const front: Vec2 = [Math.sin(a), -Math.cos(a)];
        const centre: Vec2 = [
            o.position[0] + front[0] * (d / 2 + 0.3),
            o.position[1] + front[1] * (d / 2 + 0.3),
        ];
        const strip = rectangle(centre, [-front[1], front[0]], w - 0.06, 0.58);
        return rings.some((r, j) => j !== i && ringsOverlap(strip, r)) ? [o.type] : [];
    });
}

describe('a unit stays usable', () => {
    it('never faces into another Object within 0.6 m, on stands and in a shop', () => {
        const doc = createSpace({ name: 'E', kind: 'exhibition', size: [30, 20] });
        const level = doc.levels[0]!;
        const row = (ids: string[], y: number): Zone[] =>
            ids.map((id, i) => ({
                id,
                category: 'booth',
                stand: { style: 'shell' },
                shape: { outer: square(4 + 3 * i, y, 7 + 3 * i, y + 3) },
            }));
        level.zones = [...row(['A', 'B', 'C', 'D'], 6), ...row(['E', 'F', 'G', 'H'], 9)];
        const mall = createSpace({ name: 'M', kind: 'mall', size: [20, 20] });
        mall.levels[0]!.zones = [
            { id: 'S', category: 'unit', shape: { outer: square(2, 2, 8, 7) } },
        ];
        for (let variant = 0; variant < 12; variant++) {
            for (const id of ['A', 'B'])
                expect(
                    blockedFronts(furnishZone(doc, level.id, id, { variant })!.objects),
                    `${id} ${variant}`,
                ).toEqual([]);
            expect(
                blockedFronts(furnishZone(mall, mall.levels[0]!.id, 'S', { variant })!.objects),
                `shop ${variant}`,
            ).toEqual([]);
        }
    });

    it("puts a plant on a stand's side panel where a unit there would face into the back run", () => {
        const doc = createSpace({ name: 'E', kind: 'exhibition', size: [30, 20] });
        const level = doc.levels[0]!;
        level.zones = ['A', 'B', 'C', 'E', 'F', 'G'].map((id, i) => ({
            id,
            category: 'booth',
            stand: { style: 'shell' },
            shape: {
                outer: square(4 + 3 * (i % 3), i < 3 ? 6 : 9, 7 + 3 * (i % 3), i < 3 ? 9 : 12),
            },
        }));
        const objects = furnishZone(doc, level.id, 'B', { variant: 0 })!.objects;
        const plant = objects.find((o) => o.type.startsWith('plant'));
        // Backed to a side panel (x 7 or 10), in the back half.
        expect(plant).toBeDefined();
        expect(
            Math.min(Math.abs(plant!.position[0] - 7), Math.abs(plant!.position[0] - 10)),
        ).toBeLessThan(0.5);
        expect(plant!.position[1]).toBeGreaterThan(7.5);
    });
});

describe('Objects made to length (ADR-0044)', () => {
    const tableIn = (w: number, d: number) => {
        const { doc, level } = room('office', 'meeting-room', w, d);
        const { objects } = applied(doc, level, 'z');
        expect(objectProblems(doc), `${w} × ${d}`).toEqual([]);
        const table = objects.find((o) => o.type === 'table-meeting-2.4m');
        return {
            length: table && footprintOf(table)[0],
            stored: table?.length,
            chairs: objects.filter((o) => o.type === 'chair-office').length,
        };
    };

    it('makes a meeting table to its room, two chairs for every 0.8 m', () => {
        // A walkway of 1.2 m stays at each end of the longer ones, to the Walls' faces.
        expect(tableIn(6, 4)).toEqual({ length: 3.2, stored: 3.2, chairs: 8 });
        expect(tableIn(8, 5)).toEqual({ length: 4.8, stored: 4.8, chairs: 12 });
        expect(tableIn(8.2, 5)).toEqual({ length: 5.6, stored: 5.6, chairs: 14 });
        // Never longer than the Type goes.
        expect(tableIn(14, 6)).toEqual({ length: 5.6, stored: 5.6, chairs: 14 });
    });

    it('keeps the table’s own length in a usual room, and a shorter one where that will not fit', () => {
        expect(tableIn(4.5, 4)).toEqual({ length: 2.4, stored: undefined, chairs: 6 });
        expect(tableIn(2.2, 3.4)).toMatchObject({ length: 1.6, chairs: 4 });
    });

    it('makes a stand’s counter to its front, a way in beside it, on any front and variant', () => {
        const lengths = new Map<number, Set<number>>();
        for (const front of [2, 2.5, 3, 3.4, 4, 5, 6, 8, 12]) {
            const doc = createSpace({ name: 'Expo', kind: 'exhibition', size: [30, 20] });
            const level = doc.levels[0]!;
            const booth = (id: string, x: number, w: number): Zone => ({
                id,
                category: 'booth',
                shape: { outer: square(x, 6, x + w, 9) },
            });
            // Closed on its west, east and south sides; its front the north one, y = 9.
            level.zones = [
                { ...booth('B', 8, front), stand: { style: 'shell', sides: { 0: false } } },
                booth('W', 5, 3),
                booth('E', 8 + front, 3),
            ];
            for (let variant = 0; variant < 12; variant++) {
                const objects = furnishZone(doc, level.id, 'B', { variant })!.objects;
                const counter = objects.find((o) => o.type === 'counter-1.6m');
                expect(counter, `${front} m, variant ${variant}`).toBeDefined();
                const [length] = footprintOf(counter!);
                lengths.set(front, (lengths.get(front) ?? new Set()).add(length));
                const spans = objects
                    .filter((o) => o.position[1] > 7.6)
                    .filter((o) => /^(counter|display|brochure)/.test(o.type))
                    .map((o) => objectRing(o, footprintOf(o)).map((p) => p[0] - 8))
                    .map((xs): Span => [Math.min(...xs), Math.max(...xs)]);
                expect(
                    widestGap(front, spans),
                    `${front} m, variant ${variant}`,
                ).toBeGreaterThanOrEqual(0.799);
            }
        }
        const longest = (front: number) => Math.max(...lengths.get(front)!);
        expect(longest(2)).toBeCloseTo(1.1);
        expect(longest(3)).toBeCloseTo(1.64);
        expect(longest(3.4)).toBeCloseTo(2);
        expect(longest(6)).toBeCloseTo(3.6);
        expect(longest(12)).toBe(4);
    });

    it('keeps the walkway at a table’s ends in a room with slanted sides', () => {
        const rooms: Vec2[][] = [
            [
                [1, 1],
                [9, 1],
                [6, 5],
                [1, 5],
            ],
            [
                [1, 1],
                [7, 1],
                [9, 5],
                [3, 5],
            ],
            [
                [1, 1],
                [12, 1],
                [9, 6],
                [1, 6],
            ],
        ];
        const lengths: number[] = [];
        for (const outer of rooms) {
            const doc = createSpace({ name: 'Test', kind: 'office', size: [14, 8] });
            const level = doc.levels[0]!;
            level.wallNodes = outer.map((position, i) => ({ id: `n${i}`, position }));
            level.walls = outer.map((_, i) => ({
                id: `w${i}`,
                a: `n${i}`,
                b: `n${(i + 1) % outer.length}`,
                thickness: 0.1,
            }));
            level.zones = [{ id: 'z', category: 'meeting-room', shape: { outer } }];
            const { objects } = applied(doc, level, 'z');
            const table = objects.find((o) => o.type === 'table-meeting-2.4m')!;
            const [length] = footprintOf(table);
            lengths.push(length);
            if (length <= 2.4) continue;
            const angle = (table.rotation * Math.PI) / 180;
            for (const end of [1, -1]) {
                const reach = end * (length / 2 + 1.18);
                const at: Vec2 = [
                    table.position[0] + Math.cos(angle) * reach,
                    table.position[1] + Math.sin(angle) * reach,
                ];
                expect(locateInShape(at, { outer }), JSON.stringify(outer)).toBe('inside');
            }
        }
        expect(lengths).toEqual([4, 2.4, 5.6]);
    });

    it('makes a shorter counter where something stands in the way of the long one', () => {
        for (const [front, from, to] of [
            [6, 2.8, 3.2],
            [4, 1.8, 2.1],
            [8, 3.8, 4.2],
        ] as const) {
            const doc = createSpace({ name: 'Expo', kind: 'exhibition', size: [30, 20] });
            const level = doc.levels[0]!;
            level.zones = [
                {
                    id: 'B',
                    category: 'booth',
                    stand: { style: 'shell', sides: { 0: false, 1: false, 3: false } },
                    shape: { outer: square(8, 6, 8 + front, 9) },
                },
                { id: 'cabin', shape: { outer: square(8 + from, 8, 8 + to, 9) } },
            ];
            for (let variant = 0; variant < 6; variant++) {
                const { objects } = furnishZone(doc, level.id, 'B', { variant })!;
                const counter = objects.find((o) => o.type === 'counter-1.6m');
                expect(counter, `${front} m, variant ${variant}`).toBeDefined();
                expect(footprintOf(counter!)[0]).toBeGreaterThan(1.2);
            }
        }
    });

    it('leaves the counter of a booth without a stand its own length', () => {
        const { doc, level } = room('exhibition', 'booth', 6, 4);
        const { objects } = applied(doc, level, 'z');
        expect(objects.find((o) => o.type === 'counter-1.6m')).not.toHaveProperty('length');
    });
});

describe('a booth with a stand (ADR-0043)', () => {
    /**
     * An exhibition hall 30 × 20 m with a row of 3 × 3 m booths along y 6–9, A to D from x 4; an
     * aisle 2 m wide south of it to a row of booths along y 1–4, and 11 m of hall north of it.
     */
    function hall(stand: Zone['stand'] = { style: 'shell' }) {
        const doc = createSpace({ name: 'Expo', kind: 'exhibition', size: [30, 20] });
        const level = doc.levels[0]!;
        const booth = (id: string, x: number, y: number, extra: Partial<Zone> = {}): Zone => ({
            id,
            category: 'booth',
            shape: { outer: square(x, y, x + 3, y + 3) },
            ...extra,
        });
        level.zones = [
            ...['A', 'B', 'C', 'D'].map((id, i) => booth(id, 4 + 3 * i, 6, stand ? { stand } : {})),
            ...['S1', 'S2', 'S3', 'S4'].map((id, i) => booth(id, 4 + 3 * i, 1)),
        ];
        return { doc, level };
    }
    const objectsOf = (doc: AreaformDocument, level: Level, id: string) =>
        furnishZone(doc, level.id, id)!.objects;
    /** How near an Object's footprint comes to a side, metres: `side` gives a point's distance in. */
    const clearanceFrom = (
        objects: { type: string; position: Vec2; rotation: number }[],
        side: (p: Vec2) => number,
    ) =>
        Math.min(
            ...objects.flatMap((o) =>
                objectRing({ ...o, id: '' }, objectType(o.type)!.footprint).map(side),
            ),
        );

    it('puts the counter at the open side and shelves along every closed one, clear of the panels', () => {
        const { doc, level } = hall();
        // B: neighbours east and west; its north side, 11 m of hall, and south, the 2 m aisle, open.
        const objects = objectsOf(doc, level, 'B');
        const counter = objects.find((o) => o.type === 'counter-1.6m')!;
        // To the wider walkway: the north.
        expect(counter.position[1]).toBeGreaterThan(7.5);
        const shelving = objects.filter((o) => /^(shelf|cabinet)/.test(o.type));
        expect(shelving.length).toBeGreaterThan(0);
        // Nothing reaches into the panels along the west (x 7) and east (x 10) sides.
        expect(clearanceFrom(objects, (p) => p[0] - 7)).toBeGreaterThanOrEqual(STAND_INSET - 0.011);
        expect(clearanceFrom(objects, (p) => 10 - p[0])).toBeGreaterThanOrEqual(
            STAND_INSET - 0.011,
        );
    });

    it('turns the counter to the side opened by hand', () => {
        // B with only its south side open: its north closed by hand.
        const { doc, level } = hall({ style: 'shell', sides: { 2: false } });
        const counter = objectsOf(doc, level, 'B').find((o) => o.type === 'counter-1.6m')!;
        expect(counter.position[1]).toBeLessThan(7.5);
    });

    it('furnishes a booth without a stand as before', () => {
        const { doc, level } = hall(undefined);
        const withStand = hall();
        expect(objectsOf(doc, level, 'B')).not.toEqual(
            objectsOf(withStand.doc, withStand.level, 'B'),
        );
        expect(objectsOf(doc, level, 'S2').length).toBeGreaterThan(0);
    });

    it('looks across a drawn aisle, and stops at a Restricted room across it', () => {
        const { doc, level } = hall();
        // A staff room 1 m north of the row, and the 2 m aisle south of it drawn as a Zone: the
        // south walkway, 2 m, is now the wider, though the aisle is a Zone and the room Restricted.
        level.zones.push(
            {
                id: 'staff',
                category: 'room',
                restricted: true,
                shape: { outer: square(4, 10, 16, 12) },
            },
            { id: 'aisle', category: 'aisle', shape: { outer: square(4, 4, 16, 6) } },
        );
        const counter = objectsOf(doc, level, 'B').find((o) => o.type === 'counter-1.6m')!;
        expect(counter.position[1]).toBeLessThan(7.5);
    });

    it('keeps an island’s other open sides open: nothing with its back to an aisle, a lounge set in', () => {
        const doc = createSpace({ name: 'Expo', kind: 'exhibition', size: [30, 20] });
        const level = doc.levels[0]!;
        level.zones = [
            {
                id: 'I',
                category: 'booth',
                stand: { style: 'shell' },
                shape: { outer: square(10, 8, 16, 12) },
            },
        ];
        const objects = objectsOf(doc, level, 'I');
        expect(objects.some((o) => o.type === 'counter-1.6m')).toBe(true);
        expect(objects.filter((o) => /^(shelf|cabinet)/.test(o.type))).toEqual([]);
        // Its lounge, a sofa with a plant each end, stands 1 m in from the open sides.
        expect(objects.map((o) => o.type)).toEqual(
            expect.arrayContaining(['sofa-2m', 'plant-pot']),
        );
        for (const o of objects.filter((o) => /^(plant|sofa)/.test(o.type))) {
            const ring = objectRing({ ...o, id: '' }, objectType(o.type)!.footprint, 0);
            const xs = ring.map((p) => p[0]);
            const ys = ring.map((p) => p[1]);
            expect(Math.min(...xs) - 10, o.type).toBeGreaterThan(0.99);
            expect(16 - Math.max(...xs), o.type).toBeGreaterThan(0.99);
            expect(12 - Math.max(...ys), o.type).toBeGreaterThan(0.99);
        }
    });

    it('never turns the counter to a door in a closed side', () => {
        // B's north side closed by hand, with a door in a Wall drawn along it.
        const { doc, level } = hall({ style: 'shell', sides: { 2: false } });
        level.wallNodes = [
            { id: 'p', position: [4, 9] },
            { id: 'q', position: [16, 9] },
        ];
        level.walls = [{ id: 'w', a: 'p', b: 'q', thickness: 0.1 }];
        level.openings = [
            { id: 'd', kind: 'door', host: 'wall', wallId: 'w', offset: 4.5, width: 0.9 },
        ];
        const counter = objectsOf(doc, level, 'B').find((o) => o.type === 'counter-1.6m')!;
        expect(counter.position[1]).toBeLessThan(7.5);
    });

    it('keeps a way in at the front beside the counter and its extras, whatever the variant', () => {
        const { doc, level } = hall();
        for (let variant = 0; variant < 12; variant++) {
            // B's front is its north side, y = 9, from x 7 to 10.
            const nearFront = furnishZone(doc, level.id, 'B', { variant })!.objects.filter(
                (o) => o.position[1] > 7.6,
            );
            // Each one's stretch along the front, x from 7.
            const spans = nearFront
                .map((o) => objectRing({ ...o, id: '' }, footprintOf(o), 0))
                .map((ring): Span => [
                    Math.min(...ring.map((p) => p[0])) - 7,
                    Math.max(...ring.map((p) => p[0])) - 7,
                ]);
            expect(widestGap(3, spans), `variant ${variant}`).toBeGreaterThanOrEqual(0.79);
        }
    });

    it('stands a display column and a brochure rack at a wide stand’s front', () => {
        const { doc, level } = hall();
        level.zones.push({
            id: 'W',
            category: 'booth',
            stand: { style: 'shell' },
            shape: { outer: square(20, 6, 26, 9) },
        });
        const types = furnishZone(doc, level.id, 'W')!.objects.map((o) => o.type);
        expect(types).toEqual(
            expect.arrayContaining(['counter-1.6m', 'display-column', 'brochure-rack']),
        );
    });

    it('proposes nothing that is a Problem', () => {
        const { doc, level } = hall();
        for (const id of ['A', 'B', 'C', 'D']) applied(doc, level, id);
        expect(objectProblems(doc)).toEqual([]);
    });
});
