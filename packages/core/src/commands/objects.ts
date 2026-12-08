import { newId } from '../ids.ts';
import type { AreaformDocument, Id, Level, PlacedObject } from '../model.ts';
import { normalRotation } from '../geometry/objects.ts';
import { requireElement, updateLevel, withChanges, type Changes, type Input } from './shared.ts';

/** Places an Object on a Level's floor (ADR-0040). */
export interface ObjectAdd {
    type: 'object.add';
    levelId: Id;
    object: Input<PlacedObject>;
}

/** Moves, turns or retypes an Object. */
export interface ObjectUpdate {
    type: 'object.update';
    levelId: Id;
    objectId: Id;
    changes: Changes<PlacedObject>;
}

/** Removes an Object. */
export interface ObjectDelete {
    type: 'object.delete';
    levelId: Id;
    objectId: Id;
}

export type ObjectCommand = ObjectAdd | ObjectUpdate | ObjectDelete;

/** Applies an `object.*` Command; a Level left with no Objects drops the list. */
export function applyObjectCommand(
    doc: AreaformDocument,
    command: ObjectCommand,
): AreaformDocument {
    switch (command.type) {
        case 'object.add': {
            const object = {
                ...command.object,
                id: command.object.id ?? newId(),
                ...rotated(command.object.rotation),
            };
            return withObjects(doc, command.levelId, (list) => [...list, object]);
        }
        case 'object.update':
            return withObjects(doc, command.levelId, (list) => {
                requireElement(list, command.objectId);
                return list.map((o) =>
                    o.id === command.objectId
                        ? withChanges(o, {
                              ...command.changes,
                              ...rotated(command.changes.rotation),
                          })
                        : o,
                );
            });
        case 'object.delete':
            return withObjects(doc, command.levelId, (list) => {
                requireElement(list, command.objectId);
                return list.filter((o) => o.id !== command.objectId);
            });
    }
}

/**
 * A rotation given to a Command, kept as stored: any finite angle in degrees (−90, 450, 67.98) is
 * brought within 0 to 360 and to a tenth. Anything else is left for the Invariants to refuse.
 */
const rotated = (rotation: number | undefined) =>
    typeof rotation === 'number' && Number.isFinite(rotation)
        ? { rotation: normalRotation(rotation) }
        : {};

function withObjects(
    doc: AreaformDocument,
    levelId: Id,
    update: (list: PlacedObject[]) => PlacedObject[],
): AreaformDocument {
    return updateLevel(doc, levelId, (level): Level => {
        const list = level.objects ?? [];
        const objects = update(list);
        if (objects === list) return level;
        if (objects.length > 0) return { ...level, objects };
        const rest: Level = { ...level };
        delete rest.objects;
        return rest;
    });
}
