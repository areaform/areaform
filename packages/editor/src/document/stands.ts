// The Editor's Stands action (ADR-0043): stands added to and taken off booths, furnished for them,
// and a stand's side opened or closed by hand. Pure: Commands from the Document, for the panel and
// the side tool.
import { furnishCommands, furnishZone, zoneVariant } from '@areaform/objects';
import {
    MAX_STAND_HEIGHT,
    MIN_STAND_HEIGHT,
    STAND_HEIGHT,
    zoneSides,
    type AreaformDocument,
    type Command,
    type Id,
    type Level,
    type Zone,
    type ZoneStand,
} from '@areaform/core';

/**
 * The Categories the Editor offers stands on: booths and sponsors' spaces (the owner,
 * 2026-12-21). A stand is allowed on any Zone; one already there shows wherever it is.
 */
export const STAND_CATEGORIES: readonly string[] = ['booth', 'sponsor'];

/** Whether a Zone's Properties show Stand: it is a booth or a sponsor's space, or has one. */
export const offersStand = (zone: Zone): boolean =>
    zone.stand !== undefined || STAND_CATEGORIES.includes(zone.category ?? '');

/** The first style, the stand most exhibitions rent. */
export const SHELL_STAND: ZoneStand = { style: 'shell' };

/** The booths on a Level that have no stand yet, for "On all booths of this level". */
export const boothsWithoutStand = (level: Level): Zone[] =>
    level.zones.filter((z) => !z.stand && offersStand(z));

/** `stand` with one optional setting set, or taken off when `value` is undefined. */
export function withStandField<K extends 'sides' | 'fascia' | 'height'>(
    stand: ZoneStand,
    key: K,
    value: ZoneStand[K] | undefined,
): ZoneStand {
    const next: ZoneStand = { ...stand };
    delete next[key];
    if (value !== undefined) next[key] = value;
    return next;
}

/** `stand` with the fascia text typed: trimmed, and taken off when nothing is left. */
export const withFascia = (stand: ZoneStand, text: string): ZoneStand =>
    withStandField(stand, 'fascia', text.trim() || undefined);

/**
 * `stand` with the height typed, metres: kept within what a stand may be (1–6 m), and taken off
 * when it is the usual 2.5 m.
 */
export function withHeight(stand: ZoneStand, metres: number): ZoneStand {
    const height = Math.min(MAX_STAND_HEIGHT, Math.max(MIN_STAND_HEIGHT, metres));
    return withStandField(
        stand,
        'height',
        Math.abs(height - STAND_HEIGHT) > 1e-6 ? height : undefined,
    );
}

/**
 * A stand added to each of `zones` that has none (`on`), or taken off each that has one: one
 * `zone.update` each, for one transaction. A stand already there keeps its settings.
 */
export function standCommands(levelId: Id, zones: readonly Zone[], on: boolean): Command[] {
    return zones
        .filter((zone) => (zone.stand !== undefined) !== on)
        .map((zone) => ({
            type: 'zone.update',
            levelId,
            zoneId: zone.id,
            changes: { stand: on ? SHELL_STAND : undefined },
        }));
}

/**
 * The Commands that add a stand to each of `zones` that has none, for one undo step; with
 * `furnish` (the Editor's "With furniture", on by default: ADR-0043) each is furnished for its
 * stand too, a counter at an open side and shelves along the closed ones, in place of any
 * furniture it held (the owner, 2026-12-21). Each is furnished seeing the stands and the
 * furniture of those before it, and each with its own variant (`zoneVariant`), so a row of
 * booths mixes shelves and cabinets.
 */
export function addStandCommands(
    doc: AreaformDocument,
    levelId: Id,
    zones: readonly Zone[],
    { furnish }: { furnish: boolean },
): Command[] {
    const added = zones.filter((zone) => !zone.stand);
    const commands = standCommands(levelId, added, true);
    const level = doc.levels.find((l) => l.id === levelId);
    if (!furnish || !level) return commands;
    const ids = new Set(added.map((zone) => zone.id));
    let shown: Level = {
        ...level,
        zones: level.zones.map((zone) =>
            ids.has(zone.id) ? { ...zone, stand: SHELL_STAND } : zone,
        ),
    };
    const withLevel = (next: Level): AreaformDocument => ({
        ...doc,
        levels: doc.levels.map((l) => (l.id === levelId ? next : l)),
    });
    for (const zone of added) {
        const proposal = furnishZone(withLevel(shown), levelId, zone.id, {
            variant: zoneVariant(zone.id),
        });
        if (!proposal) continue;
        commands.push(...furnishCommands(levelId, proposal));
        const gone = new Set(proposal.replaces.map((object) => object.id));
        shown = {
            ...shown,
            objects: [...(shown.objects ?? []).filter((o) => !gone.has(o.id)), ...proposal.objects],
        };
    }
    return commands;
}

/**
 * The stand with the side starting at point `index` of its outline switched: opened when it is
 * closed now, closed when open. A side switched back to what its neighbours make it loses its
 * entry, so only real choices are kept. Null without a stand, or for a side too short to count.
 */
export function toggledStandSide(level: Level, zone: Zone, index: number): ZoneStand | null {
    const stand = zone.stand;
    if (!stand) return null;
    const side = zoneSides(level, zone).find((s) => s.index === index);
    if (!side) return null;
    const usual = side.kind === 'open';
    const open = !(stand.sides?.[index] ?? usual);
    const sides = { ...stand.sides };
    if (open === usual) delete sides[index];
    else sides[index] = open;
    return withStandField(stand, 'sides', Object.keys(sides).length > 0 ? sides : undefined);
}
