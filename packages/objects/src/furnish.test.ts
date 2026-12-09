import { readFileSync } from 'node:fs';
import {
    createEditor,
    createSpace,
    diagnose,
    locateInShape,
    objectRing,
    ringsOverlap,
    type AreaformDocument,
    type Level,
    type Vec2,
    type Zone,
} from '@areaform/core';
import { describe, expect, it } from 'vitest';
import { objectType } from './catalogue.ts';
import {
    furnishCommands,
    furnishPlan,
    furnishRule,
    furnishZone,
    longestSide,
    sideDirection,
    zoneObjects,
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
