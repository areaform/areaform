import type { Command } from '@areaform/core';
import { iconCollection } from '@areaform/render-2d';
import { OBJECT_TYPES } from '@areaform/objects';

/** Stands for the Level id `create_draft` returns. */
export const LEVEL = '<levelId>';

/**
 * One example of each Command an import uses, with what its fields mean. The agent sees them in
 * `apply_commands`; a test applies them in this order to a new Draft, so they can't drift from
 * the core.
 */
export const COMMAND_EXAMPLES: { note: string; command: Command }[] = [
    {
        note: "The Level's footprint. A ring is [x, y] points in metres, Y up, the first point not repeated; `holes` (rings) are optional.",
        command: {
            type: 'level.setOutline',
            levelId: LEVEL,
            outline: {
                outer: [
                    [0, 0],
                    [30, 0],
                    [30, 20],
                    [0, 20],
                ],
            },
        },
    },
    {
        note: 'A Wall from a to b (points, or { nodeId } of an existing Wall Node), thickness in metres. Walls ending at the same point share a Wall Node; a Wall crossing another splits it.',
        command: {
            type: 'wall.add',
            levelId: LEVEL,
            id: 'wall-south',
            a: [0, 0],
            b: [30, 0],
            thickness: 0.3,
        },
    },
    {
        note: 'Walls along every Outline edge no Wall covers yet.',
        command: { type: 'walls.fromOutline', levelId: LEVEL, thickness: 0.3 },
    },
    {
        note: "An Opening in a Wall. kind: door | entrance | passage | emergency-exit | window. offset: metres along the Wall from its a to the Opening's centre. Doors may add hinge: start | end and swing: left | right. A window stands only on a Wall, is never walked through, and may add sill and top, metres above the floor (0.9 and 2.1 when absent).",
        command: {
            type: 'opening.add',
            levelId: LEVEL,
            opening: {
                id: 'entrance-1',
                kind: 'entrance',
                width: 3,
                host: 'wall',
                wallId: 'wall-south',
                offset: 20,
            },
        },
    },
    {
        note: 'An Opening where no Wall is drawn: position is its centre, angle (radians, CCW from +X) the direction across its width.',
        command: {
            type: 'opening.add',
            levelId: LEVEL,
            opening: {
                id: 'passage-1',
                kind: 'passage',
                width: 2,
                host: 'free',
                position: [15, 10],
                angle: 0,
            },
        },
    },
    {
        note: "A Zone. category: one of the Preset's Zone Categories (create_draft lists them); restricted: true for a walkable area where nothing may be placed (aisles, fire lanes); walkAround: true for a Zone visitors' routes go around, not through (booths, bays; set from the category when it says so); label is shown on the plan.",
        command: {
            type: 'zone.add',
            levelId: LEVEL,
            zone: {
                id: 'booth-A1',
                label: 'A1',
                category: 'booth',
                shape: {
                    outer: [
                        [2, 2],
                        [5, 2],
                        [5, 5],
                        [2, 5],
                    ],
                },
            },
        },
    },
    {
        note: 'Something that blocks movement. kind: column | shaft | void | other.',
        command: {
            type: 'obstacle.add',
            levelId: LEVEL,
            obstacle: {
                id: 'column-1',
                kind: 'column',
                shape: {
                    outer: [
                        [9.7, 9.7],
                        [10.3, 9.7],
                        [10.3, 10.3],
                        [9.7, 10.3],
                    ],
                },
            },
        },
    },
    {
        note: `Furniture or a pot plant standing on the floor, for looks only: it never changes routes. type is one of the built-in catalogue's (width × depth × height, metres, at rotation 0): ${OBJECT_TYPES.map((t) => `${t.id} ${t.footprint[0]}×${t.footprint[1]}×${t.height}`).join(', ')}. position is the centre of its footprint; rotation is degrees counter-clockwise, any angle (kept within 0 to 360, to a tenth): at 0 its front (a desk's knee side, a shelf's open side, a counter's customer side) faces −Y, 90 +X, 180 +Y, 270 −X, so a shelf against a Wall faces away from it; along a slanted Wall, use the Wall's angle. Keep about 1 m clear in front of doors and 1.2 m walkways. object.update moves or turns one, object.delete removes it.`,
        command: {
            type: 'object.add',
            levelId: LEVEL,
            object: { id: 'desk-1', type: 'desk-1.6m', position: [6, 4], rotation: 0 },
        },
    },
    {
        note: "Changes to a Zone's fields (label, category, restricted, walkAround, innerSpace, shape, …); innerSpace: { space, fit? } names another Space shown inside the Zone, such as a shop's own plan in a mall's unit, with fit { x, y, rotation } placing its coordinates in this one (rotation in radians); set it only when the person names that Space. opening.update, obstacle.update and wall.update (thickness) work the same way with their own id field.",
        command: {
            type: 'zone.update',
            levelId: LEVEL,
            zoneId: 'booth-A1',
            changes: { label: 'A2' },
        },
    },
    {
        note: "A Level's fields: name, elevation (metres of its floor above the ground) and height (floor to ceiling in metres; create_space takes the Space Kind's usual one, so set it when the Source gives one: its Walls are drawn that tall in 3D).",
        command: { type: 'level.update', levelId: LEVEL, changes: { height: 3.05 } },
    },
    {
        note: 'The Space Kind: exhibition | office | store | warehouse | cafe | mall | storage | flat. It picks the Zone Categories offered and the Furnish rules; change it when the Space turns out to be another kind than first read. Zones keep their categories.',
        command: { type: 'space.update', changes: { kind: 'office' } },
    },
    {
        note: "The Content Languages the plan's text is in: label and name fields are in the default; others are offered as translations. BCP 47 tags. Set it when the source shows which language its names are in.",
        command: {
            type: 'space.update',
            changes: { languages: { default: 'en', others: ['pl'] } },
        },
    },
    {
        note: `The Space's own Zone Categories, read before the built-in ones: id (what a Zone's category stores), label (its name in the default language; translate it with text.set and a category target), color (#rrggbb, the Zones' fill) and icon (an id from the collection: ${Object.keys(iconCollection).join(', ')}). One with a built-in id (wc, cafe, …) renames or recolours it. Use it when the source names kinds of place the Space Kind does not suggest. The whole list is set at once.`,
        command: {
            type: 'space.update',
            changes: {
                categories: [{ id: 'bakery', label: 'Bakery', color: '#f6e4d4', icon: 'coffee' }],
            },
        },
    },
    {
        note: "The owner's brand colour, #rrggbb: what visitors see on pressed buttons, the route and Objects outside any Zone. Set it only when the person gives one; undefined goes back to Areaform's own.",
        command: { type: 'space.update', changes: { accent: '#c2410c' } },
    },
    {
        note: "One text in one Content Language: target is { kind: 'zone', levelId, zoneId }, { kind: 'level', levelId }, { kind: 'connection', connectionId }, { kind: 'category', categoryId } or { kind: 'space' }. In the default language it sets the label or name itself; an empty text removes a translation.",
        command: {
            type: 'text.set',
            target: { kind: 'zone', levelId: LEVEL, zoneId: 'booth-A1' },
            language: 'pl',
            text: 'Stoisko A2',
        },
    },
    {
        note: "A camera for the 3D view's tour, last in the Level's order (or at index). target is the floor point it looks at; bearing and tilt are degrees: bearing is the compass direction it looks towards (0 north, 90 east), tilt goes from 0 (straight down) to 87 (just above the floor). Get the distance from frame_viewpoint rather than guessing it. viewpoint.update, viewpoint.move (to index) and viewpoint.delete take a viewpointId.",
        command: {
            type: 'viewpoint.add',
            levelId: LEVEL,
            viewpoint: {
                id: 'entrance-view',
                name: 'Entrance',
                target: [5, 1],
                bearing: 0,
                tilt: 55,
                distance: 18,
                flight: 3,
                pause: 2,
            },
        },
    },
    {
        note: 'Deletes; opening.delete, obstacle.delete and wall.delete (which takes its Openings with it) work the same way.',
        command: { type: 'zone.delete', levelId: LEVEL, zoneId: 'booth-A1' },
    },
];

/** The examples as text for a tool description. */
export function commandReference(): string {
    return COMMAND_EXAMPLES.map(
        ({ note, command }) => `- ${command.type}: ${note}\n  ${JSON.stringify(command)}`,
    ).join('\n');
}
