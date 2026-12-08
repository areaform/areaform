import { describe, expect, it, vi } from 'vitest';
import type { Zone } from '@areaform/core';
import { cardAnchor, createPlaceCard } from './placeCard.ts';

const UNIT = { id: 'unit-g12', levelId: 'ground' };

describe("the place card's buttons from other Plugins", () => {
    it('gives each card the buttons that name it, in the order they were added', () => {
        const card = createPlaceCard();
        card.add((zone) => (zone.id === 'unit-g12' ? { label: 'See inside', run() {} } : null));
        card.add(() => ({ label: 'Share', run() {} }));
        expect(card.buttons(UNIT).map((b) => b.label)).toEqual(['See inside', 'Share']);
        expect(card.buttons({ id: 'unit-g08', levelId: 'ground' }).map((b) => b.label)).toEqual([
            'Share',
        ]);
    });

    it('has the host draw it again when a button comes, changes or goes', () => {
        const card = createPlaceCard();
        const redraw = vi.fn();
        expect(card.hosted()).toBe(false);
        const end = card.host(redraw);
        expect(card.hosted()).toBe(true);

        const remove = card.add(() => null);
        card.changed();
        remove();
        expect(redraw).toHaveBeenCalledTimes(3);
        expect(card.buttons(UNIT)).toEqual([]);

        end();
        expect(card.hosted()).toBe(false);
        card.changed();
        expect(redraw).toHaveBeenCalledTimes(3);
    });

    it('is not hosted on a plan where its host shows none, as in a Space without Directions', () => {
        const card = createPlaceCard();
        let directions = true;
        card.host(
            () => {},
            () => directions,
        );
        expect(card.hosted()).toBe(true);
        directions = false;
        expect(card.hosted()).toBe(false);
    });
});

describe('where a place card over a Zone points', () => {
    const box = (x0: number, y0: number, x1: number, y1: number): Zone => ({
        id: 'box-14',
        shape: {
            outer: [
                [x0, y0],
                [x1, y0],
                [x1, y1],
                [x0, y1],
            ],
        },
    });
    // 100 px to the metre, no turn: easy to read.
    const toScreen = ([x, y]: [number, number]) => [x * 100, y * 100] as [number, number];

    it("stands at a shallow Zone's top edge, leaving its name in sight", () => {
        expect(cardAnchor(box(0, 2, 2, 2.4), toScreen, 50)).toEqual([100, 200]);
    });

    it('stands just above the name in a tall Zone', () => {
        expect(cardAnchor(box(0, 1, 2, 5), toScreen, 50)).toEqual([100, 244]);
    });

    it('comes down, never below the name, when the top of the plan leaves the card no room', () => {
        expect(cardAnchor(box(0, 0, 2, 0.4), toScreen, 80)).toEqual([100, 20]);
    });

    it('has none for a Zone off screen', () => {
        expect(cardAnchor(box(0, 0, 2, 0.4), () => null, 80)).toBeNull();
    });
});
