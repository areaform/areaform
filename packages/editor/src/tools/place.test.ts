import { describe, expect, it } from 'vitest';
import { harness } from '../testing.ts';
import { facingOf } from './place.ts';

// Picking where a Kiosk Screen stands and the way it faces (ADR-0038).

describe('facingOf', () => {
    it('gives degrees clockwise from +Y', () => {
        expect(facingOf([0, 0], [0, 5])).toBe(0);
        expect(facingOf([0, 0], [5, 0])).toBe(90);
        expect(facingOf([0, 0], [0, -5])).toBe(180);
        expect(facingOf([0, 0], [-5, 0])).toBe(270);
    });
});

describe('pickPlace', () => {
    it('gives the point pressed and the way dragged towards, then goes back to Select', async () => {
        const h = harness();
        const picked = h.controller.pickPlace();
        expect(h.controller.getState().tool).toBe('place');

        h.drag([4, 4], [4, 1]);

        expect(await picked).toEqual({ levelId: h.levelId, point: [4, 4], facing: 180 });
        expect(h.controller.getState().tool).toBe('select');
    });

    it('takes a click, then a second click for the facing', async () => {
        const h = harness();
        const picked = h.controller.pickPlace();
        h.click([4, 4]);
        expect(h.controller.getState().tool).toBe('place');
        h.click([7, 4]);
        expect(await picked).toMatchObject({ point: [4, 4], facing: 90 });
    });

    it('gives null on Esc, or when another pick starts', async () => {
        const h = harness();
        const first = h.controller.pickPlace();
        const second = h.controller.pickPlace();
        expect(await first).toBeNull();
        h.key('Escape');
        expect(await second).toBeNull();
    });

    it('refuses a point outside the building and says so', () => {
        const h = harness();
        void h.controller.pickPlace();
        h.click([-5, -5]);
        expect(h.controller.getState().tool).toBe('place');
        expect(h.controller.getState().message).toMatch(/inside the building/);
    });
});
