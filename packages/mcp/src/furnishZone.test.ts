import { createSpace, type Vec2, type Zone } from '@areaform/core';
import { describe, expect, it } from 'vitest';
import { furnishZonesPlan } from './furnishZone.ts';

const booth = (id: string, x: number): Zone => {
    const outer: Vec2[] = [
        [x, 6],
        [x + 3, 6],
        [x + 3, 9],
        [x, 9],
    ];
    return { id, category: 'booth', stand: { style: 'shell' }, shape: { outer } };
};

describe('furnishZonesPlan', () => {
    it('gives each booth of a row a mix of its own, as the Editor’s stands do', () => {
        const doc = createSpace({ name: 'Expo', kind: 'exhibition', size: [30, 15] });
        const level = doc.levels[0]!;
        const ids = ['A', 'B', 'C', 'D', 'E', 'F'];
        level.zones = ids.map((id, i) => booth(id, 2 + 3 * i));
        const plan = furnishZonesPlan(doc, { levelId: level.id, zoneIds: ids });
        // The middle ones, each closed to both neighbours: alike but for the mix.
        const middle = plan.furnished.slice(1, -1).map((f) => JSON.stringify(f.adds));
        expect(new Set(middle).size).toBeGreaterThan(1);
    });
});
