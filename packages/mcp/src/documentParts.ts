import type { AreaformDocument, Level } from '@areaform/core';
import { DraftError } from './session.ts';

/** The parts of a Level that `get_document` can return on their own. */
export const LEVEL_PARTS = [
    'outline',
    'walls',
    'openings',
    'zones',
    'obstacles',
    'objects',
    'underlays',
    'viewpoints',
] as const;
export type LevelPart = (typeof LEVEL_PARTS)[number];

/** Each part's fields on a Level: `walls` brings the Wall Nodes they join. */
const FIELDS: Record<LevelPart, (keyof Level)[]> = {
    outline: ['outline'],
    walls: ['wallNodes', 'walls'],
    openings: ['openings'],
    zones: ['zones'],
    obstacles: ['obstacles'],
    objects: ['objects'],
    underlays: ['underlays'],
    viewpoints: ['viewpoints'],
};
const ALL_FIELDS = new Set(Object.values(FIELDS).flat());

export interface DocumentPartOptions {
    /** Only this Level, and the Connections that stop on it. */
    levelId?: string | undefined;
    /** Only these parts of each Level; its id, name and other own fields always come. */
    include?: readonly LevelPart[] | undefined;
    /** Per Level its counts and each Zone's id, label and category, and no geometry. */
    summary?: boolean | undefined;
}

/**
 * The Document, or the part of it asked for, so a large plan fits in one tool result: the whole
 * Document when no option is given.
 */
export function documentPart(
    doc: AreaformDocument,
    { levelId, include, summary }: DocumentPartOptions,
): unknown {
    let levels = doc.levels;
    let connections = doc.connections;
    if (levelId !== undefined) {
        levels = doc.levels.filter((l) => l.id === levelId);
        if (levels.length === 0) {
            const known = doc.levels.map((l) => `${l.id} (${l.name})`).join(', ');
            throw new DraftError(`No Level "${levelId}" in the Draft; its Levels are ${known}`);
        }
        connections = doc.connections.filter((c) => c.stops.some((s) => s.levelId === levelId));
    }
    if (summary) {
        return {
            id: doc.id,
            name: doc.name,
            kind: doc.kind,
            levels: levels.map((level) => ({
                id: level.id,
                name: level.name,
                ordinal: level.ordinal,
                counts: {
                    walls: level.walls.length,
                    openings: level.openings.length,
                    zones: level.zones.length,
                    obstacles: level.obstacles.length,
                    objects: level.objects?.length ?? 0,
                    viewpoints: level.viewpoints?.length ?? 0,
                },
                zones: level.zones.map((zone) => ({
                    id: zone.id,
                    ...(zone.label !== undefined && { label: zone.label }),
                    ...(zone.category !== undefined && { category: zone.category }),
                })),
            })),
            connections: connections.map((c) => ({
                id: c.id,
                kind: c.kind,
                ...(c.name !== undefined && { name: c.name }),
                levels: c.stops.map((s) => s.levelId),
            })),
        };
    }
    if (include !== undefined) {
        const keep = new Set(include.flatMap((part) => FIELDS[part]));
        levels = levels.map(
            (level) =>
                Object.fromEntries(
                    Object.entries(level).filter(
                        ([key]) =>
                            !ALL_FIELDS.has(key as keyof Level) || keep.has(key as keyof Level),
                    ),
                ) as unknown as Level,
        );
    }
    return levelId === undefined && include === undefined ? doc : { ...doc, levels, connections };
}
