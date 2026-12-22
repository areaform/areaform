import { normalizeShape, pointOnSegment, samePoint } from '../geometry/geometry.ts';
import { newId } from '../ids.ts';
import type { AreaformDocument, Id, Ring, StandSides, Zone, ZoneStand } from '../model.ts';
import {
    addElement,
    deleteElement,
    updateElement,
    withChanges,
    type Changes,
    type Input,
} from './shared.ts';

export interface ZoneAdd {
    type: 'zone.add';
    levelId: Id;
    zone: Input<Zone>;
}

export type ZoneChanges = Changes<Zone>;

export interface ZoneUpdate {
    type: 'zone.update';
    levelId: Id;
    zoneId: Id;
    changes: ZoneChanges;
}

export interface ZoneDelete {
    type: 'zone.delete';
    levelId: Id;
    zoneId: Id;
}

export type ZoneCommand = ZoneAdd | ZoneUpdate | ZoneDelete;

export function applyZoneCommand(doc: AreaformDocument, command: ZoneCommand): AreaformDocument {
    switch (command.type) {
        case 'zone.add': {
            const shape = normalizeShape(command.zone.shape);
            const zone = { ...command.zone, id: command.zone.id ?? newId(), shape };
            // Sides given with an outline the wrong way round name its sides as given.
            if (zone.stand?.sides && shape.outer !== command.zone.shape.outer)
                zone.stand = withSides(
                    zone.stand,
                    reversedSides(zone.stand.sides, shape.outer.length),
                );
            return addElement(doc, command.levelId, 'zones', zone);
        }
        case 'zone.update': {
            const { changes } = command;
            const shape = changes.shape && normalizeShape(changes.shape);
            const reversed = !!shape && shape.outer !== changes.shape!.outer;
            const normalized = shape ? { ...changes, shape } : changes;
            return updateElement(doc, command.levelId, 'zones', command.zoneId, (zone) => {
                const next = withChanges(zone, normalized);
                let sides: StandSides | undefined;
                if ('stand' in changes) {
                    // Named on the outline as the Command gives it, which may be stored reversed.
                    sides = changes.stand?.sides;
                    if (sides && reversed) sides = reversedSides(sides, next.shape.outer.length);
                } else if (shape && zone.stand?.sides) {
                    // A new outline, the stand left as it was: its hand-set sides follow theirs,
                    // both outlines as stored (counter-clockwise).
                    sides = carrySides(zone.shape.outer, next.shape.outer, zone.stand.sides);
                } else return next;
                if (next.stand) next.stand = withSides(next.stand, sides);
                return next;
            });
        }
        case 'zone.delete':
            return deleteElement(doc, command.levelId, 'zones', command.zoneId);
    }
}

function omitSides(stand: ZoneStand): Omit<ZoneStand, 'sides'> {
    const copy = { ...stand };
    delete copy.sides;
    return copy;
}

function withSides(stand: ZoneStand, sides: StandSides | undefined): ZoneStand {
    return sides ? { ...stand, sides } : omitSides(stand);
}

/**
 * A stand's hand-set sides, moved from the outline `before` to `after` (ADR-0043): each goes to
 * the same side; to every piece of it when it was split; to the side it became part of when
 * two were joined; else, when only points moved, to the side with its index. One that cannot be
 * found is dropped, and the side is worked out from its neighbours again.
 */
function carrySides(before: Ring, after: Ring, sides: StandSides): StandSides | undefined {
    const carried: StandSides = {};
    const set = (index: number, open: boolean) => {
        if (!(index in carried)) carried[index] = open;
    };
    const side = (ring: Ring, i: number) => [ring[i]!, ring[(i + 1) % ring.length]!] as const;
    for (const [key, open] of Object.entries(sides)) {
        const i = Number(key);
        if (!before[i]) continue;
        const [a, b] = side(before, i);
        const same = after.findIndex((_, k) => {
            const [p, q] = side(after, k);
            return (samePoint(p, a) && samePoint(q, b)) || (samePoint(p, b) && samePoint(q, a));
        });
        if (same >= 0) {
            set(same, open);
            continue;
        }
        const pieces = after.flatMap((_, k) => {
            const [p, q] = side(after, k);
            return pointOnSegment(p, a, b) && pointOnSegment(q, a, b) ? [k] : [];
        });
        if (pieces.length > 0) {
            for (const k of pieces) set(k, open);
            continue;
        }
        const joined = after.findIndex((_, k) => {
            const [p, q] = side(after, k);
            return pointOnSegment(a, p, q) && pointOnSegment(b, p, q);
        });
        if (joined >= 0) set(joined, open);
        else if (before.length === after.length) set(i, open);
    }
    return Object.keys(carried).length > 0 ? carried : undefined;
}

/**
 * Sides named on a ring of `points` points, named on the same ring the other way round: the side
 * from point i to i + 1 runs from point n − 2 − i of the reversed ring.
 */
function reversedSides(sides: StandSides, points: number): StandSides {
    return Object.fromEntries(
        Object.entries(sides).map(([key, open]) => {
            const i = Number(key);
            // One that names no side is kept as it is, for the Invariants to refuse.
            const valid = String(i) === key && Number.isInteger(i) && i >= 0 && i < points;
            return [valid ? (2 * points - 2 - i) % points : key, open];
        }),
    );
}
