import { createSpace, placeDocument, type AreaformDocument } from '@areaform/core';
import { describe, expect, it } from 'vitest';
import {
    onShopFloor,
    routePlan,
    sceneLevel,
    shownOn,
    shownPoints,
    throughOf,
    throughPlace,
} from './through.ts';

/** A centre with one unit, 6 × 10 m, at [10, 10]. */
function centre(): AreaformDocument {
    const doc = createSpace({ name: 'Linden Square', kind: 'mall', size: [30, 20] });
    doc.levels[0]!.id = 'ground';
    doc.levels[0]!.zones = [
        {
            id: 'unit',
            walkAround: true,
            shape: {
                outer: [
                    [10, 10],
                    [16, 10],
                    [16, 20],
                    [10, 20],
                ],
            },
        },
    ];
    return doc;
}

function shop(): AreaformDocument {
    const doc = createSpace({ name: 'Volt', kind: 'store', size: [6, 10] });
    doc.levels[0]!.id = 'shop-floor';
    return placeDocument(doc, { x: 10, y: 10, rotation: 0 });
}

const UNIT = { zoneId: 'unit', levelId: 'ground', fitted: true };
const HERE = { levelId: 'ground', point: [2, 2] as [number, number] };

describe('a Through route into a shop laid into its unit', () => {
    it('is made only for a fitted shop in a unit the centre has', () => {
        const home = centre();
        const through = throughOf(home, UNIT, shop(), 'shop-floor', HERE, undefined);
        expect(through).toMatchObject({ name: 'Volt', shopLevelId: 'shop-floor', from: HERE });
        expect(through!.doc.levels[0]!.zones.map((z) => z.id)).toContain('unit');
        expect(
            throughOf(home, { ...UNIT, fitted: false }, shop(), 'shop-floor', HERE, undefined),
        ).toBeNull();
        expect(
            throughOf(home, { ...UNIT, zoneId: 'gone' }, shop(), 'shop-floor', HERE, undefined),
        ).toBeNull();
    });

    it('routes to a place on the shop’s floor as a place on the unit’s Level', () => {
        const through = throughOf(centre(), UNIT, shop(), 'shop-floor', HERE, undefined)!;
        expect(onShopFloor(through, 'shop-floor')).toBe(true);
        expect(onShopFloor(through, 'shop-upstairs')).toBe(false);
        expect(
            throughPlace(through, { levelId: 'shop-floor', point: [12, 14], title: 'Watches' }),
        ).toEqual({
            levelId: 'ground',
            point: [12, 14],
            title: 'Watches',
            through: 'unit',
        });
    });

    it('makes the merged plan again once the host’s plan changes', () => {
        const home = centre();
        const through = throughOf(home, UNIT, shop(), 'shop-floor', HERE, undefined)!;
        const first = routePlan(through, home);
        expect(routePlan(through, home)).toBe(first);
        const renamed = { ...home, name: 'Linden Square, new wing' };
        expect(routePlan(through, renamed)!.name).toBe('Linden Square, new wing');
        // Its unit gone from the host's plan: no route goes in any more.
        const gone = { ...home, levels: [{ ...home.levels[0]!, zones: [] }] };
        expect(routePlan(through, gone)).toBeNull();
    });

    it('inside the shop, draws the route on the unit’s Level from where it comes in', () => {
        const through = throughOf(centre(), UNIT, shop(), 'shop-floor', HERE, undefined)!;
        expect(shownOn(through, 'ground', 'shop-floor')).toBe(true);
        expect(shownOn(through, 'first', 'shop-floor')).toBe(false);
        expect(shownOn(null, 'ground', 'shop-floor')).toBe(false);
        const leg = {
            levelId: 'ground',
            points: [
                [2, 2],
                [13, 8],
                [13, 12],
                [12, 15],
            ] as [number, number][],
        };
        // From the last point outside, so the line visibly comes in through the front.
        expect(shownPoints(through, leg)).toEqual([
            [13, 8],
            [13, 12],
            [12, 15],
        ]);
        expect(shownPoints(null, leg)).toBe(leg.points);
        expect(sceneLevel(through, 'ground')).toBe('shop-floor');
        expect(sceneLevel(null, 'ground')).toBe('ground');
    });
});

describe('a Through route two levels down (ADR-0034)', () => {
    /** Volt with its stockroom, 2 × 3 m, and the stockroom's own plan laid into it. */
    function stockroom() {
        const volt = shop();
        volt.levels[0]!.zones = [
            {
                id: 'stockroom',
                shape: {
                    outer: [
                        [11, 11],
                        [13, 11],
                        [13, 14],
                        [11, 14],
                    ],
                },
            },
        ];
        const room = createSpace({ name: 'Stockroom', kind: 'store', size: [2, 3] });
        room.levels[0]!.zones = [
            {
                id: 'shelf-a',
                shape: {
                    outer: [
                        [0, 0],
                        [2, 0],
                        [2, 0.5],
                        [0, 0.5],
                    ],
                },
            },
        ];
        return { volt, room: placeDocument(room, { x: 11, y: 11, rotation: 0 }) };
    }
    const DEEP = { zoneId: 'unit/stockroom', levelId: 'ground', fitted: true };

    it('merges each level’s ground floor in turn, under the Zones above it', () => {
        const { volt, room } = stockroom();
        const through = throughOf(centre(), { ...DEEP, via: [volt] }, room, 'r', HERE, undefined)!;
        expect(through.name).toBe('Stockroom');
        const ids = through.doc.levels[0]!.zones.map((z) => z.id);
        expect(ids).toEqual(
            expect.arrayContaining(['unit', 'unit/stockroom', 'unit/stockroom/shelf-a']),
        );
        // The way into the stockroom is through Volt: neither is walked around.
        const zone = (id: string) => through.doc.levels[0]!.zones.find((z) => z.id === id)!;
        expect([zone('unit').walkAround, zone('unit/stockroom').walkAround]).toEqual([
            false,
            false,
        ]);
    });

    it('names each plan it goes into, for an "Enter …" step each', () => {
        const { volt, room } = stockroom();
        const through = throughOf(centre(), { ...DEEP, via: [volt] }, room, 'r', HERE, undefined)!;
        expect(through.names).toEqual(['Volt', 'Stockroom']);
        expect(through.endsAt).toBeUndefined();
    });

    it('ends at the Zone of the first level with no Fit, or without Directions', () => {
        const { volt, room } = stockroom();
        const unfitted = { ...DEEP, fitted: false, via: [volt], fits: [true, false] };
        const short = throughOf(centre(), unfitted, room, 'r', HERE, undefined)!;
        // Into Volt, then to its stockroom's middle, not into the stockroom's own plan.
        expect(short.names).toEqual(['Volt']);
        expect(short.endsAt).toEqual([12, 12.5]);
        expect(
            throughPlace(short, { levelId: 'r', point: [0, 0], title: 'Shelf A' }),
        ).toMatchObject({ levelId: 'ground', point: [12, 12.5], through: 'unit' });
        // Drawn back in the centre, not on the stockroom's plan, which lies elsewhere.
        expect(shownOn(short, 'ground', 'r')).toBe(false);

        const withoutDirections = (doc: AreaformDocument) => doc.name !== 'Stockroom';
        const deep = { ...DEEP, via: [volt] };
        expect(
            throughOf(centre(), deep, room, 'r', HERE, undefined, withoutDirections)!.endsAt,
        ).toEqual([12, 12.5]);
        // Without Directions in Volt itself, no route goes in at all.
        expect(
            throughOf(centre(), deep, room, 'r', HERE, undefined, (doc) => doc.name !== 'Volt'),
        ).toBeNull();
    });

    it('is made only when each Zone on the way is on its plan’s ground floor', () => {
        const { volt, room } = stockroom();
        const elsewhere = { ...DEEP, zoneId: 'unit/attic', via: [volt] };
        expect(throughOf(centre(), elsewhere, room, 'r', HERE, undefined)).toBeNull();
    });
});
