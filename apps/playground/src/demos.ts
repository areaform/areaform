// The demo plans of the Demos menu: every plan in samples/, the same files the release seeds as the
// demo Spaces (ADR-0023), and the Stress test. The Office and the Expo come with the playground, as
// it opens with one and the tests with the other; the rest are fetched when picked, so the first
// load stays small.
import { fromJSON, type AreaformDocument } from '@areaform/core';
import { stressSpace } from '@areaform/core/testing';
import expo from '../../../samples/expo.json?raw';
import office from '../../../samples/office.json?raw';
import { describeLoadErrors } from './storage.ts';

// In the order of the menu: the Office first, as the plan the playground opens with. Each key is
// its file's name in samples/, and `id` the Document id in it, by which Export names the file.
export const DEMOS = {
    office: {
        name: 'Office',
        hint: 'Three Levels and a camera tour',
        id: '1617a243-95b6-4747-a55b-4bd015707913',
    },
    expo: {
        name: 'Expo',
        hint: 'A hall with 40 booths',
        id: '8e0f4f7a-0037-4da8-aab2-8f17e9d63e51',
    },
    cafe: {
        name: 'Café',
        hint: 'Juniper Café, its tables to book',
        id: 'efbf0b17-8c01-4740-9c3a-5e3713d68be2',
    },
    mall: {
        name: 'Shopping centre',
        hint: 'Linden Square, three Levels and 22 units',
        id: '2e2e43cd-ff9f-414b-9723-02be3cb10530',
    },
    volt: { name: 'Shop', hint: 'Volt, inside the centre’s unit G06', id: 'volt' },
    storage: {
        name: 'Self-storage',
        hint: 'Boxwell, 76 units on two Levels',
        id: 'd13127b4-efbc-49fb-bc4f-6de68c9637fb',
    },
    'storage-unit': { name: 'Storage unit', hint: 'Inside Boxwell’s unit G17', id: 'storage-unit' },
    'storage-shelf': {
        name: 'Storage shelf',
        hint: 'Shelf A in G17, with its boxes',
        id: 'storage-shelf',
    },
    stress: { name: 'Stress', hint: '5,000 booths, 10,000 Walls', id: undefined },
} as const;

export type Demo = keyof typeof DEMOS;

/** A demo plan from its file's text, or an error that says why it does not open. */
function parseDemo(name: Demo, text: string): AreaformDocument {
    const loaded = fromJSON(text);
    if (!loaded.ok) {
        throw new Error(
            `The ${DEMOS[name].name} demo could not be opened: ${describeLoadErrors(loaded.errors)}`,
        );
    }
    return loaded.doc;
}

/** The demos that come with the playground, at hand with no wait. */
const BUNDLED = {
    office: () => parseDemo('office', office),
    expo: () => parseDemo('expo', expo),
    stress: () => stressSpace({ booths: 5000, walls: 10000 }),
} satisfies Partial<Record<Demo, () => AreaformDocument>>;

export type BundledDemo = keyof typeof BUNDLED;

/** The rest: each file fetched the first time its demo is picked. */
const FETCHED: Record<Exclude<Demo, BundledDemo>, () => Promise<{ default: string }>> = {
    cafe: () => import('../../../samples/cafe.json?raw'),
    mall: () => import('../../../samples/mall.json?raw'),
    volt: () => import('../../../samples/volt.json?raw'),
    storage: () => import('../../../samples/storage.json?raw'),
    'storage-unit': () => import('../../../samples/storage-unit.json?raw'),
    'storage-shelf': () => import('../../../samples/storage-shelf.json?raw'),
};

/**
 * The file in samples/ a plan is, by its Document id, so that Export downloads `mall.json` for the
 * shopping centre, ready to replace the file as it is (samples/README.md).
 */
export const sampleFileOf = (documentId: string): string | undefined =>
    (Object.keys(DEMOS) as Demo[]).find((name) => DEMOS[name].id === documentId);

export const isDemo = (name: string | null): name is Demo => name !== null && name in DEMOS;
export const isBundled = (name: Demo): name is BundledDemo => name in BUNDLED;

export const bundledDemo = (name: BundledDemo): AreaformDocument => BUNDLED[name]();

export async function loadDemo(name: Demo): Promise<AreaformDocument> {
    if (isBundled(name)) return bundledDemo(name);
    return parseDemo(name, (await FETCHED[name]()).default);
}
