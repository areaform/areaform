import { describe, expect, it } from 'vitest';
import { exclusiveCategories, presetFor } from './presets.ts';

describe('the storage Preset', () => {
    it('rents units that must not overlap, along corridors kept clear', () => {
        const preset = presetFor('storage');
        expect(preset.label).toBe('Self-storage');
        expect(preset.zoneCategory).toBe('unit');
        expect(exclusiveCategories(preset)).toEqual(['unit']);
        expect(preset.categories.find((c) => c.id === 'corridor')?.restricted).toBe(true);
        expect(preset.categories.map((c) => c.id)).toContain('reception');
    });
});
