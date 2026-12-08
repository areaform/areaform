import { createEditor, createSpace, type Level, type Zone } from '@areaform/core';
import { defaultTheme } from '@areaform/render-2d';
import { describe, expect, it } from 'vitest';
import { buildLevelLabels } from './floorLabels.ts';
import { buildLevelMeshes, ZONE_LIFT, type MeshData } from './meshes.ts';
import {
    floorHeights,
    LOW_PLINTH_HEIGHT,
    PLINTH_HEIGHT,
    PLINTH_SIDE,
    zoneBase,
} from './plinths.ts';
import { SHADOW_LIFT } from './shadows.ts';
import { defaultTheme3D } from './theme3d.ts';
import { buildZoneLayer, OUTLINE_LIFT } from './zones.ts';

const color = (css: string): [number, number, number] =>
    css === 'booth' ? [0.5, 0.5, 0.5] : [0.9, 0.9, 0.9];
const theme = {
    ...defaultTheme,
    zone: { fill: 'aisle', stroke: 'aisle', strokeWidth: 1 },
    categories: { booth: { fill: 'booth', stroke: 'booth' } },
};

/** A 20 × 10 Level with these Zones and, if asked, a Wall along y = 5 from x = 0 to 10. */
function level(zones: Zone[], wall = false): Level {
    const doc = createSpace({ name: 'Expo', kind: 'exhibition', size: [20, 10] });
    const editor = createEditor(doc);
    const levelId = doc.levels[0]!.id;
    for (const zone of zones) {
        const result = editor.exec({ type: 'zone.add', levelId, zone });
        if (!result.ok) throw new Error(JSON.stringify(result.errors));
    }
    if (wall) {
        const result = editor.exec({
            type: 'wall.add',
            levelId,
            id: 'W1',
            a: [0, 5],
            b: [10, 5],
            thickness: 0.2,
        });
        if (!result.ok) throw new Error(JSON.stringify(result.errors));
    }
    return editor.getDocument().levels[0]!;
}

const rect = (id: string, [x0, y0, x1, y1]: number[], extra: Partial<Zone> = {}): Zone => ({
    id,
    shape: {
        outer: [
            [x0!, y0!],
            [x1!, y0!],
            [x1!, y1!],
            [x0!, y1!],
        ],
    },
    ...extra,
});

const booth = (id: string, box: number[]) => rect(id, box, { category: 'booth', walkAround: true });

const heights = (data: { positions: Float32Array }) =>
    [...new Set(data.positions.filter((_, i) => i % 3 === 1))].sort((a, b) => a - b);

describe('Zone plinths', () => {
    it('stands a Walk-around Zone on a plinth with darker sides; an aisle stays flat', () => {
        const l = level([booth('B', [1, 1, 3, 3]), rect('A', [5, 1, 9, 3])]);
        const layer = buildZoneLayer(l, { theme, color });

        expect(heights(layer.opaque)).toEqual([
            0,
            Math.fround(ZONE_LIFT),
            Math.fround(PLINTH_HEIGHT + ZONE_LIFT),
        ]);
        const shades = new Set<number>();
        for (let i = 0; i < layer.opaque.colors.length; i += 4)
            shades.add(Number(layer.opaque.colors[i]!.toFixed(3)));
        expect(shades).toEqual(new Set([0.5, Number((0.5 * PLINTH_SIDE).toFixed(3)), 0.9]));
        // The booth's outline on its top, the aisle's on the floor.
        expect(layer.outlines.map((o) => heights(o))).toEqual([
            [Math.fround(OUTLINE_LIFT), Math.fround(PLINTH_HEIGHT + OUTLINE_LIFT)],
        ]);
    });

    it('stands open things on a full plinth and units behind Walls on a low one, so their doors show no step', () => {
        const zone = (category?: string, walkAround = true): Zone => ({
            ...rect('Z', [0, 0, 1, 1]),
            ...(category !== undefined && { category }),
            walkAround,
        });
        expect(zoneBase(zone('booth'), true)).toBe(PLINTH_HEIGHT);
        expect(zoneBase(zone('table'), true)).toBe(PLINTH_HEIGHT);
        expect(zoneBase(zone('unit'), true)).toBe(LOW_PLINTH_HEIGHT);
        expect(zoneBase(zone('fashion'), true)).toBe(LOW_PLINTH_HEIGHT);
        expect(zoneBase(zone(), true)).toBe(LOW_PLINTH_HEIGHT);
        expect(zoneBase(zone('booth', false), true)).toBe(0);
        expect(zoneBase(zone('booth'), false)).toBe(0);
    });

    it('lays everything flat with plinths: false', () => {
        const l = level([booth('B', [1, 1, 3, 3])]);
        const layer = buildZoneLayer(l, { theme, color, plinths: false });
        expect(heights(layer.opaque)).toEqual([Math.fround(ZONE_LIFT)]);
    });

    it("puts a booth's name on its plinth", () => {
        const l = level([rect('A', [5, 1, 9, 3], { label: 'Aisle' }), booth('B', [1, 1, 4, 4])]);
        const zones = l.zones.map((z) => (z.id === 'B' ? { ...z, label: 'Booth' } : z));
        const labels = buildLevelLabels({ ...l, zones }, { theme, theme3d: defaultTheme3D });
        const lift = Object.fromEntries(labels.map((x) => [x.id, x.position[1]]));
        expect(lift['B']! - lift['A']!).toBeCloseTo(PLINTH_HEIGHT);
    });

    it("finds the floor's height at a point: a plinth's top inside one, the floor outside", () => {
        const l = level([booth('B', [1, 1, 3, 3]), rect('A', [5, 1, 9, 3])]);
        const at = floorHeights(l, true).at;
        expect(at([2, 2])).toBe(PLINTH_HEIGHT);
        expect(at([3, 2])).toBe(PLINTH_HEIGHT);
        expect(at([7, 2])).toBe(0);
        expect(at([12, 8])).toBe(0);
        expect(floorHeights(l, false).at([2, 2])).toBe(0);
    });

    it("lays the contact shadow on a plinth's top, so the plinth does not hide it", () => {
        // A booth right below the Wall: the band on its side of the Wall lies on the booth.
        const l = level([booth('B', [0, 0, 10, 4.9])], true);
        const doc = createSpace({ name: 'Expo', kind: 'exhibition', size: [20, 10] });
        doc.levels[0] = l;
        const meshes = buildLevelMeshes(doc, l, {
            theme,
            theme3d: defaultTheme3D,
            doorHeight: 2.1,
            color,
        });
        const band = meshes.shadows.walls as MeshData;
        const below = new Set<number>();
        const above = new Set<number>();
        for (let v = 0; v < band.positions.length; v += 3) {
            const y = band.positions[v + 1]!;
            const planY = -band.positions[v + 2]!;
            // Away from the Wall's ends, whose rounded corners reach past the booth.
            const x = band.positions[v]!;
            if (x < 0 || x > 10) continue;
            if (planY < 4.8) below.add(Number(y.toFixed(4)));
            if (planY > 5.2) above.add(Number(y.toFixed(4)));
        }
        expect(below).toEqual(new Set([Number((PLINTH_HEIGHT + SHADOW_LIFT).toFixed(4))]));
        expect(above).toEqual(new Set([Number(SHADOW_LIFT.toFixed(4))]));
    });
});
