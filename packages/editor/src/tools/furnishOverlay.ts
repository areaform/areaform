import { objectFront, objectRing, type PlacedObject, type Vec2 } from '@areaform/core';
import { footprintOf } from '@areaform/objects';
import type { OverlayItem } from '@areaform/render-2d';
import { pickedSide, previewFill, previewLine } from './overlayStyles.ts';

/**
 * A Furnish proposal drawn on the plan (ADR-0040 update: Furnish): each Object as a ghost
 * footprint with a tick to the way its front faces, and the side its rows run along when one was
 * picked.
 */
export function furnishOverlay(objects: PlacedObject[], side?: [Vec2, Vec2]): OverlayItem[] {
    const items = objects.flatMap((object): OverlayItem[] => {
        const size = footprintOf(object.type);
        const front = objectFront(object.rotation);
        const reach = size[1] / 2;
        const [x, y] = object.position;
        return [
            { type: 'polygon', shape: { outer: objectRing(object, size) }, style: previewFill },
            {
                type: 'line',
                points: [object.position, [x + front[0] * reach, y + front[1] * reach]],
                style: previewLine,
            },
        ];
    });
    if (side) items.push({ type: 'line', points: side, style: pickedSide });
    return items;
}
