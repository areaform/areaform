// What the Editor knows of Inner Spaces (Inner Space, CONTEXT.md): where their plans come from,
// which the host says, and the Problems they make, a unit's plan that visitors cannot see or that
// no longer fits the unit. Plain functions, so the Problems are tested without a browser.
import {
    categoryName,
    fitsUnit,
    textIn,
    type Preset,
    INNER_SPACE_DEPTH,
    placeDocument,
    withInnerSpace,
    type AreaformDocument,
    type InnerSpaceRef,
    type Level,
    type Zone,
} from '@areaform/core';
import { categoryLabel, type Translator } from '../i18n/index.ts';
import type { InnerSpaceProblem } from './problems.ts';

/** What a new Space made for a Zone is to be (ADR-0034). */
export interface ZonePlanRequest {
    zone: Zone;
    levelId: string;
    /** Its Space Kind, guessed by `innerKind`. */
    kind: string;
    /** Its name, from `innerName`; the host may number it apart from others there. */
    name: string;
    /** Its grid step, metres: fine enough for the Zone's size. */
    gridStep: number;
}

/** Makes the Space and says where it lies in the Zone. */
export type MakeForZone = (request: ZonePlanRequest) => Promise<InnerSpaceRef>;

/** What the host tells the Editor about Inner Spaces; without it, a Space's id is typed in. */
export interface InnerSpaceSource {
    /** The Space's plan as visitors see it, or null when it is not published or not there. */
    load(space: string): Promise<AreaformDocument | null>;
    /** Reads a pasted link or id as a Space's id; null when it names none. As typed, without it. */
    parse?(text: string): string | null;
    /** The Spaces to choose from, such as the Organisation's own. */
    choices?(): Promise<{ space: string; name: string }[]>;
    /**
     * Makes a new Space for the Zone, its Outline the Zone's shape, and says how it fits
     * (ADR-0034).
     */
    makeForZone?: MakeForZone;
    /** @deprecated Named `makeForZone` since any Zone can hold an Inner Space (ADR-0034). */
    makeForUnit?: MakeForZone;
    /**
     * Opens a Space in the Editor: by **Open**, or `made` just now for a Zone, to name it and draw
     * its inside.
     */
    open?(space: string, how?: { made: boolean }): void;
    /** Whether the person may open the Space in the Editor, for **Open**; without it, never. */
    canOpen?(space: string): Promise<boolean>;
    /**
     * Visitors who went into each unit's Inner Space in the last `days`, by the unit's Zone id,
     * for the owner to show a tenant what being there brings.
     */
    opens?(): Promise<{ days: number; counts: Record<string, number> }>;
}

/**
 * The Space Kind guessed for a Space made inside a Zone of a Space of `outer` Kind: a shopping
 * centre's unit holds a shop, and anything else holds more of its own sort (ADR-0034).
 */
export function innerKind(outer: string): string {
    return outer === 'mall' ? 'store' : outer;
}

/**
 * The name for a Space made inside `zone`: its label, else its Zone Category's name, else
 * "Inside {outer}" (ADR-0034). No "(inside)" mark: visitors read the name in the breadcrumb.
 */
export function innerName(
    doc: AreaformDocument,
    zone: Zone,
    preset: Preset,
    i18n: Translator,
): string {
    const label = textIn(zone.label, zone.labels, doc.languages, undefined)?.trim();
    if (label) return label;
    if (zone.category !== undefined) {
        const known = preset.categories.find((c) => c.id === zone.category);
        return (
            categoryName(doc, zone.category) ??
            categoryLabel(i18n, zone.category, known?.label ?? zone.category)
        );
    }
    const outer = textIn(doc.name, doc.names, doc.languages, undefined) ?? doc.name;
    return i18n.t('inside.defaultName', { outer });
}

/** How long a plan once loaded is taken as it is: a shop may publish, or change it, meanwhile. */
export const INNER_PLAN_SECONDS = 30;

/**
 * The host's source with each plan loaded once for a while, shared by **Inside** and the
 * Problems, then asked for again.
 */
export function cachedInnerSpaces(
    source: InnerSpaceSource,
    now: () => number = Date.now,
): InnerSpaceSource {
    const plans = new Map<string, { at: number; plan: Promise<AreaformDocument | null> }>();
    return {
        ...source,
        load(space) {
            const kept = plans.get(space);
            if (kept && now() - kept.at < INNER_PLAN_SECONDS * 1000) return kept.plan;
            const plan = source.load(space).catch(() => null);
            plans.set(space, { at: now(), plan });
            return plan;
        },
    };
}

/** The Zones no route reaches on a Level, by id, as `@areaform/wayfinding` finds them. */
export type Unreached = (doc: AreaformDocument, level: Level) => { ref: { id: string } }[];

/**
 * Whether no visitor can get into the shop laid into its unit: none of its Zones is reached once
 * its ground floor is merged into the unit's Level, so its entrance meets no way in from the centre.
 */
export function shopClosed(
    doc: AreaformDocument,
    unit: { levelId: string; zoneId: string },
    placed: AreaformDocument,
    unreached: Unreached,
): boolean {
    const prefix = `${unit.zoneId}/`;
    const joined = withInnerSpace(doc, unit, placed);
    // Visitors arrive by the centre's own ways in: the shop's Openings still let them through,
    // but are not where they come from, as emergency exits are not.
    const merged = {
        ...joined,
        levels: joined.levels.map((l) => ({
            ...l,
            openings: l.openings.map((o) =>
                o.id.startsWith(prefix) ? { ...o, kind: 'emergency-exit' as const } : o,
            ),
        })),
    };
    const level = merged.levels.find((l) => l.id === unit.levelId);
    const shopZones = level?.zones.filter((z) => z.id.startsWith(prefix)) ?? [];
    if (!level || shopZones.length === 0) return false;
    const missed = new Set(unreached(merged, level).map((z) => z.ref.id));
    return shopZones.every((z) => missed.has(z.id));
}

/**
 * Whether `plan`, or an Inner Space somewhere in it, names the Space whose Document is `id`:
 * going in from there leads back to it (ADR-0034). Each plan is looked into once.
 */
export async function leadsBack(
    plan: AreaformDocument,
    id: string,
    load: (space: string) => Promise<AreaformDocument | null>,
): Promise<boolean> {
    const seen = new Set<string>();
    let level = [plan];
    for (let depth = 0; depth < INNER_SPACE_DEPTH && level.length > 0; depth++) {
        const next: AreaformDocument[] = [];
        for (const doc of level) {
            if (doc.id === id) return true;
            if (seen.has(doc.id)) continue;
            seen.add(doc.id);
            const refs = doc.levels.flatMap((l) => l.zones.flatMap((z) => z.innerSpace ?? []));
            for (const ref of refs) {
                const inner = await load(ref.space);
                if (inner) next.push(inner);
            }
        }
        level = next;
    }
    return false;
}

/**
 * Zones whose Inner Space is not published (or gone), leads back to this Space, no longer fits
 * them, or, given `unreached`, cannot be got into from this Space.
 */
export async function innerSpaceProblems(
    doc: AreaformDocument,
    load: (space: string) => Promise<AreaformDocument | null>,
    unreached?: Unreached,
): Promise<InnerSpaceProblem[]> {
    const found: InnerSpaceProblem[] = [];
    for (const level of doc.levels)
        for (const zone of level.zones) {
            const ref = zone.innerSpace;
            if (!ref) continue;
            const plan = await load(ref.space);
            const at = { kind: 'zone' as const, id: zone.id, levelId: level.id };
            if (!plan) found.push({ code: 'inner-space-unpublished', ref: at });
            else if (await leadsBack(plan, doc.id, load))
                found.push({ code: 'inner-space-loop', ref: at });
            else if (ref.fit && !fitsUnit(zone.shape, plan, ref.fit))
                found.push({ code: 'inner-space-misfit', ref: at });
            else if (
                ref.fit &&
                unreached &&
                shopClosed(
                    doc,
                    { levelId: level.id, zoneId: zone.id },
                    placeDocument(plan, ref.fit),
                    unreached,
                )
            )
                found.push({ code: 'inner-space-closed', ref: at });
        }
    return found;
}
