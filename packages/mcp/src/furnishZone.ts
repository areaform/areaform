import type { AreaformDocument, Command, Id } from '@areaform/core';
import {
    furnishCommands,
    furnishRule,
    furnishZone as propose,
    sideDirection,
    zoneVariant,
    type FurnishRule,
} from '@areaform/objects';
import { DraftError } from './session.ts';

export interface FurnishZoneInput {
    levelId: Id;
    zoneId: Id;
    /** The side of the Zone's outline the rows run along, by index; the rule's own way when absent. */
    side?: number;
    variant?: number;
    /** Replace the Objects the Zone already holds; refused without it when it holds some. */
    replace?: boolean;
    /** An open space's desks: in groups (the default) or in pairs and single desks. */
    desks?: 'groups' | 'pairs';
}

/** An open space whose groups seat this many or fewer: the person is asked about pairs. */
export const FEW_DESKS = 4;

export interface FurnishZonePlan {
    rule: FurnishRule;
    /** How many of each Object Type the proposal adds. */
    adds: Record<string, number>;
    /** The ids of the Zone's own Objects it replaces. */
    replaces: Id[];
    commands: Command[];
    /** A question for the person, when the layout is theirs to choose. */
    ask?: string;
}

/**
 * Furnish for an agent (ADR-0040 update: Furnish): the same rules as the Editor's Furnish button,
 * as the Commands that apply them. Like the button, it asks before replacing what is there: a Zone
 * that holds Objects is refused unless `replace` says the person agreed.
 */
export function furnishZonePlan(doc: AreaformDocument, input: FurnishZoneInput): FurnishZonePlan {
    const level = doc.levels.find((l) => l.id === input.levelId);
    if (!level) throw new DraftError(`No Level "${input.levelId}" in the Draft`);
    const zone = level.zones.find((z) => z.id === input.zoneId);
    if (!zone) throw new DraftError(`No Zone "${input.zoneId}" on Level "${level.name}"`);
    if (zone.restricted)
        throw new DraftError(`Zone "${zone.id}" is Restricted: nothing may be placed in it`);
    if (!furnishRule(doc.kind, zone.category, doc.categories))
        throw new DraftError(
            `No Furnish rule for category "${zone.category ?? '(none)'}" in a ${doc.kind} Space`,
        );
    const ring = zone.shape.outer;
    if (input.side !== undefined && (input.side < 0 || input.side >= ring.length))
        throw new DraftError(
            `Zone "${zone.id}" has ${ring.length} sides, numbered 0 to ${ring.length - 1}`,
        );
    const options = {
        variant: input.variant ?? 0,
        ...(input.side !== undefined && { direction: sideDirection(zone, input.side) }),
    };
    const proposal = propose(doc, level.id, zone.id, {
        ...options,
        ...(input.desks && { desks: input.desks }),
    })!;
    if (proposal.replaces.length > 0 && !input.replace)
        throw new DraftError(
            `Zone "${zone.id}" already holds ${proposal.replaces.length} Objects. Ask the person ` +
                'before replacing them, then call again with replace: true',
        );
    const adds: Record<string, number> = {};
    for (const object of proposal.objects) adds[object.type] = (adds[object.type] ?? 0) + 1;
    // A small open space: groups or pairs is the person's choice (decided 2026-12-14).
    const desks = adds['desk-1.6m'] ?? 0;
    let ask: string | undefined;
    if (proposal.rule === 'open-space' && !input.desks && desks <= FEW_DESKS) {
        const pairs = propose(doc, level.id, zone.id, { ...options, desks: 'pairs' })!.objects;
        const more = pairs.filter((o) => o.type === 'desk-1.6m').length;
        if (more > desks)
            ask =
                `Zone "${zone.id}" seats ${desks} in groups of desks. Ask the person whether they ` +
                `would rather have pairs and single desks, which seat ${more}; if so, furnish it ` +
                "again with desks: 'pairs' and replace: true.";
    }
    return {
        rule: proposal.rule,
        adds,
        replaces: proposal.replaces.map((o) => o.id),
        commands: furnishCommands(level.id, proposal),
        ...(ask && { ask }),
    };
}

/** Zones furnished in one call at most: a whole exhibition hall's stands. */
export const MAX_ZONES_AT_ONCE = 300;

export interface FurnishZonesPlan {
    furnished: {
        zoneId: Id;
        rule: FurnishRule;
        adds: Record<string, number>;
        replaces: number;
        ask?: string;
    }[];
    /** Zones left as they were, each with why: no rule, Restricted, unknown, or holding Objects. */
    skipped: { zoneId: Id; reason: string }[];
    commands: Command[];
}

/**
 * Furnish for several Zones of one Level at once, so a hall of stands is one call and one undo
 * step rather than one each. Each Zone is planned as `furnishZonePlan` plans it, with a variant
 * of its own (`zoneVariant`, moved on by `variant`); a Zone it would refuse is skipped with the reason instead, so one odd Zone does not
 * stop the rest. Each Zone's Objects stay inside it, so planning them one by one on the same
 * Document gives what furnishing them in turn would.
 */
export function furnishZonesPlan(
    doc: AreaformDocument,
    input: Omit<FurnishZoneInput, 'zoneId' | 'side'> & { zoneIds: readonly Id[] },
): FurnishZonesPlan {
    if (!doc.levels.some((l) => l.id === input.levelId))
        throw new DraftError(`No Level "${input.levelId}" in the Draft`);
    const plan: FurnishZonesPlan = { furnished: [], skipped: [], commands: [] };
    for (const zoneId of new Set(input.zoneIds)) {
        try {
            // Each Zone its own mix, so a hall of booths is not one layout over and over.
            const variant = (input.variant ?? 0) + zoneVariant(zoneId);
            const one = furnishZonePlan(doc, { ...input, zoneId, variant });
            plan.furnished.push({
                zoneId,
                rule: one.rule,
                adds: one.adds,
                replaces: one.replaces.length,
                ...(one.ask && { ask: one.ask }),
            });
            plan.commands.push(...one.commands);
        } catch (error) {
            if (!(error instanceof DraftError)) throw error;
            plan.skipped.push({ zoneId, reason: error.message });
        }
    }
    return plan;
}
