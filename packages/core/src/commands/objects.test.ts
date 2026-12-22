import { describe, expect, it } from 'vitest';
import {
    createEditor,
    createSpace,
    diagnose,
    diff,
    fromJSON,
    MAX_OBJECTS_PER_LEVEL,
    objectFootprint,
    objectFront,
    objectRing,
    objectZone,
    toJSON,
    type Command,
    type Diagnostic,
    type ObjectTypeInfo,
    type PlacedObject,
} from '../index.ts';

/** A 20 × 10 office; Commands are applied in turn and must all be accepted. */
function office(...commands: ((levelId: string) => Command)[]) {
    const editor = createEditor(createSpace({ name: 'Office', kind: 'office', size: [20, 10] }));
    const levelId = editor.getDocument().levels[0]!.id;
    for (const command of commands) {
        const result = editor.exec(command(levelId));
        if (!result.ok) throw new Error(JSON.stringify(result.errors));
    }
    return {
        editor,
        levelId,
        doc: () => editor.getDocument(),
        objects: () => editor.getDocument().levels[0]!.objects,
    };
}

const place =
    (object: Partial<PlacedObject> & { id: string }) =>
    (levelId: string): Command => ({
        type: 'object.add',
        levelId,
        object: { type: 'desk-1.6m', position: [5, 5], rotation: 0, ...object },
    });

const TYPES: Record<string, ObjectTypeInfo> = {
    'desk-1.6m': { footprint: [1.6, 0.8] },
    'shelf-1.2m': { footprint: [1.2, 0.4] },
    'chair-office': { footprint: [0.54, 0.57], tucks: true },
    'plant-pot': { footprint: [0.5, 0.5], group: 'plants' },
    gifts: { footprint: [0.8, 0.45], group: 'seasonal', walkway: true },
    'tree-christmas': { footprint: [1.2, 1.2], group: 'seasonal' },
    'counter-1.6m': { footprint: [1.6, 0.6], stretch: { min: 0.8, max: 4 } },
};
const problems = (doc: ReturnType<ReturnType<typeof office>['doc']>): Diagnostic[] =>
    diagnose(doc, { objectTypes: (type) => TYPES[type] }).filter(
        (d) => d.code.startsWith('object') || d.code === 'too-many-objects',
    );

describe('Object Commands', () => {
    it('places, moves, turns and removes an Object; a Level with none drops the list', () => {
        const { editor, levelId, objects } = office(place({ id: 'D1' }));
        expect(objects()).toEqual([{ id: 'D1', type: 'desk-1.6m', position: [5, 5], rotation: 0 }]);
        editor.exec({
            type: 'object.update',
            levelId,
            objectId: 'D1',
            changes: { position: [6, 5], rotation: 90 },
        });
        expect(objects()![0]).toMatchObject({ position: [6, 5], rotation: 90 });
        editor.exec({ type: 'object.delete', levelId, objectId: 'D1' });
        expect(editor.getDocument().levels[0]).not.toHaveProperty('objects');
        editor.undo();
        expect(objects()).toHaveLength(1);
    });

    it('gives an Object an id when none is given, and rejects one it does not have', () => {
        const { editor, levelId, objects } = office();
        editor.exec({
            type: 'object.add',
            levelId,
            object: { type: 'shelf-1.2m', position: [1, 1], rotation: 180 },
        });
        expect(objects()![0]!.id).toEqual(expect.any(String));
        expect(editor.exec({ type: 'object.delete', levelId, objectId: 'nope' }).ok).toBe(false);
    });

    it('refuses an Object with no Type, a position or rotation off the numbers', () => {
        const { editor, levelId } = office();
        const add = (object: Partial<PlacedObject>) =>
            editor.exec({
                type: 'object.add',
                levelId,
                object: {
                    type: 'desk-1.6m',
                    position: [1, 1],
                    rotation: 0,
                    ...object,
                } as PlacedObject,
            }).ok;
        expect(add({ type: ' ' })).toBe(false);
        expect(add({ position: [Number.NaN, 1] })).toBe(false);
        expect(add({ rotation: Number.NaN })).toBe(false);
        expect(add({ rotation: Number.POSITIVE_INFINITY })).toBe(false);
        // A length of its own (ADR-0044) must be a length; which Types stretch, and how far, is
        // the catalogue's to say.
        expect(add({ length: 0 })).toBe(false);
        expect(add({ length: -1 })).toBe(false);
        expect(add({ length: Number.NaN })).toBe(false);
        expect(add({ length: 2.4 })).toBe(true);
        expect(add({})).toBe(true);
    });

    it('keeps a rotation in degrees within 0 to 360, to a tenth', () => {
        const { editor, levelId, objects } = office(place({ id: 'D1' }));
        const turn = (rotation: number) => {
            editor.exec({ type: 'object.update', levelId, objectId: 'D1', changes: { rotation } });
            return objects()![0]!.rotation;
        };
        expect(turn(67.98)).toBe(68);
        expect(turn(67.24)).toBe(67.2);
        expect(turn(-90)).toBe(270);
        expect(turn(450)).toBe(90);
        expect(turn(359.97)).toBe(0);
        // A saved rotation outside the range is refused on load, as any broken value is.
        const { doc } = office(place({ id: 'D1' }));
        const json = JSON.parse(toJSON(doc()));
        json.levels[0].objects[0].rotation = 360;
        expect(fromJSON(JSON.stringify(json)).ok).toBe(false);
    });

    it('copies Objects with a Level, with new ids', () => {
        const { editor, levelId, doc } = office(place({ id: 'D1' }));
        editor.exec({ type: 'level.duplicate', levelId });
        const copy = doc().levels[1]!.objects!;
        expect(copy).toHaveLength(1);
        expect(copy[0]!.id).not.toBe('D1');
        expect(copy[0]).toMatchObject({ type: 'desk-1.6m', position: [5, 5] });
    });

    it('saves and loads Objects, keeps an unknown Type, and a repair drops a broken Object', () => {
        const { doc } = office(place({ id: 'D1' }), place({ id: 'Q1', type: 'sofa-9m' }));
        const loaded = fromJSON(toJSON(doc()));
        expect(loaded.ok && loaded.doc.levels[0]!.objects!.map((o) => o.type)).toEqual([
            'desk-1.6m',
            'sofa-9m',
        ]);
        const json = JSON.parse(toJSON(doc()));
        json.levels[0].objects[0].rotation = -7;
        expect(fromJSON(JSON.stringify(json)).ok).toBe(false);
        const repaired = fromJSON(JSON.stringify(json), { repair: true });
        expect(repaired.ok && repaired.doc.levels[0]!.objects!.map((o) => o.id)).toEqual(['Q1']);
    });

    it('reports added, changed and removed Objects in a diff', () => {
        const { editor, levelId, doc } = office(place({ id: 'D1' }));
        const before = doc();
        editor.exec({ type: 'object.update', levelId, objectId: 'D1', changes: { rotation: 180 } });
        editor.exec({
            type: 'object.add',
            levelId,
            object: { id: 'D2', type: 'desk-1.6m', position: [9, 5], rotation: 0 },
        });
        const changes = diff(before, doc());
        expect(changes.updated.map((e) => e.ref)).toEqual([{ kind: 'object', id: 'D1', levelId }]);
        expect(changes.added.map((e) => e.ref)).toEqual([{ kind: 'object', id: 'D2', levelId }]);
    });
});

describe('where an Object stands', () => {
    it('turns its footprint by its rotation, front south at 0, then east, north, west', () => {
        const desk: PlacedObject = { id: 'D', type: 'desk-1.6m', position: [5, 5], rotation: 0 };
        expect(objectRing(desk, [1.6, 0.8])).toEqual([
            [4.2, 4.6],
            [5.8, 4.6],
            [5.8, 5.4],
            [4.2, 5.4],
        ]);
        expect(objectRing({ ...desk, rotation: 90 }, [1.6, 0.8])).toEqual([
            [5.4, 4.2],
            [5.4, 5.8],
            [4.6, 5.8],
            [4.6, 4.2],
        ]);
        expect([0, 90, 180, 270].map(objectFront)).toEqual([
            [0, -1],
            [1, 0],
            [0, 1],
            [-1, 0],
        ]);
        const [x, y] = objectFront(45);
        expect([x, y].map((v) => Number(v.toFixed(6)))).toEqual([0.707107, -0.707107]);
        // At 45° the corners lie on the axes through its centre.
        const square = objectRing({ ...desk, rotation: 45 }, [1, 1]);
        expect(square.map(([x]) => Number(x.toFixed(6)))).toEqual([5, 5.707107, 5, 4.292893]);
    });

    it('takes an Object of its own length at that length, within its Type’s range (ADR-0044)', () => {
        const counter: PlacedObject = {
            id: 'C',
            type: 'counter-1.6m',
            position: [5, 5],
            rotation: 90,
            length: 3,
        };
        const stretches: ObjectTypeInfo = { footprint: [1.6, 0.6], stretch: { min: 0.8, max: 4 } };
        expect(objectRing(counter, objectFootprint(counter, stretches))).toEqual([
            [5.3, 3.5],
            [5.3, 6.5],
            [4.7, 6.5],
            [4.7, 3.5],
        ]);
        expect(objectFootprint({ ...counter, length: 9 }, stretches)).toEqual([4, 0.6]);
        // A Type that does not stretch, or one core is not told about, keeps its own length.
        expect(objectFootprint(counter, { footprint: [2, 0.9] })).toEqual([2, 0.9]);
        expect(objectFootprint(counter, undefined)).toEqual([0.6, 0.6]);
    });

    it('reports turned Objects by their own shape, not the box round them', () => {
        // Two 1 m squares turned 45°, side by side on a diagonal: their boxes overlap, they do not.
        const square = (id: string, position: [number, number]) => (levelId: string) =>
            ({
                type: 'object.add',
                levelId,
                object: { id, type: 'square', position, rotation: 45 },
            }) as Command;
        const overlaps = (gap: number) => {
            const { doc } = office(square('A', [5, 5]), square('B', [5 + gap, 5 + gap]));
            return diagnose(doc(), { objectTypes: () => ({ footprint: [1, 1] }) }).filter(
                (d) => d.code === 'object-overlap',
            ).length;
        };
        // Facing edges x + y = ±0.707 from each centre: apart once the step passes 0.707.
        expect(overlaps(0.75)).toBe(0);
        expect(overlaps(0.6)).toBe(1);
    });

    it('stands in the topmost Zone holding its centre', () => {
        const { doc } = office(
            (levelId) => ({
                type: 'zone.add',
                levelId,
                zone: {
                    id: 'Z',
                    shape: {
                        outer: [
                            [0, 0],
                            [10, 0],
                            [10, 10],
                            [0, 10],
                        ],
                    },
                },
            }),
            place({ id: 'D1' }),
        );
        const level = doc().levels[0]!;
        expect(objectZone(level, level.objects![0]!)?.id).toBe('Z');
    });
});

describe('Object Problems', () => {
    it('finds an Object off the floor', () => {
        const { doc } = office(
            place({ id: 'D1', position: [19.5, 5] }),
            place({ id: 'D2', position: [10, 5] }),
        );
        expect(problems(doc())).toEqual([
            {
                code: 'object-off-floor',
                ref: { kind: 'object', id: 'D1', levelId: doc().levels[0]!.id },
            },
        ]);
    });

    it('lets shelves stand end to end and a chair under a desk, but not two desks over each other', () => {
        const { doc } = office(
            place({ id: 'S1', type: 'shelf-1.2m', position: [3, 1] }),
            place({ id: 'S2', type: 'shelf-1.2m', position: [4.2, 1] }),
            place({ id: 'D1', position: [8, 5] }),
            place({ id: 'C1', type: 'chair-office', position: [8, 4.8] }),
            place({ id: 'D2', position: [8.5, 5.2] }),
        );
        expect(
            problems(doc()).map((d) => [d.code, d.ref.id, 'other' in d ? d.other.id : null]),
        ).toEqual([['object-overlap', 'D1', 'D2']]);
    });

    it('measures an Object of its own length by it: a 3 m counter reaches a shelf beside it', () => {
        const { doc } = office(
            place({ id: 'C', type: 'counter-1.6m', position: [5, 2], length: 3 }),
            place({ id: 'S', type: 'shelf-1.2m', position: [6.9, 2] }),
            // A desk's length is its own: a length it does not take is not used.
            place({ id: 'D', position: [5, 7], length: 4 }),
            place({ id: 'S2', type: 'shelf-1.2m', position: [6.9, 7] }),
        );
        expect(problems(doc()).map((d) => [d.code, d.ref.id])).toEqual([['object-overlap', 'C']]);
    });

    it('finds an Object overlapping a Wall, but not one standing against it', () => {
        const { doc } = office(
            (levelId) => ({
                type: 'wall.add',
                levelId,
                id: 'W',
                a: [0, 5],
                b: [20, 5],
                thickness: 0.2,
            }),
            place({ id: 'S1', type: 'shelf-1.2m', position: [3, 5.3] }),
            place({ id: 'S2', type: 'shelf-1.2m', position: [8, 5.1] }),
        );
        const found = problems(doc());
        expect(found.map((d) => d.ref.id)).toEqual(['S2']);
        expect(found[0]).toMatchObject({
            code: 'object-overlap',
            other: { kind: 'wall', id: 'W' },
        });
    });

    it('finds an Object in a Restricted Zone', () => {
        const { doc } = office(
            (levelId) => ({
                type: 'zone.add',
                levelId,
                zone: {
                    id: 'A',
                    restricted: true,
                    shape: {
                        outer: [
                            [0, 0],
                            [20, 0],
                            [20, 2],
                            [0, 2],
                        ],
                    },
                },
            }),
            place({ id: 'D1', position: [5, 1] }),
        );
        expect(problems(doc())[0]).toMatchObject({
            code: 'object-in-restricted',
            other: { kind: 'zone', id: 'A' },
        });
    });

    it('finds an Object in the clear metre on either side of a door, not of a window', () => {
        const wall = (levelId: string): Command => ({
            type: 'wall.add',
            levelId,
            id: 'W',
            a: [10, 0],
            b: [10, 10],
            thickness: 0.2,
        });
        const opening =
            (id: string, kind: 'door' | 'window', offset: number) =>
            (levelId: string): Command => ({
                type: 'opening.add',
                levelId,
                opening: { id, kind, host: 'wall', wallId: 'W', offset, width: 0.9 },
            });
        const { doc } = office(
            wall,
            opening('Door', 'door', 5),
            opening('Win', 'window', 8),
            place({ id: 'Blocks', position: [8.5, 5] }), // 7.7–9.3: into the door's 8.9–11.1
            place({ id: 'Beside', position: [8.5, 3] }), // along the Wall, clear of the door
            place({ id: 'Clear', position: [7.8, 6.6] }), // just over a metre from it, off to the side
            place({ id: 'Window', position: [11.5, 8] }), // in front of the window
            place({ id: 'Chair', type: 'chair-office', position: [10.6, 5.3] }), // the other side
        );
        expect(problems(doc())).toEqual([
            {
                code: 'object-blocks-door',
                ref: { kind: 'object', id: 'Blocks', levelId: doc().levels[0]!.id },
                other: { kind: 'opening', id: 'Door', levelId: doc().levels[0]!.id },
            },
            {
                code: 'object-blocks-door',
                ref: { kind: 'object', id: 'Chair', levelId: doc().levels[0]!.id },
                other: { kind: 'opening', id: 'Door', levelId: doc().levels[0]!.id },
            },
        ]);
    });

    it('finds an Object standing in a walkway, except plants and what a Zone inside holds', () => {
        const zone =
            (id: string, category: string, outer: [number, number][]) =>
            (levelId: string): Command => ({
                type: 'zone.add',
                levelId,
                zone: { id, category, shape: { outer } },
            });
        const { doc } = office(
            zone('Corridor', 'corridor', [
                [0, 0],
                [20, 0],
                [20, 4],
                [0, 4],
            ]),
            zone('Nook', 'reception', [
                [14, 0],
                [20, 0],
                [20, 4],
                [14, 4],
            ]),
            place({ id: 'Desk', position: [5, 2] }),
            place({ id: 'Plant', type: 'plant-pot', position: [9, 2] }),
            // A small holiday piece may stand where people pass; a tree is in the way.
            place({ id: 'Gifts', type: 'gifts', position: [11, 2] }),
            place({ id: 'Tree', type: 'tree-christmas', position: [12.5, 2] }),
            place({ id: 'Desk2', position: [17, 2] }),
            place({ id: 'Room', position: [5, 7] }),
        );
        expect(problems(doc())).toEqual([
            {
                code: 'object-in-walkway',
                ref: { kind: 'object', id: 'Desk', levelId: doc().levels[0]!.id },
                other: { kind: 'zone', id: 'Corridor', levelId: doc().levels[0]!.id },
            },
            {
                code: 'object-in-walkway',
                ref: { kind: 'object', id: 'Tree', levelId: doc().levels[0]!.id },
                other: { kind: 'zone', id: 'Corridor', levelId: doc().levels[0]!.id },
            },
        ]);
    });

    it('draws an unknown Type as a 0.6 m box, and warns past 3,000 Objects on a Level', () => {
        const { doc } = office(place({ id: 'Q1', type: 'sofa-9m', position: [19.75, 5] }));
        expect(problems(doc()).map((d) => d.code)).toEqual(['object-off-floor']);
        const level = doc().levels[0]!;
        const many = Array.from({ length: MAX_OBJECTS_PER_LEVEL + 1 }, (_, i): PlacedObject => ({
            id: `P${i}`,
            type: 'plant',
            position: [0.5 + (i % 30) * 0.6, 0.5 + Math.floor(i / 30) * 0.08],
            rotation: 0,
        }));
        const crowded = { ...doc(), levels: [{ ...level, objects: many }] };
        expect(
            diagnose(crowded, { objectTypes: () => ({ footprint: [0.05, 0.05] }) }).filter(
                (d) => d.code === 'too-many-objects',
            ),
        ).toEqual([
            {
                code: 'too-many-objects',
                ref: { kind: 'level', id: level.id },
                count: MAX_OBJECTS_PER_LEVEL + 1,
            },
        ]);
    });
});
