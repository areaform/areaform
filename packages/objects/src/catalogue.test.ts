import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import {
    footprintOf,
    groupsFor,
    lengthProblem,
    modelUrl,
    OBJECT_GROUPS,
    OBJECT_TYPES,
    objectType,
    typesFor,
    withinLength,
} from './catalogue.ts';
import { MODEL_URLS } from './modelUrls.ts';
import { checkModel, glbHasRepeat, glbParts, modelSize } from './glb.ts';
import { SIZES } from './sizes.ts';

const models = new URL('../models/', import.meta.url);
const files = readdirSync(models).filter((file) => file.endsWith('.glb'));
const read = (id: string) => new Uint8Array(readFileSync(new URL(`${id}.glb`, models)));

describe('the catalogue', () => {
    it('has a Type for every model and a model for every Type', () => {
        expect(OBJECT_TYPES.map((t) => `${t.id}.glb`).sort()).toEqual([...files].sort());
    });

    it('gives each Type a name in every language and at least one Space Kind', () => {
        for (const type of OBJECT_TYPES) {
            for (const name of Object.values(type.name)) expect(name.length).toBeGreaterThan(0);
            expect(Object.keys(type.name).sort()).toEqual(['en', 'pl', 'ru', 'uk']);
            expect(type.kinds.length).toBeGreaterThan(0);
            expect(type.id).toMatch(/^[a-z][a-z0-9.-]*$/);
        }
    });

    it('reads footprints and heights from the models, not by hand', () => {
        for (const type of OBJECT_TYPES) {
            const size = modelSize(glbParts(read(type.id)), type.plant);
            expect({ id: type.id, ...size }).toEqual({ id: type.id, ...SIZES[type.id] });
        }
    });

    it('keeps the shelves one family: the same depth and height', () => {
        for (const family of ['shelf', 'shelf-tall']) {
            const shelves = ['0.6', '0.9', '1.2'].map((w) => objectType(`${family}-${w}m`)!);
            expect(shelves.map((s) => s.footprint[0])).toEqual([0.6, 0.9, 1.2]);
            expect(new Set(shelves.map((s) => `${s.footprint[1]}×${s.height}`)).size).toBe(1);
        }
        // A shelf's twin differs in its goods alone: the same place on the floor.
        for (const type of ['shelf-tall', 'shelf-island'])
            expect(objectType(`${type}-alt-1.2m`)!.footprint).toEqual(
                objectType(`${type}-1.2m`)!.footprint,
            );
        // An end cap closes a row of island shelves: as wide as they are deep, and as high.
        const [island, end] = [objectType('shelf-island-1.2m')!, objectType('shelf-end-0.9m')!];
        expect([end.footprint[0], end.height]).toEqual([island.footprint[1], island.height]);
    });

    it('lists the Types for a Space Kind first', () => {
        const { suited, others } = typesFor('office');
        expect(suited.map((t) => t.id)).toContain('desk-1.6m');
        expect(others.map((t) => t.id)).toContain('rack-clothes-1.2m');
        expect(suited.length + others.length).toBe(OBJECT_TYPES.length);
        expect(objectType('sofa-3m')).toBeUndefined();
    });

    it('finds a model next to the package, or under a host’s own address', () => {
        expect(modelUrl('desk-1.6m')).toMatch(/\/models\/desk-1\.6m\.glb$/);
        expect(modelUrl('desk-1.6m', 'https://cdn.example/m/')).toBe(
            'https://cdn.example/m/desk-1.6m.glb',
        );
        expect(modelUrl('desk-1.6m', 'https://cdn.example/m')).toBe(
            'https://cdn.example/m/desk-1.6m.glb',
        );
    });

    it('has one fixed address for every model file and every Type', () => {
        const ids = files.map((file) => file.slice(0, -'.glb'.length)).sort();
        expect(Object.keys(MODEL_URLS).sort()).toEqual(ids);
        expect(OBJECT_TYPES.map((t) => t.id).sort()).toEqual(ids);
        for (const id of ids)
            expect(MODEL_URLS[id]!().href).toBe(new URL(`${id}.glb`, models).href);
    });

    it("takes a path as base, on the page's site", () => {
        vi.stubGlobal('document', { baseURI: 'https://shop.example/app/' });
        try {
            expect(modelUrl('sofa-2m', '/areaform-models/')).toBe(
                'https://shop.example/areaform-models/sofa-2m.glb',
            );
            expect(modelUrl('sofa-2m', 'areaform-models')).toBe(
                'https://shop.example/app/areaform-models/sofa-2m.glb',
            );
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it('puts an unknown Type beside the others, to fail like a missing file', () => {
        expect(modelUrl('no-such')).toBe(new URL('no-such.glb', models).href);
        expect(modelUrl('toString')).toBe(new URL('toString.glb', models).href);
    });
});

describe('the model standard', () => {
    it.each(OBJECT_TYPES.map((t) => [t.id, t.plant ?? false] as const))(
        '%s meets it',
        (id, plant) => {
            expect(checkModel(read(id), plant)).toEqual([]);
        },
    );

    it('names what breaks it', () => {
        expect(checkModel(new Uint8Array([1, 2, 3]))).toEqual(['Not a glTF binary (.glb) file']);
        // A desk passed off as a plant: still fine but for the plant rules.
        expect(checkModel(read('chair-office'), true)).toEqual(['A plant has no accent.']);
    });
});

describe('catalogue groups', () => {
    it('puts every Type in a group, with a description in every language', () => {
        for (const type of OBJECT_TYPES) {
            expect(OBJECT_GROUPS).toContain(type.group);
            for (const language of ['en', 'pl', 'uk', 'ru'] as const)
                expect(type.description[language].length, `${type.id} ${language}`).toBeGreaterThan(
                    10,
                );
        }
    });

    it('lists the groups suiting a Space Kind first, every Type once', () => {
        const groups = groupsFor('store');
        // The pot plant suits a shop too; sofas and desks do not.
        expect(groups.map((g) => g.group)).toEqual([
            'storage',
            'shop',
            'plants',
            'seasonal',
            'tables',
            'seating',
        ]);
        expect(groups.map((g) => g.suited)).toEqual([true, true, true, true, false, false]);
        expect(groups.flatMap((g) => g.types)).toHaveLength(OBJECT_TYPES.length);
    });
});

describe('Types made to length (ADR-0044)', () => {
    const stretching = OBJECT_TYPES.filter((type) => type.stretch);

    it('are the counters, the meeting table and the desk, each its own length within its range', () => {
        expect(stretching.map((type) => type.id).sort()).toEqual([
            'counter-1.6m',
            'counter-bar-1.6m',
            'desk-1.6m',
            'table-meeting-2.4m',
        ]);
        for (const { id, footprint, stretch } of stretching) {
            const { min, max, ends } = stretch!;
            expect(footprint[0], id).toBeGreaterThanOrEqual(min);
            expect(footprint[0], id).toBeLessThanOrEqual(max);
            // The ends keep their shape, so there is a middle to stretch even at the shortest.
            expect(ends[0] + ends[1], id).toBeLessThan(min);
        }
    });

    it('have a repeated part in the model exactly when the catalogue repeats one', () => {
        for (const type of OBJECT_TYPES) {
            const bytes = readFileSync(new URL(`../models/${type.id}.glb`, import.meta.url));
            expect(glbHasRepeat(bytes), type.id).toBe(type.stretch?.repeat !== undefined);
        }
    });

    it('give an Object its own length for its width, and a Type its own', () => {
        // Its top overhangs a little: 1.64 m in all, the length an Object's own replaces.
        expect(footprintOf('counter-1.6m')).toEqual([1.64, 0.62]);
        expect(footprintOf({ type: 'counter-1.6m' })).toEqual([1.64, 0.62]);
        expect(footprintOf({ type: 'counter-1.6m', length: 3 })).toEqual([3, 0.62]);
        // Kept within its range; a length a Type does not take, from an import, changes nothing.
        expect(footprintOf({ type: 'counter-1.6m', length: 9 })).toEqual([4, 0.62]);
        expect(footprintOf({ type: 'sofa-2m', length: 5 })).toEqual(footprintOf('sofa-2m'));
    });

    it('say why a length will not do, naming the range or the Types that stretch', () => {
        expect(lengthProblem('counter-1.6m', 2.4)).toBeUndefined();
        expect(lengthProblem('counter-1.6m', 5)).toBe(
            'counter-1.6m is 0.8–4 m long; 5 m is out of range',
        );
        expect(lengthProblem('sofa-2m', 3)).toContain('table-meeting-2.4m');
        expect(withinLength('counter-1.6m', 9)).toBe(4);
        expect(withinLength('sofa-2m', 3)).toBeUndefined();
    });
});
