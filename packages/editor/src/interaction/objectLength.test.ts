import type { PlacedObject } from '@areaform/core';
import { describe, expect, it } from 'vitest';
import { withLength } from './objectLength.ts';
import { parseLength, toInputValue } from './units.ts';

const object = (type: string, length?: number): PlacedObject => ({
    id: 'O',
    type,
    position: [3, 4],
    rotation: 30,
    ...(length !== undefined && { length }),
});

describe('withLength', () => {
    it('makes an Object that long about its centre, within its range', () => {
        const table = object('table-meeting-2.4m');
        expect(withLength(table, 5)).toEqual({ position: [3, 4], length: 5 });
        expect(withLength(table, 9)).toEqual({ position: [3, 4], length: 6 });
        expect(withLength(table, 2.4)).toEqual({ position: [3, 4], length: undefined });
        expect(withLength(object('sofa-2m'), 3)).toBeUndefined();
    });

    it('takes a length typed in feet as the field shows it for the length it stands for', () => {
        const typed = (metres: number) =>
            withLength(
                object('counter-1.6m', 2),
                parseLength(toInputValue(metres, 'imperial'), 'imperial')!,
            )!.length;
        expect(typed(1.64)).toBeUndefined();
        expect(typed(4)).toBe(4);
        expect(typed(0.8)).toBe(0.8);
    });
});
