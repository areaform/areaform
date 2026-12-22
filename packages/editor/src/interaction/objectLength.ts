// An Object made to length in the Editor (ADR-0044): by a handle on either end, or typed.
import type { PlacedObject, Vec2 } from '@areaform/core';
import { footprintOf, objectType, withinLength } from '@areaform/objects';
import { round } from './objectPlacement.ts';

/**
 * How near a length is the Type's own or an end of its range, metres. The Length field shows
 * thousandths of a foot, so one typed as shown is up to 0.15 mm off.
 */
const SAME_LENGTH = 2e-4;

/** An end of an Object along its own X: 1 its +X end, -1 its −X end. */
export type ObjectEnd = 1 | -1;

/** What a new length changes; `length` is undefined when it is the Type's own again. */
export interface LengthChanges {
    position: Vec2;
    length: number | undefined;
}

/** The Object's own X on the plan, unit. */
function alongOf(object: PlacedObject): Vec2 {
    const angle = (object.rotation * Math.PI) / 180;
    return [Math.cos(angle), Math.sin(angle)];
}

/** The middles of the Object's two ends, for a Type that stretches; none for any other. */
export function objectEnds(object: PlacedObject): { end: ObjectEnd; position: Vec2 }[] {
    if (!objectType(object.type)?.stretch) return [];
    const half = footprintOf(object)[0] / 2;
    const [ux, uy] = alongOf(object);
    return ([-1, 1] as const).map((end) => ({
        end,
        position: [
            object.position[0] + ux * half * end,
            object.position[1] + uy * half * end,
        ] as Vec2,
    }));
}

/**
 * `object` made `length` metres long, kept within its Type's range, about its centre. Undefined
 * for a Type that does not stretch. A length that is the Type's own is taken off, so the Object
 * is stored as one never lengthened.
 */
export function withLength(object: PlacedObject, length: number): LengthChanges | undefined {
    const kept = withinLength(object.type, length);
    if (kept === undefined) return undefined;
    const { min, max } = objectType(object.type)!.stretch!;
    const own = footprintOf(object.type)[0];
    const exact = [own, min, max].find((known) => Math.abs(kept - known) < SAME_LENGTH);
    return {
        position: object.position,
        length: exact === own ? undefined : (exact ?? round(kept)),
    };
}

/**
 * `object` with its `end` dragged by `delta` on the plan, the other end staying where it is. Only
 * the part of the drag along the Object counts. With a `step`, the length goes to whole steps (a
 * 1.64 m counter to 2 m, then 2.5 m on a half-metre grid) once dragged half a step, and is as it
 * was before that, so a press that slips changes nothing.
 */
export function dragObjectEnd(
    object: PlacedObject,
    end: ObjectEnd,
    delta: Vec2,
    step?: number,
): LengthChanges {
    const [ux, uy] = alongOf(object);
    const out = (delta[0] * ux + delta[1] * uy) * end;
    const [before] = footprintOf(object);
    const stepped = step !== undefined && step > 0;
    const unchanged = { position: object.position, length: object.length };
    if (stepped && Math.abs(out) < step / 2) return unchanged;
    const changes = withLength(
        object,
        stepped ? Math.round((before + out) / step) * step : before + out,
    );
    if (!changes) return unchanged;
    const grown = (changes.length ?? footprintOf(object.type)[0]) - before;
    return {
        ...changes,
        position: [
            round(object.position[0] + (ux * end * grown) / 2),
            round(object.position[1] + (uy * end * grown) / 2),
        ],
    };
}
