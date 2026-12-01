import { createSpace, type AreaformDocument, type Zone } from '@areaform/core';
import { describe, expect, it } from 'vitest';
import { crumbs, goneInto, shownAt } from './innerSpaceModel.ts';

function space(name: string, id: string): AreaformDocument {
    const doc = createSpace({ name, kind: 'flat', size: [10, 10] });
    return { ...doc, id };
}

function zone(fit?: { x: number; y: number; rotation: number }): Zone {
    return {
        id: 'z',
        shape: {
            outer: [
                [0, 0],
                [1, 0],
                [1, 1],
            ],
        },
        innerSpace: { space: 'sp_x', ...(fit && { fit }) },
    };
}

const corner = (doc: AreaformDocument) => doc.levels[0]!.outline.outer[0];

describe('goneInto', () => {
    it('lays a plan into every fitted level above it', () => {
        const flat = goneInto(
            undefined,
            zone({ x: 100, y: 0, rotation: 0 }),
            'l',
            space('Flat', 'f'),
        );
        const room = goneInto(flat, zone({ x: 5, y: 7, rotation: 0 }), 'l', space('Room', 'r'));
        expect(corner(flat.doc)).toEqual([100, 0]);
        expect(corner(room.doc)).toEqual([105, 7]);
        expect(room.id).toBe('r');
    });

    it('shows a plan with no Fit on its own, and what lies in it in its own coordinates', () => {
        const flat = goneInto(undefined, zone(), 'l', space('Flat', 'f'));
        const room = goneInto(flat, zone({ x: 5, y: 7, rotation: 0 }), 'l', space('Room', 'r'));
        expect(corner(flat.doc)).toEqual([0, 0]);
        expect(corner(room.doc)).toEqual([5, 7]);
    });
});

describe('shownAt', () => {
    const home = space('House', 'h');
    const stack = [
        goneInto(undefined, zone(), 'l', space('Flat', 'f')),
        goneInto(undefined, zone(), 'l', space('Room', 'r')),
    ];

    it('finds the host’s own plan, and each level gone into', () => {
        expect(shownAt(home, stack, 'h')).toBe(-1);
        expect(shownAt(home, stack, 'f')).toBe(0);
        expect(shownAt(home, stack, 'r')).toBe(1);
    });

    it('says null for a plan not shown yet', () => {
        expect(shownAt(home, stack, 'box')).toBeNull();
    });
});

describe('crumbs', () => {
    const flat = goneInto(undefined, zone(), 'l', space('Flat 4', 'f'));
    const kitchen = goneInto(flat, zone(), 'l', space('Kitchen', 'k'));

    it('shows none at one level, where ← back says it', () => {
        expect(crumbs(space('Maple House', 'h'), [flat], (d) => d.name)).toEqual([]);
    });

    it('names each level from the host’s own plan down', () => {
        expect(crumbs(space('Maple House', 'h'), [flat, kitchen], (d) => d.name)).toEqual([
            'Maple House',
            'Flat 4',
            'Kitchen',
        ]);
    });
});
