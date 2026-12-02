import { defaultPresets, genericPreset } from '@areaform/core';
import { describe, expect, it } from 'vitest';
import { categoryIconIds } from './icons/categoryIcons.ts';
import { iconCollection, iconSvg } from './icons/collection.ts';
import { darker, defaultTheme, themeWithCategories } from './theme.ts';

describe('defaultTheme.categories', () => {
    it('colours every category a built-in Preset suggests', () => {
        const ids = [genericPreset, ...Object.values(defaultPresets)].flatMap((p) =>
            p.categories.map((c) => c.id),
        );
        for (const id of ids) expect(defaultTheme.categories, id).toHaveProperty([id]);
    });
});

describe('the icon collection', () => {
    it('has the icon every built-in category names', () => {
        for (const [category, id] of Object.entries(categoryIconIds))
            expect(iconCollection, `${category}: ${id}`).toHaveProperty([id]);
    });
});

describe('themeWithCategories', () => {
    const bakery = { id: 'bakery', label: 'Bakery', color: '#f6e4d4', icon: 'coffee' };

    it('is the Theme itself when the Space has no categories of its own', () => {
        expect(themeWithCategories(defaultTheme, {})).toBe(defaultTheme);
    });

    it("fills an own category's Zones in its colour, outlined darker, with its icon", () => {
        const theme = themeWithCategories(defaultTheme, { categories: [bakery] });
        expect(theme.categories.bakery).toEqual({ fill: '#f6e4d4', stroke: darker('#f6e4d4') });
        expect(theme.categoryIcons.bakery).toBe(iconSvg(iconCollection.coffee!));
        expect(defaultTheme.categories).not.toHaveProperty('bakery');
    });

    it('recolours a built-in category and keeps its icon; an unknown icon shows none', () => {
        const theme = themeWithCategories(defaultTheme, {
            categories: [
                { id: 'wc', label: 'Toilets', color: '#000000' },
                { id: 'cafe', label: 'Café', icon: 'no-such-icon' },
            ],
        });
        expect(theme.categories.wc!.fill).toBe('#000000');
        expect(theme.categoryIcons.wc).toBe(defaultTheme.categoryIcons.wc);
        expect(theme.categoryIcons.cafe).toBe('');
    });

    it('gives the same Theme for the same categories, so cached label layouts hold', () => {
        const categories = [bakery];
        expect(themeWithCategories(defaultTheme, { categories })).toBe(
            themeWithCategories(defaultTheme, { categories }),
        );
    });

    it('darkens a colour towards black', () => {
        expect(darker('#ffffff', 0.5)).toBe('#808080');
    });
});
