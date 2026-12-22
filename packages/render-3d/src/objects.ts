// Objects in 3D (ADR-0040): where each one stands, how it is turned, what it stands on and the
// colour of its `accent`. Pure, like meshes.ts; threeRenderer.ts loads the models and draws one
// instanced mesh per Type.
import { objectsTakeZoneColour, objectZone, type Level, type PlacedObject } from '@areaform/core';
import { footprintOf, objectType } from '@areaform/objects';
import type { ColorParser, Rgb } from './meshes.ts';
import { floorHeights } from './plinths.ts';
import type { Theme3D } from './theme3d.ts';
import { zoneLooks, type ZoneLookOptions } from './zones.ts';

/** One Object as drawn: world position (x, height of what it stands on, z), turn, accent colour. */
export interface ObjectInstance {
    id: string;
    position: [number, number, number];
    /** Radians about the vertical axis, counter-clockwise seen from above: the Object's rotation. */
    angle: number;
    accent: Rgb;
    /**
     * How it is stretched (ADR-0044): its own length along its X, metres, as `footprintOf` takes
     * it (within its Type's range), and the Type's ends that keep their shape. Absent for an Object
     * at the model's length or of a Type that does not stretch.
     */
    stretch?: InstanceStretch;
}

/** An instance's own length, its Type's `ends` and how often its repeated part comes, metres. */
export interface InstanceStretch {
    length: number;
    ends: [number, number];
    repeat?: number;
}

/** A model's material slots (docs/notes/object-models.md); any other name reads as `base`. */
export type Slot = 'base' | 'dark' | 'accent';
export const slotOf = (name: string | undefined): Slot =>
    name === 'dark' || name === 'accent' ? name : 'base';

/**
 * The Zones' looks as drawn (the Theme with the Space's own categories, the host's Style
 * Overrides, focus, the highlight), so an Object's accent follows its Zone's.
 */
export interface ObjectLayerOptions extends ZoneLookOptions {
    theme3d: Pick<Theme3D, 'objects'>;
    /**
     * The Space Kind: in one with tenants (`objectsTakeZoneColour`) an Object's accent is its
     * Zone's colour; in any other, the brand's (`theme3d.objects.accent`).
     */
    kind: string;
    color: ColorParser;
    /** Objects on a plinth stand on its top (default on). */
    plinths?: boolean;
}

/** An Object's `stretch`, when it has a length and its Type stretches. */
function stretchOf(object: PlacedObject): { stretch?: InstanceStretch } {
    const stretch = objectType(object.type)?.stretch;
    if (object.length === undefined || !stretch) return {};
    const { ends, repeat } = stretch;
    return {
        stretch: {
            length: footprintOf(object)[0],
            ends,
            ...(repeat !== undefined && { repeat }),
        },
    };
}

/**
 * The Level's Objects by Type, in the order of the Level's list. An Object in a Zone the host hides
 * (opacity 0) is left out with it.
 */
export function objectInstances(
    level: Level,
    options: ObjectLayerOptions,
): Map<string, ObjectInstance[]> {
    const { theme3d, color, plinths = true } = options;
    const zoneColours = objectsTakeZoneColour(options.kind);
    const byType = new Map<string, ObjectInstance[]>();
    const objects = level.objects ?? [];
    if (objects.length === 0) return byType;
    const floor = floorHeights(level, plinths);
    const fallback = color(theme3d.objects.accent);
    const lookOf = zoneLooks(level, options);
    for (const object of objects) {
        const zone = objectZone(level, object);
        const style = zone ? lookOf(zone).style : undefined;
        if (style && (style.opacity ?? 1) <= 0) continue;
        // The Zone's own Object colour, else (with tenants) the Zone's look, else the brand's.
        const own = zone?.objectColor ?? (zoneColours ? style?.fill : undefined);
        const list = byType.get(object.type) ?? [];
        list.push({
            id: object.id,
            position: [object.position[0], floor.at(object.position), -object.position[1]],
            angle: (object.rotation * Math.PI) / 180,
            accent: own ? color(own) : fallback,
            ...stretchOf(object),
        });
        byType.set(object.type, list);
    }
    return byType;
}

/**
 * The colour a model's material slot is drawn in: from the Theme, a plant's in natural colours, a
 * Type's own `colors` where it has them (a pumpkin's orange).
 */
export function slotColor(slot: Slot, typeId: string, theme3d: Pick<Theme3D, 'objects'>): string {
    const colors = theme3d.objects;
    const type = objectType(typeId);
    if (type?.plant) return slot === 'dark' ? colors.pot : colors.leaves;
    if (slot !== 'accent' && type?.colors?.[slot]) return type.colors[slot];
    if (slot === 'dark') return colors.dark;
    if (slot === 'accent') return '#ffffff'; // the instance's accent colour is laid over it
    return colors.base;
}
