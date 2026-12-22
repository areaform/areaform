// Objects of adaptive length in 3D (ADR-0044): pure maths, tested without WebGL. Each instance of a
// Type's one mesh carries how much longer it is and where the model's ends begin; the vertex shader
// (`STRETCH_VERTEX`) moves each vertex along the model's X by the same rule as `stretchX`. Nothing
// is built per length, so the frame rate does not change.
import type { InstanceStretch } from './objects.ts';

/**
 * What an instance's `objectStretch` attribute holds: how many metres longer than the model it is,
 * and the model's X where its left end stops and its right end starts. All zero for an Object at
 * the model's own length, or of a Type that does not stretch.
 */
export type StretchAttribute = [extra: number, left: number, right: number];

export const NO_STRETCH: StretchAttribute = [0, 0, 0];

/**
 * The attribute for an instance's `stretch`, of a model spanning `min` to `max` along X; without
 * a stretch, none. The ends never meet: the catalogue keeps them shorter than the Type's shortest.
 */
export function stretchAttribute(
    stretch: InstanceStretch | undefined,
    [min, max]: [number, number],
): StretchAttribute {
    if (!stretch) return NO_STRETCH;
    const extra = stretch.length - (max - min);
    if (Math.abs(extra) < 1e-6) return NO_STRETCH;
    return [extra, min + stretch.ends[0], max - stretch.ends[1]];
}

/**
 * Where a vertex at `x` along the model goes: in an end, out by half the extra length, keeping
 * its shape; in the middle, scaled to fill the new middle. The shader does the same.
 */
export function stretchX(x: number, [extra, left, right]: StretchAttribute): number {
    if (extra === 0) return x;
    if (x <= left) return x - extra / 2;
    if (x >= right) return x + extra / 2;
    return left - extra / 2 + ((x - left) * (right - left + extra)) / (right - left);
}

/**
 * Where along the model's X the copies of its repeated part stand, after stretching: evenly along
 * the stretched middle, as few as keep them at most `every` metres apart, none in a middle no
 * longer than that. The model's own legs stand in its ends, so the gap from them to the nearest
 * copy is at most `every` plus how far in from the middle they stand.
 */
export function repeatOffsets([extra, left, right]: StretchAttribute, every: number): number[] {
    if (extra === 0 || every <= 0) return [];
    const middle = right - left + extra;
    const copies = Math.max(0, Math.ceil(middle / every - 1e-9) - 1);
    const start = left - extra / 2;
    return Array.from({ length: copies }, (_, k) => start + ((k + 1) * middle) / (copies + 1));
}

/** GLSL declaring the per-instance stretch, a `StretchAttribute`. */
export const STRETCH_DECLARATIONS = /* glsl */ `
    attribute vec3 objectStretch;
`;

/**
 * `stretchX` on `transformed.x`, before the instance places and turns it: the same three cases, in
 * the same order (left end, right end, middle). The middle is never empty (right > left), so the
 * division is safe. Change one, change both; the maths is tested in TypeScript only.
 */
export const STRETCH_VERTEX = /* glsl */ `
    if (objectStretch.x != 0.0) {
        float extra = objectStretch.x;
        float left = objectStretch.y;
        float right = objectStretch.z;
        if (transformed.x <= left) transformed.x -= extra * 0.5;
        else if (transformed.x >= right) transformed.x += extra * 0.5;
        else transformed.x = left - extra * 0.5 + (transformed.x - left) * (right - left + extra) / (right - left);
    }
`;
