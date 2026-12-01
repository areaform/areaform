// The Inner Space Plugin's chain of Spaces gone into (ADR-0034), as plain functions tested without
// a browser: where a plan lies once laid into every fitted level above it, which level a plan
// already shown leads back to, and the names the breadcrumb shows.
import {
    INNER_SPACE_DEPTH,
    placeDocument,
    type AreaformDocument,
    type InnerSpaceFit,
    type Zone,
} from '@areaform/core';

/** The most levels the Plugin goes down, as the Editor looks for a way back. */
export const MAX_DEPTH = INNER_SPACE_DEPTH;

/** One level gone into: the Zone it was entered by, and the plan shown for it. */
export interface Inside {
    /** The Zone gone into, on the level above, as shown there. */
    zone: Zone;
    levelId: string;
    /** The plan as loaded, its own id: how a loop is found. */
    id: string;
    /** The plan as shown, laid into every fitted level above; its name is the breadcrumb's. */
    doc: AreaformDocument;
    /**
     * Lays a plan in this one's own coordinates into those shown: through its Fit and each
     * fitted level above; one with no Fit is shown on its own, so its own coordinates are shown.
     */
    place(doc: AreaformDocument): AreaformDocument;
}

const asIs = (doc: AreaformDocument) => doc;

/**
 * `plan` as it goes into `zone` of `above` (the host's own plan when undefined), with the Zone's
 * `fit`: laid in through every fitted level, or on its own without one.
 */
export function goneInto(
    above: Inside | undefined,
    zone: Zone,
    levelId: string,
    plan: AreaformDocument,
): Inside {
    const fit: InnerSpaceFit | undefined = zone.innerSpace?.fit;
    const outer = above?.place ?? asIs;
    const place = fit ? (doc: AreaformDocument) => outer(placeDocument(doc, fit)) : asIs;
    return { zone, levelId, id: plan.id, doc: place(plan), place };
}

/**
 * Which level the plan `id` is already shown at: -1 for the host's own, the index in `stack` for
 * one gone into, or null when it is new. Going into it again goes back there (ADR-0034).
 */
export function shownAt(
    home: AreaformDocument,
    stack: readonly Inside[],
    id: string,
): number | null {
    if (home.id === id) return -1;
    const at = stack.findIndex((inside) => inside.id === id);
    return at < 0 ? null : at;
}

/**
 * The breadcrumb from two levels down: the host's own plan, then each level gone into, the last
 * one where the visitor is, each named by `nameOf` in the Content Language shown now. Empty at one
 * level, where **← back** alone says it.
 */
export function crumbs(
    home: AreaformDocument,
    stack: readonly Inside[],
    nameOf: (doc: AreaformDocument) => string,
): string[] {
    return stack.length < 2 ? [] : [home, ...stack.map((inside) => inside.doc)].map(nameOf);
}
