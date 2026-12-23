import { createEditor, createSpace, type Level } from '@areaform/core';
import { objectType } from '@areaform/objects';
import { defaultTheme } from '@areaform/render-2d';
import { Color, SRGBColorSpace } from 'three';
import { describe, expect, it } from 'vitest';
import { goodsColour, objectInstances, slotColor, slotOf } from './objects.ts';
import { LOW_PLINTH_HEIGHT } from './plinths.ts';
import { defaultTheme3D, withTheme3D } from './theme3d.ts';

const color = (css: string): [number, number, number] =>
    css === '#ff0000'
        ? [1, 0, 0]
        : css === defaultTheme3D.objects.accent
          ? [0, 0, 1]
          : [0.5, 0.5, 0.5];

/** A 20 × 10 shop with a red Zone on its left half (a walk-around one if asked) and two Objects. */
function shop(walkAround = false, objectColor?: string): Level {
    const editor = createEditor(createSpace({ name: 'Shop', kind: 'store', size: [20, 10] }));
    const levelId = editor.getDocument().levels[0]!.id;
    for (const command of [
        {
            type: 'zone.add' as const,
            levelId,
            zone: {
                id: 'Z',
                walkAround,
                style: { fill: '#ff0000' },
                ...(objectColor && { objectColor }),
                shape: {
                    outer: [
                        [0, 0],
                        [10, 0],
                        [10, 10],
                        [0, 10],
                    ] as [number, number][],
                },
            },
        },
        {
            type: 'object.add' as const,
            levelId,
            object: {
                id: 'S1',
                type: 'shelf-1.2m',
                position: [3, 2] as [number, number],
                rotation: 67.5,
            },
        },
        {
            type: 'object.add' as const,
            levelId,
            object: {
                id: 'S2',
                type: 'shelf-1.2m',
                position: [15, 2] as [number, number],
                rotation: 0,
            },
        },
        {
            type: 'object.add' as const,
            levelId,
            object: {
                id: 'P1',
                type: 'plant-pot',
                position: [5, 5] as [number, number],
                rotation: 0,
            },
        },
    ]) {
        const result = editor.exec(command);
        if (!result.ok) throw new Error(JSON.stringify(result.errors));
    }
    return editor.getDocument().levels[0]!;
}

/** A shopping centre's, where Objects take their Zone's colour. */
const options = { kind: 'mall', theme: defaultTheme, theme3d: defaultTheme3D, color };

describe('Objects in 3D', () => {
    it('groups Objects by Type, at their place on the plan, turned by their rotation in degrees', () => {
        const byType = objectInstances(shop(), options);
        expect([...byType.keys()]).toEqual(['shelf-1.2m', 'plant-pot']);
        const [s1, s2] = byType.get('shelf-1.2m')!;
        expect(s1).toMatchObject({ id: 'S1', position: [3, 0, -2], angle: (67.5 * Math.PI) / 180 });
        expect(s2).toMatchObject({ id: 'S2', position: [15, 0, -2], angle: 0 });
    });

    it("takes its Zone's colour where tenants have areas, and the brand's outside any Zone", () => {
        const [s1, s2] = objectInstances(shop(), options).get('shelf-1.2m')!;
        expect(s1!.accent).toEqual([1, 0, 0]);
        expect(s2!.accent).toEqual([0, 0, 1]);
    });

    it("takes the brand's colour in a Space of one owner, in any Zone", () => {
        const [s1, s2] = objectInstances(shop(), { ...options, kind: 'office' }).get('shelf-1.2m')!;
        expect(s1!.accent).toEqual([0, 0, 1]);
        expect(s2!.accent).toEqual([0, 0, 1]);
    });

    it("takes its Zone's own Object colour first, in any Space Kind", () => {
        const level = shop(false, '#ff0000');
        for (const kind of ['office', 'mall']) {
            const [s1, s2] = objectInstances(level, { ...options, kind }).get('shelf-1.2m')!;
            expect(s1!.accent).toEqual([1, 0, 0]);
            expect(s2!.accent).toEqual([0, 0, 1]);
        }
    });

    it("gives goods their Zone's colour in every Space Kind, and the brand's outside any Zone", () => {
        for (const kind of ['mall', 'store']) {
            const [s1, s2] = objectInstances(shop(false, '#0000ff'), { ...options, kind }).get(
                'shelf-1.2m',
            )!;
            // The Zone's own Object colour is for the furniture, not for what is sold on it.
            expect(s1!.goods).toEqual([1, 0, 0]);
            expect(s2!.goods).toEqual([0, 0, 1]);
        }
    });

    it('deepens a pale fill in its own hue for the goods, and leaves a deep one', () => {
        const rgb = (css: string) => new Color(css).toArray() as [number, number, number];
        const hsl = (c: number[]) =>
            new Color().fromArray(c).getHSL({ h: 0, s: 0, l: 0 }, SRGBColorSpace);
        for (const fill of ['#e2f1ec', '#ffe8a8', '#ece4f4', '#eeeeea']) {
            const [pale, deep] = [hsl(rgb(fill)), hsl(goodsColour(rgb(fill)))];
            expect(deep.l).toBeCloseTo(0.66, 2);
            expect(deep.h).toBeCloseTo(pale.h, 2);
        }
        expect(goodsColour(rgb('#8a2f2f'))).toEqual(rgb('#8a2f2f'));
    });

    it('knows the goods slots, each a lighter or darker shade, and reads any other as base', () => {
        const shade = (slot: 'goods' | 'goods-light' | 'goods-dark') =>
            new Color(slotColor(slot, 'shelf-1.2m', defaultTheme3D)).r;
        expect(shade('goods-light')).toBeGreaterThan(shade('goods'));
        expect(shade('goods')).toBeGreaterThan(shade('goods-dark'));
        expect(slotOf('goods-dark')).toBe('goods-dark');
        expect(slotOf('cardboard')).toBe('cardboard');
        expect(slotColor('cardboard', 'pallet-boxes', defaultTheme3D)).not.toBe(
            slotColor('base', 'pallet-boxes', defaultTheme3D),
        );
        expect(slotOf('toString')).toBe('base');
    });

    it('is a neutral grey until a brand colour is given', () => {
        expect(defaultTheme3D.objects.accent).toBe('#c9c7c0');
    });

    it('takes an Object’s own length within its Type’s range, and none for a Type that does not stretch', () => {
        const level = shop();
        level.objects = [
            ...level.objects!,
            { id: 'C1', type: 'counter-1.6m', position: [5, 5], rotation: 0, length: 3 },
            { id: 'C2', type: 'counter-1.6m', position: [5, 8], rotation: 0, length: 9 },
            { id: 'C3', type: 'counter-1.6m', position: [8, 8], rotation: 0 },
            { id: 'S3', type: 'shelf-1.2m', position: [8, 5], rotation: 0, length: 4 },
        ];
        const byType = objectInstances(level, options);
        const ends = objectType('counter-1.6m')!.stretch!.ends;
        expect(byType.get('counter-1.6m')!.map((c) => c.stretch)).toEqual([
            { length: 3, ends },
            { length: 4, ends },
            undefined,
        ]);
        expect(byType.get('shelf-1.2m')!.find((s) => s.id === 'S3')!.stretch).toBeUndefined();
    });

    it("stands on a plinth's top, or the floor with plinths off", () => {
        const level = shop(true);
        expect(objectInstances(level, options).get('shelf-1.2m')![0]!.position[1]).toBe(
            LOW_PLINTH_HEIGHT,
        );
        expect(
            objectInstances(level, { ...options, plinths: false }).get('shelf-1.2m')![0]!
                .position[1],
        ).toBe(0);
    });

    it("follows its Zone's runtime look: a Style Override, focus elsewhere, a hidden Zone", () => {
        const level = shop();
        const accentOf = (extra: Partial<Parameters<typeof objectInstances>[1]>) =>
            objectInstances(level, { ...options, ...extra }).get('shelf-1.2m')?.[0]?.accent;
        expect(accentOf({ styleResolver: () => ({ fill: '#ff0000' }) })).toEqual([1, 0, 0]);
        expect(accentOf({ styleResolver: () => ({ fill: '#00ff00' }) })).toEqual([0.5, 0.5, 0.5]);
        // Another Zone in focus: this one pales, and its furniture with it.
        expect(accentOf({ focus: ['other'] })).toEqual(color(defaultTheme.unfocused.fill!));
        // The host hides the Zone: what stands in it goes too; what stands outside stays.
        const hidden = objectInstances(level, {
            ...options,
            styleResolver: () => ({ opacity: 0 }),
        });
        expect(hidden.get('shelf-1.2m')!.map((o) => o.id)).toEqual(['S2']);
    });

    it('colours plants naturally, and lays the accent over white', () => {
        expect(slotColor('base', 'plant-pot', defaultTheme3D)).toBe(defaultTheme3D.objects.leaves);
        expect(slotColor('dark', 'plant-pot', defaultTheme3D)).toBe(defaultTheme3D.objects.pot);
        expect(slotColor('dark', 'desk-1.6m', defaultTheme3D)).toBe(defaultTheme3D.objects.dark);
        expect(slotColor('accent', 'desk-1.6m', defaultTheme3D)).toBe('#ffffff');
    });

    it("keeps a Type's own colours, and its accent for the place", () => {
        const dark = withTheme3D({ objects: { base: '#000000', dark: '#000000' } });
        expect(slotColor('base', 'pumpkin-lantern', dark)).toBe('#e07a2e');
        expect(slotColor('dark', 'pumpkin-lantern', dark)).toBe('#3b2a20');
        // The egg fixes only its base: its stand stays the Theme's, its stripes the place's.
        expect(slotColor('dark', 'egg-easter', dark)).toBe('#000000');
        expect(slotColor('accent', 'tree-christmas', dark)).toBe('#ffffff');
    });

    it('lets a host change one Object colour and keep the rest', () => {
        const theme = withTheme3D({ objects: { accent: '#123456' } });
        expect(theme.objects).toEqual({ ...defaultTheme3D.objects, accent: '#123456' });
    });
});
