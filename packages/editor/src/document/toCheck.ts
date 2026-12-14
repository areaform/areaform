// The To check list: what an assistant (or the local import) flagged for the person to look at,
// kept in `meta.import.flags` by `@areaform/mcp` (Import Flag, CONTEXT.md). `meta` is free-form,
// so this reads it defensively, without depending on that package, and clearing one flag leaves
// every other entry there as it was, whatever it holds.
import {
    refExists,
    type AreaformDocument,
    type ElementRef,
    type SpaceUpdate,
} from '@areaform/core';

/** One Import Flag still to check: its Element (or Level, for the Outline) and the reason. */
export interface ToCheck {
    ref: ElementRef;
    reason: string;
}

const KINDS = new Set<string>([
    'level',
    'connection',
    'stop',
    'wallNode',
    'wall',
    'opening',
    'zone',
    'obstacle',
    'underlay',
    'object',
]);

function importMeta(doc: AreaformDocument): Record<string, unknown> | undefined {
    const value = doc.meta?.['import'];
    return value && typeof value === 'object' ? (value as Record<string, unknown>) : undefined;
}

function rawFlags(doc: AreaformDocument): unknown[] {
    const flags = importMeta(doc)?.['flags'];
    return Array.isArray(flags) ? flags : [];
}

/** The entry as a `ToCheck` when it is shaped like an Import Flag; undefined otherwise. */
function readFlag(flag: unknown): ToCheck | undefined {
    if (!flag || typeof flag !== 'object') return undefined;
    const { ref, reason } = flag as { ref?: unknown; reason?: unknown };
    if (typeof reason !== 'string' || !ref || typeof ref !== 'object') return undefined;
    const { kind, id, levelId } = ref as { kind?: unknown; id?: unknown; levelId?: unknown };
    if (typeof kind !== 'string' || !KINDS.has(kind) || typeof id !== 'string') return undefined;
    if (kind === 'level' || kind === 'connection')
        return { ref: { kind, id } as ElementRef, reason };
    if (typeof levelId !== 'string') return undefined;
    return { ref: { kind, id, levelId } as ElementRef, reason };
}

const sameFlag = (a: ToCheck, b: ToCheck) =>
    a.ref.kind === b.ref.kind && a.ref.id === b.ref.id && a.reason === b.reason;

/** The flags to check, in the order they were made; those on deleted Elements are left out. */
export function toCheck(doc: AreaformDocument): ToCheck[] {
    return rawFlags(doc).flatMap((flag) => {
        const read = readFlag(flag);
        return read && refExists(doc, read.ref) ? [read] : [];
    });
}

/**
 * Clears one flag (its Element and reason) with a `space.update` of `meta.import`, everything else
 * in it kept as it is; undefined when that flag is not there (any more), so a second click on
 * **Done** adds no empty undo step.
 */
export function clearFlag(doc: AreaformDocument, done: ToCheck): SpaceUpdate | undefined {
    const flags = rawFlags(doc);
    const kept = flags.filter((flag) => {
        const read = readFlag(flag);
        return !read || !sameFlag(read, done);
    });
    if (kept.length === flags.length) return undefined;
    return {
        type: 'space.update',
        changes: { meta: { ...doc.meta, import: { ...importMeta(doc), flags: kept } } },
    };
}
