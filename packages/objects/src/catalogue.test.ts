import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import {
    groupsFor,
    modelUrl,
    OBJECT_GROUPS,
    OBJECT_TYPES,
    objectType,
    typesFor,
} from './catalogue.ts';
import { MODEL_URLS } from './modelUrls.ts';
import { checkModel, glbParts, modelSize } from './glb.ts';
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
        const shelves = ['shelf-0.6m', 'shelf-0.9m', 'shelf-1.2m'].map((id) => objectType(id)!);
        expect(shelves.map((s) => s.footprint[0])).toEqual([0.6, 0.9, 1.2]);
        expect(new Set(shelves.map((s) => `${s.footprint[1]}×${s.height}`)).size).toBe(1);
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
