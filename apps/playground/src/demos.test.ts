import { diagnose } from '@areaform/core';
import { objectType } from '@areaform/objects';
import { describe, expect, it } from 'vitest';
import { toCheck } from '@areaform/editor';
import { readFileSync } from 'node:fs';
import { bundledDemo, DEMOS, sampleFileOf, type Demo } from './demos.ts';

const sampleOffice = () => bundledDemo('office');

describe('the Office demo', () => {
    it('loads three Levels joined by stairs, lifts and a car ramp, with no Diagnostics', () => {
        const doc = sampleOffice();

        expect(doc.levels.map((level) => level.name)).toEqual([
            'Ground floor',
            'P1 Parking',
            'B2 Technical',
        ]);
        expect(doc.connections.map((c) => c.kind).sort()).toEqual([
            'elevator',
            'elevator',
            'ramp',
            'stairs',
            'stairs',
        ]);
        // With the catalogue, so its furniture is measured by its own footprints.
        expect(diagnose(doc, { objectTypes: objectType })).toEqual([]);
    });

    it('has no Import Flags left to review', () => {
        expect(toCheck(sampleOffice())).toEqual([]);
    });

    it('shows its Figma frame under the ground floor', () => {
        const ground = sampleOffice().levels[0]!;

        expect(ground.underlays.map((u) => u.src)).toEqual(['sample-office-source.png']);
    });
});

describe('the Demos menu', () => {
    it('knows each file in samples/ by its Document id, so Export names it as the file', () => {
        for (const name of Object.keys(DEMOS) as Demo[]) {
            if (name === 'stress') continue;
            const file = new URL(`../../../samples/${name}.json`, import.meta.url);
            const { id } = JSON.parse(readFileSync(file, 'utf8')) as { id: string };
            expect(DEMOS[name].id, name).toBe(id);
            expect(sampleFileOf(id)).toBe(name);
        }
        expect(sampleFileOf('a-plan-of-your-own')).toBeUndefined();
    });
});
