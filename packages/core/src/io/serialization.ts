import { withChanges } from '../commands/shared.ts';
import { removedRefs, type ElementRef } from '../elements.ts';
import { checkInvariants, type InvariantError } from '../checks/invariants.ts';
import { isLanguageTag } from '../languages.ts';
import type { AreaformDocument, Id, Level } from '../model.ts';
import {
    CURRENT_SCHEMA_VERSION,
    migrate,
    type DocumentData,
    type MigrationError,
} from './migrations.ts';
import { checkSchemaV1, OPENING_KINDS } from './schema.ts';

export type LoadError =
    | { code: 'invalid-json' }
    | { code: 'not-a-document' }
    | MigrationError
    | { code: 'malformed'; path: string; expected: string }
    | InvariantError;

/**
 * One fix made by `repair`, and the Invariant it fixed: the elements it removed, if any (some fixes
 * drop a setting instead, such as a stand off its Zone).
 */
export interface Repair {
    error: InvariantError;
    removed: ElementRef[];
}

export type LoadResult =
    | {
          ok: true;
          doc: AreaformDocument;
          repairs: Repair[];
          /** The schema version the data was upgraded from, when it was older (ADR-0006). */
          migratedFrom?: number;
      }
    | { ok: false; errors: LoadError[] };

export interface LoadOptions {
    /** Drop elements that break Invariants instead of rejecting the Document. */
    repair?: boolean;
}

/**
 * The address of the current schema version's JSON Schema, which every file `toJSON` writes names
 * in `$schema`. Each version keeps its own address (`v1`, `v2`, …).
 */
export const DOCUMENT_SCHEMA_URL = `https://areaform.app/schema/v${CURRENT_SCHEMA_VERSION}/document.json`;

export interface SaveOptions {
    /** Spaces to indent by, for a file people read; none when absent. */
    indent?: number;
}

/**
 * Writes a Document as JSON, naming its JSON Schema in a leading `$schema`, so editors and
 * validators know the format and a person opening the file sees where it is described.
 */
export function toJSON(doc: AreaformDocument, { indent }: SaveOptions = {}): string {
    const data: Record<string, unknown> = { $schema: DOCUMENT_SCHEMA_URL, ...doc };
    // A `$schema` a host left on the Document must not name another version.
    data.$schema = DOCUMENT_SCHEMA_URL;
    return JSON.stringify(data, null, indent);
}

/** Loads a Document from a JSON string or already-parsed data. Never throws. */
export function fromJSON(input: unknown, options: LoadOptions = {}): LoadResult {
    let data = input;
    if (typeof input === 'string') {
        try {
            data = JSON.parse(input);
        } catch {
            return { ok: false, errors: [{ code: 'invalid-json' }] };
        }
    }
    if (typeof data !== 'object' || data === null || !('schemaVersion' in data)) {
        return { ok: false, errors: [{ code: 'not-a-document' }] };
    }
    // `$schema` describes the file, not the Space: it is dropped here and `toJSON` writes it anew.
    if ('$schema' in data) {
        const document: Record<string, unknown> = { ...data };
        delete document.$schema;
        data = document;
    }
    const migrated = migrate(data as DocumentData);
    if (!migrated.ok) return { ok: false, errors: [migrated.error] };
    // An Opening of a kind added after this version is skipped, not a reason to refuse the plan
    // (ADR-0037): the rest of the building still shows.
    migrated.data = withKnownOpenings(migrated.data);
    const upgraded = migrated.data.schemaVersion !== migrated.from;

    const schemaError = checkSchemaV1(migrated.data);
    if (schemaError) return { ok: false, errors: [{ code: 'malformed', ...schemaError }] };

    let doc = migrated.data as unknown as AreaformDocument;
    const repairs: Repair[] = [];
    for (;;) {
        const errors = checkInvariants(doc);
        if (errors.length === 0) {
            return { ok: true, doc, repairs, ...(upgraded && { migratedFrom: migrated.from }) };
        }
        if (!options.repair) return { ok: false, errors };

        const fix = errors
            .map((error) => ({ error, next: repairOne(doc, error) }))
            .find((attempt) => attempt.next !== null);
        if (!fix?.next) return { ok: false, errors };
        repairs.push({ error: fix.error, removed: removedRefs(doc, fix.next) });
        doc = fix.next;
    }
}

/** Removes whatever breaks this Invariant, or returns null when removal cannot fix it. */
function repairOne(doc: AreaformDocument, error: InvariantError): AreaformDocument | null {
    switch (error.code) {
        case 'duplicate-id':
        case 'degenerate-wall':
        case 'invalid-underlay':
        case 'invalid-viewpoint':
        case 'invalid-object':
        case 'invalid-opening':
            return removeLast(doc, error.id);
        case 'too-few-stops':
            return removeLast(doc, error.id);
        case 'invalid-stand':
            // The booth stays; only its stand goes.
            return {
                ...doc,
                levels: doc.levels.map((level) => ({
                    ...level,
                    zones: level.zones.map((zone) =>
                        zone.id === error.id ? withChanges(zone, { stand: undefined }) : zone,
                    ),
                })),
            };
        case 'invalid-shape':
            // A Level's Outline is the Level itself; dropping a whole Level is too destructive.
            return doc.levels.some((level) => level.id === error.id)
                ? null
                : removeLast(doc, error.id);
        case 'dangling-reference': {
            const connection = doc.connections.find((c) => c.id === error.id);
            if (!connection) return removeLast(doc, error.id);
            return withConnectionStops(doc, error.id, (stops) =>
                stops.filter((stop) => stop.levelId !== error.ref),
            );
        }
        case 'duplicate-stop':
            return withConnectionStops(doc, error.id, (stops) =>
                withoutLast(stops, (stop) => stop.levelId === error.levelId),
            );
        case 'invalid-languages':
            return withValidLanguages(doc);
        case 'invalid-category': {
            // The last category that breaks it goes: a repeat keeps the first with its id.
            const categories = doc.categories ?? [];
            const index = categories.findLastIndex((c) => c.id === error.id);
            if (index < 0) return null;
            const rest = categories.filter((_, i) => i !== index);
            const others: AreaformDocument = { ...doc };
            delete others.categories;
            return rest.length > 0 ? { ...others, categories: rest } : others;
        }
        case 'invalid-accent': {
            // Not a colour: the plan keeps Areaform's own accent.
            const rest: AreaformDocument = { ...doc };
            delete rest.accent;
            return rest;
        }
        case 'invalid-level':
        case 'invalid-grid':
        case 'unknown-language':
        case 'required-text':
        case 'no-levels':
        case 'unknown-level':
        case 'unknown-element':
            return null;
    }
}

/**
 * Keeps the Content Languages that are well formed: other languages with a malformed tag or
 * listed twice are dropped, and the whole list when the default itself is malformed.
 */
function withValidLanguages(doc: AreaformDocument): AreaformDocument {
    const { languages, ...rest } = doc;
    if (!languages || !isLanguageTag(languages.default)) return rest;
    const seen = new Set([languages.default.toLowerCase()]);
    const others = (languages.others ?? []).filter((tag) => {
        const ok = isLanguageTag(tag) && !seen.has(tag.toLowerCase());
        seen.add(tag.toLowerCase());
        return ok;
    });
    return { ...rest, languages: { default: languages.default, ...(others.length && { others }) } };
}

/** Removes the last element (Level, Level element or Connection) with this id. */
function removeLast(doc: AreaformDocument, id: Id): AreaformDocument | null {
    const isTarget = (element: { id: Id }) => element.id === id;
    if (doc.connections.some(isTarget)) {
        return { ...doc, connections: withoutLast(doc.connections, isTarget) };
    }

    const lists = ['wallNodes', 'walls', 'openings', 'zones', 'obstacles', 'underlays'] as const;
    for (let i = doc.levels.length - 1; i >= 0; i--) {
        const level = doc.levels[i]!;
        // A Level's Objects and Viewpoints come after its Elements, as the Invariants claim their
        // ids: the Objects last.
        if (level.objects?.some(isTarget)) {
            const objects = withoutLast(level.objects, isTarget);
            const updated: Level = { ...level, objects };
            if (objects.length === 0) delete updated.objects;
            return { ...doc, levels: doc.levels.map((l, j) => (j === i ? updated : l)) };
        }
        if (level.viewpoints?.some(isTarget)) {
            const updated: Level = {
                ...level,
                viewpoints: withoutLast(level.viewpoints, isTarget),
            };
            return { ...doc, levels: doc.levels.map((l, j) => (j === i ? updated : l)) };
        }
        const list = lists.findLast((name) => level[name].some(isTarget));
        if (list) {
            const updated: Level = {
                ...level,
                [list]: withoutLast<{ id: Id }>(level[list], isTarget),
            };
            return { ...doc, levels: doc.levels.map((l, j) => (j === i ? updated : l)) };
        }
        if (isTarget(level) && doc.levels.filter(isTarget).length > 1) {
            return { ...doc, levels: doc.levels.filter((_, j) => j !== i) };
        }
    }
    return null;
}

function withConnectionStops(
    doc: AreaformDocument,
    connectionId: Id,
    update: (stops: AreaformDocument['connections'][number]['stops']) => typeof stops,
): AreaformDocument {
    return {
        ...doc,
        connections: doc.connections.map((c) =>
            c.id === connectionId ? { ...c, stops: update(c.stops) } : c,
        ),
    };
}

function withoutLast<T>(list: T[], predicate: (item: T) => boolean): T[] {
    const index = list.findLastIndex(predicate);
    return index === -1 ? list : list.filter((_, i) => i !== index);
}

/** The data with every Opening of a kind this version does not know left out. */
function withKnownOpenings(data: DocumentData): DocumentData {
    if (!Array.isArray(data.levels)) return data;
    const unknownKind = (opening: unknown) => {
        const kind = (opening as { kind?: unknown } | null)?.kind;
        return typeof kind === 'string' && !OPENING_KINDS.includes(kind);
    };
    const openingsOf = (level: unknown) => (level as { openings?: unknown } | null)?.openings;
    let changed = false;
    const levels = data.levels.map((level: unknown) => {
        const openings = openingsOf(level);
        if (!Array.isArray(openings) || !openings.some(unknownKind)) return level;
        changed = true;
        return { ...(level as object), openings: openings.filter((o) => !unknownKind(o)) };
    });
    return changed ? { ...data, levels } : data;
}
