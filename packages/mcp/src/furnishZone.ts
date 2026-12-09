import type { AreaformDocument, Command, Id } from '@areaform/core';
import {
    furnishCommands,
    furnishRule,
    furnishZone as propose,
    sideDirection,
    type FurnishRule,
} from '@areaform/objects';
import { DraftError } from './session.ts';

export interface FurnishZoneInput {
    levelId: Id;
    zoneId: Id;
    /** The side of the Zone's outline the rows run along, by index; the longest when absent. */
    side?: number;
    variant?: number;
    /** Replace the Objects the Zone already holds; refused without it when it holds some. */
    replace?: boolean;
}

export interface FurnishZonePlan {
    rule: FurnishRule;
    /** How many of each Object Type the proposal adds. */
    adds: Record<string, number>;
    /** The ids of the Zone's own Objects it replaces. */
    replaces: Id[];
    commands: Command[];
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
    if (!furnishRule(doc.kind, zone.category))
        throw new DraftError(
            `No Furnish rule for category "${zone.category ?? '(none)'}" in a ${doc.kind} Space`,
        );
    const ring = zone.shape.outer;
    if (input.side !== undefined && (input.side < 0 || input.side >= ring.length))
        throw new DraftError(
            `Zone "${zone.id}" has ${ring.length} sides, numbered 0 to ${ring.length - 1}`,
        );
    const proposal = propose(doc, level.id, zone.id, {
        variant: input.variant ?? 0,
        ...(input.side !== undefined && { direction: sideDirection(zone, input.side) }),
    })!;
    if (proposal.replaces.length > 0 && !input.replace)
        throw new DraftError(
            `Zone "${zone.id}" already holds ${proposal.replaces.length} Objects. Ask the person ` +
                'before replacing them, then call again with replace: true',
        );
    const adds: Record<string, number> = {};
    for (const object of proposal.objects) adds[object.type] = (adds[object.type] ?? 0) + 1;
    return {
        rule: proposal.rule,
        adds,
        replaces: proposal.replaces.map((o) => o.id),
        commands: furnishCommands(level.id, proposal),
    };
}
