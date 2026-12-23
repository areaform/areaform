// Furnish (ADR-0040, update 2026-12-09): a proposal of Objects for one Zone, from fixed rules per
// Zone Category, never AI, so the same Zone, direction and variant always give the same layout.
// Rows run along the Zone's longest side, a shop's in from its front, unless a direction is given
// (the Editor's edge pick).
// Every Object proposed is checked as the Problems check it: on the floor and inside the Zone,
// clear of Walls, Stops, doors, open sides, Zones inside this one and each other.
import {
    boundingBox,
    DOOR_CLEAR,
    doorClearArea,
    rectangle,
    locateInShape,
    newId,
    normalRotation,
    objectRing,
    presetFor,
    ringCentre,
    ringsOverlap,
    ringWithinShape,
    signedArea,
    STAND_DEPTH,
    standSides,
    WALKWAY_CATEGORIES,
    wallSegments,
    zoneSides,
    type AreaformDocument,
    type Category,
    type Command,
    type Id,
    type Level,
    type PlacedObject,
    type Ring,
    type Vec2,
    type Zone,
    type ZoneSide,
} from '@areaform/core';
import { footprintOf, objectType, UNKNOWN_SIZE } from './catalogue.ts';

/** What a Furnish rule fills a Zone with. */
export type FurnishRule =
    | 'open-space'
    | 'private-office'
    | 'meeting-room'
    | 'kitchen'
    | 'reception'
    | 'shop'
    | 'checkout'
    | 'cafe-table'
    | 'dining'
    | 'bar'
    | 'booth'
    | 'lounge'
    | 'plants';

export interface FurnishOptions {
    /**
     * The direction the rows run along, radians CCW from +X. When absent, the Zone's longest side;
     * a shop's rows run in from its front.
     */
    direction?: number;
    /** Which mix of each rule's variants (Shuffle): any whole number; 0 when absent. */
    variant?: number;
    /**
     * How an open space seats people: `groups` (the default) in groups 2.4 m apart along the rows
     * and 1.6 m across, with pairs and single desks where they leave room; `pairs` in pairs and
     * single desks only, from one side, which seats more in a small room. The person chooses:
     * an assistant asks when the groups seat few (decided 2026-12-14).
     */
    desks?: 'groups' | 'pairs';
}

export interface FurnishProposal {
    rule: FurnishRule;
    /** The Objects proposed, with new ids. */
    objects: PlacedObject[];
    /** The Objects already in the Zone that Apply would replace (the Zone's own, see `zoneObjects`). */
    replaces: PlacedObject[];
}

/** Walkways at least this wide stay between rows and in front of Objects, metres. */
export const AISLE = 1.2;
/**
 * How far in from a closed side of a stand (ADR-0043) furniture keeps, metres: the stand's posts
 * and panels (core's `STAND_DEPTH`) and a little room.
 */
export const STAND_INSET = STAND_DEPTH + 0.02;
/** How far out from a stand's open side Furnish looks for the other side of the aisle, metres. */
const AISLE_LOOK = 10;
/** The step it looks in, metres; aisles closer in width than this count as as wide. */
const AISLE_STEP = 0.25;
/**
 * How deep in front of a shelf, cabinet or counter nothing already placed may stand, metres: a
 * door opened and a hand. Things placed after it keep the whole walkway clear (`clearInFront`).
 */
const USE_CLEAR = 0.6;
/** How far along a stand's side panel from its back end a plant may stand, metres. */
const SIDE_PLANT_REACH = 1.5;
/** What a stand gets at its front besides the counter (ADR-0043). */
const STAND_EXTRAS = ['display-column', 'brochure-rack'];
/**
 * How wide a way into a stand stays along its front, metres: a door leaf's width. Less than a
 * door's clear area (`DOOR_CLEAR`, 1 m): it is how staff and a visitor or two step in beside the
 * counter, and on a 3 m stand, the usual size, a 0.9 m way left no room for a brochure rack.
 */
const WAY_IN = 0.8;
/**
 * The most of a stand's front its counter takes (ADR-0044): a longer one reads as a wall between
 * the visitor and the stand.
 */
const COUNTER_SHARE = 0.6;
/** From one chair to the next along a meeting table, metres; a table is whole chairs long. */
const CHAIR_PITCH = 0.8;
/** How far from a stand's corner along its front its column or rack stands: clear of the post. */
const CORNER_INSET = STAND_DEPTH + 0.01;
/** How far from the ends of a booth's front its counter keeps, metres. */
const COUNTER_END = 0.1;
/** How far back from a booth's front its counter stands, metres: room for the customer side. */
const COUNTER_SET_BACK = 0.3;
/** How far back from a stand's front its column and rack stand, metres: in line, not out. */
const EXTRAS_SET_BACK = 0.15;
/** Between groups of desks in an open space, along the rows and across them, metres. */
const OPEN_SPACE_GAPS = [2.4, 1.6] as const;
/** A kitchen this big, square metres, gets a table with chairs besides its counters. */
const KITCHEN_TABLE_AREA = 10;
/** From this many m² a Zone's corners may get a tall plant in place of a pot plant (owner, 2026-12-19). */
const TALL_PLANT_AREA = 40;
/** The step the open space's fill sweeps the Zone in, metres. */
const FILL_STEP = 0.2;
/** From one bar stool to the next along a counter, metres. */
const STOOL_PITCH = 0.8;
/**
 * Kept clear inside a door and inside an open side of the Zone, metres. Core's rule since
 * 2026-12-13; still exported from here, as `@areaform/objects` always has.
 */
export { DOOR_CLEAR };

/** Between a shop's rows of island shelves, where its Zone is wide enough for it, metres. */
const SHOP_AISLE = 2;
/** A shop at least this deep from its front has a display strip there, metres. */
const STRIP_FROM = 8;
/** The deepest thing on the display strip, metres: a table or a pallet. */
const STRIP_ITEM = 0.8;
/**
 * How deep the display strip is, metres: a tenth of the shop's depth, within these. The least is a
 * table and a walkway behind it.
 */
const STRIP_DEPTH = [STRIP_ITEM + AISLE, 3] as const;
/**
 * A shop's front up to this long has its promo stand in the corner, beside the Wall, metres: a
 * quarter of the way along, it would leave no room for a table with a walkway at both its ends.
 */
const PROMO_ASIDE = 12;
/** From this many rows of tables a clothes shop has rails among them. */
const MIXED_ROWS = 3;
/** What Shuffle leaves between two things on the display strip, metres. */
const STRIP_GAPS = [AISLE, 1.6, 2, 2.4];
/** How many of the things on a display strip are pallets, where there are any. */
const PALLET_SHARE = 0.4;
/** The shelves that have a twin with other goods on it, so that a long run does not repeat. */
const OTHER_GOODS: Readonly<Record<string, string>> = {
    'shelf-tall-1.2m': 'shelf-tall-alt-1.2m',
    'shelf-island-1.2m': 'shelf-island-alt-1.2m',
};
/** The longest row of island shelves before a cross aisle (`SHOP_AISLE`) cuts it, metres. */
const ROW_LENGTH = 12;
/** Past each end of a door the display strip keeps clear, metres, as the door clear area does. */
const DOOR_SIDE = 0.2;
/** Left over in the narrowest aisles for the shelves' own clearances, metres. */
const AISLE_SLACK = 0.02;
/** The least cosine between a side's normal and a direction for the side to face that way: 45°. */
const FACING = 0.7;
/** How far in from the Zone's edge a side still counts as at that edge, metres. */
const EDGE_REACH = 0.5;

const SHOP_CATEGORIES = new Set([
    'department',
    'anchor',
    'supermarket',
    'books',
    'pharmacy',
    'shoes',
    'electronics',
    'home',
    'optics',
    'sports',
    'fashion',
    'kids',
]);
const RAIL_CATEGORIES = new Set(['fashion', 'kids']);
/**
 * Shops with no pallet of boxes at their front: small, fine ones, and a `unit`, whose trade nobody
 * gave (the owner, 2026-12-23).
 */
const NO_PALLETS = new Set([...RAIL_CATEGORIES, 'books', 'pharmacy', 'optics', 'shoes', 'unit']);

/**
 * The rule a Zone gets in a Space of `kind`, or undefined when Furnish has none for it. `own` are
 * the Space's own Categories (ADR-0018): in a store, one that the store's Preset does not have is a
 * department, "Kitchen" and "Bathroom" too; one with a walkway's id stays a walkway.
 */
export function furnishRule(
    kind: string,
    category: string | undefined,
    own: readonly Category[] = [],
): FurnishRule | undefined {
    if (!category) return undefined;
    if (
        kind === 'store' &&
        own.some((c) => c.id === category) &&
        !presetFor(kind).categories.some((c) => c.id === category) &&
        !WALKWAY_CATEGORIES.has(category)
    )
        return 'shop';
    if (SHOP_CATEGORIES.has(category)) return 'shop';
    if (category === 'unit') return kind === 'mall' ? 'shop' : undefined;
    switch (category) {
        case 'open-space':
            return 'open-space';
        case 'room':
            return kind === 'office' ? 'private-office' : undefined;
        case 'office':
            return 'private-office';
        case 'meeting-room':
            return 'meeting-room';
        case 'kitchen':
            return 'kitchen';
        case 'reception':
            return 'reception';
        case 'checkout':
            return 'checkout';
        case 'table':
            return 'cafe-table';
        case 'dining-room':
        case 'terrace':
        case 'restaurant':
        case 'cafe':
        case 'food-court':
            return 'dining';
        case 'bar':
            return 'bar';
        case 'booth':
        case 'sponsor':
            return 'booth';
        case 'lounge':
            return 'lounge';
        case 'corridor':
        case 'entrance':
        case 'mall':
        case 'walkway':
        case 'hall':
            return 'plants';
        default:
            return undefined;
    }
}

/**
 * The Objects that belong to a Zone: those whose centre is in it and in no smaller Zone, so a
 * booth's desk inside a hall is the booth's, not the hall's. What Furnish replaces.
 */
export function zoneObjects(level: Level, zoneId: Id): PlacedObject[] {
    const zone = level.zones.find((z) => z.id === zoneId);
    if (!zone) return [];
    const area = shapeArea(zone.shape);
    return (level.objects ?? []).filter((object) => {
        if (locateInShape(object.position, zone.shape) === 'outside') return false;
        return !level.zones.some(
            (other) =>
                other.id !== zoneId &&
                shapeArea(other.shape) < area * (1 - 1e-9) &&
                locateInShape(object.position, other.shape) !== 'outside',
        );
    });
}

/** The Zone's longest side as a direction, radians CCW from +X. */
export function longestSide(zone: Zone): number {
    const ring = zone.shape.outer;
    let best = 0;
    let angle = 0;
    ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length]!;
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const side = Math.atan2(b[1] - a[1], b[0] - a[0]);
        // Sides about as long as each other (a round table drawn as an octagon): the one nearest
        // the plan's own axes, so a round Zone is furnished square to the page.
        const square = (t: number) => Math.abs(Math.sin(2 * t));
        if (length > best * 1.02 || (length > best * 0.98 && square(side) < square(angle) - 1e-6)) {
            best = Math.max(best, length);
            angle = side;
        }
    });
    return angle;
}

/** The two ends of a ring's side, by its index: side `i` runs from point `i` to the next. */
export function ringSide(ring: Ring, side: number): [Vec2, Vec2] {
    return [ring[side % ring.length]!, ring[(side + 1) % ring.length]!];
}

/** The direction along a side of the Zone's outline, by its index: what the edge pick sets. */
export function sideDirection(zone: Zone, side: number): number {
    const [a, b] = ringSide(zone.shape.outer, side);
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
}

/** A proposal for the Zone, or undefined when its Category has no rule or it is missing. */
export function furnishZone(
    doc: AreaformDocument,
    levelId: Id,
    zoneId: Id,
    options: FurnishOptions = {},
): FurnishProposal | undefined {
    const level = doc.levels.find((l) => l.id === levelId);
    const zone = level?.zones.find((z) => z.id === zoneId);
    // Nothing may be placed in a Restricted Zone, so Furnish has nothing for one.
    if (!level || !zone || zone.restricted) return undefined;
    const rule = furnishRule(doc.kind, zone.category, doc.categories);
    if (!rule) return undefined;
    const layout = new Layout(doc, level, zone, options);
    RULES[rule](layout, zone, options);
    return { rule, objects: layout.placed, replaces: zoneObjects(level, zoneId) };
}

/**
 * Every Zone of a plan furnished that Furnish has a rule for and that holds no Objects of its own
 * yet, smallest first (a café's tables before the room round them), each seeing the ones before
 * it. The new Objects are numbered after their Zone (`<zoneId>-1`, `-2`…), so furnishing the same
 * plan again gives the same ids: what the demo plans' scripts write. `skip` leaves Zones out.
 */
export function furnishPlan(
    doc: AreaformDocument,
    { skip }: { skip?: (zone: Zone, level: Level) => boolean } = {},
): AreaformDocument {
    const levels = doc.levels.map((level) => ({ ...level, objects: [...(level.objects ?? [])] }));
    const next: AreaformDocument = { ...doc, levels };
    for (const level of levels) {
        const zones = [...level.zones].sort((a, b) => shapeArea(a.shape) - shapeArea(b.shape));
        for (const zone of zones) {
            if (skip?.(zone, level)) continue;
            const proposal = furnishZone(next, level.id, zone.id);
            if (!proposal || proposal.replaces.length > 0) continue;
            proposal.objects.forEach((object, i) =>
                level.objects.push({ ...object, id: `${zone.id}-${i + 1}` }),
            );
        }
        if (level.objects.length === 0) delete (level as Partial<Level>).objects;
    }
    return next;
}

/** The Commands that apply a proposal: the old Objects deleted, the new ones added. */
export function furnishCommands(levelId: Id, proposal: FurnishProposal): Command[] {
    return [
        ...proposal.replaces.map((object): Command => ({
            type: 'object.delete',
            levelId,
            objectId: object.id,
        })),
        ...proposal.objects.map((object): Command => ({ type: 'object.add', levelId, object })),
    ];
}

// ——— The layout: a frame along the rows, the Zone's sides, what must stay clear ———

/** An Object Furnish means to place: its Type, centre and the way its front faces. */
type Placing = {
    type: string;
    /** Its own length, metres, for a Type that stretches (ADR-0044). */
    length?: number;
    at: Vec2;
    front: Vec2;
    exempt?: boolean;
    /** How deep in front of it must be free of what stands there already, metres: to use it. */
    use?: number;
};
type Box = { x0: number; x1: number; y0: number; y1: number };

/** Each ring's bounding box, worked out once: `fits` checks a ring against hundreds. */
const boxes = new WeakMap<Ring, ReturnType<typeof boundingBox>>();
function boxOf(ring: Ring) {
    let box = boxes.get(ring);
    if (!box) boxes.set(ring, (box = boundingBox(ring)));
    return box;
}
const boxesMeet = (a: ReturnType<typeof boundingBox>, b: ReturnType<typeof boundingBox>) =>
    a.minX <= b.maxX && b.minX <= a.maxX && a.minY <= b.maxY && b.minY <= a.maxY;

const add = (p: Vec2, q: Vec2): Vec2 => [p[0] + q[0], p[1] + q[1]];
const scale = (p: Vec2, k: number): Vec2 => [p[0] * k, p[1] * k];
const dot = (p: Vec2, q: Vec2) => p[0] * q[0] + p[1] * q[1];
const shapeArea = (ring: Ring | Zone['shape']): number =>
    Math.abs(signedArea(Array.isArray(ring) ? ring : ring.outer));

/** The rotation that turns an Object's front to face `front` (rotation 0 faces −Y). */
const rotationFacing = (front: Vec2): number =>
    normalRotation((Math.atan2(front[0], -front[1]) * 180) / Math.PI);

const footprint = (type: string): [number, number] =>
    objectType(type)?.footprint ?? UNKNOWN_SIZE.footprint;

/** `item`'s length to store: none when it is the Type's own, so such an Object stays as before. */
const ownLength = ({ type, length }: Placing): { length?: number } =>
    length === undefined || Math.abs(length - footprint(type)[0]) < 1e-6 ? {} : { length };

/** The Object `item` would be, its id given when it is kept. */
const objectOf = (item: Placing): PlacedObject => ({
    id: '',
    type: item.type,
    position: item.at,
    rotation: rotationFacing(item.front),
    ...ownLength(item),
});

/** `metres` down to a whole tenth, as furniture is made. */
const tenths = (metres: number) => Math.floor(metres * 10 + 1e-6) / 10;

/**
 * A variant of a Zone's own, from its id, for furnishing many Zones at once: each keeps its
 * layout whatever else is furnished with it, and a row of booths is not one layout over and over.
 */
export function zoneVariant(zoneId: string): number {
    let hash = 0x811c9dc5;
    for (let i = 0; i < zoneId.length; i++) hash = Math.imul(hash ^ zoneId.charCodeAt(i), 16777619);
    return (hash >>> 0) % 1000;
}

/** A small seeded random source: the same variant always gives the same choices. */
function random(seed: number): () => number {
    let s = (seed * 2654435761) >>> 0 || 1;
    return () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

class Layout {
    readonly placed: PlacedObject[] = [];
    readonly sides: ZoneSide[];
    /** Along the rows and across them, unit. */
    u!: Vec2;
    v!: Vec2;
    readonly centre: Vec2;
    readonly area: number;
    readonly pick: () => number;
    private readonly rings: { ring: Ring; tucks: boolean }[] = [];
    private readonly blocked: Ring[] = [];
    private readonly openStrips: Ring[] = [];
    private readonly keepOut: Ring[] = [];
    private restricted: Zone[] = [];
    /**
     * What ends a walkway beyond an open side: the Walls' footprints (`blocked` holds Stops
     * and Zones inside this one too) and every other Zone not a Walkway Zone, Restricted ones
     * included (a staff room across the aisle is no aisle).
     */
    private readonly walls: Ring[] = [];
    private readonly acrossAisle: Zone[];

    private readonly level: Level;
    private readonly zone: Zone;

    constructor(doc: AreaformDocument, level: Level, zone: Zone, options: FurnishOptions) {
        this.level = level;
        this.zone = zone;
        const angle = options.direction ?? longestSide(zone);
        this.turn([Math.cos(angle), Math.sin(angle)]);
        this.pick = random(options.variant ?? 0);
        this.area = shapeArea(zone.shape);
        this.centre = ringCentre(zone.shape.outer);
        this.restricted = level.zones.filter((z) => z.restricted && z.id !== zone.id);
        // Objects that stay (a neighbour's, a nested Zone's): what is proposed must not overlap them.
        const replaced = new Set(zoneObjects(level, zone.id).map((o) => o.id));
        // Only those near the Zone: a furnished mall holds thousands.
        const near = boundingBox(zone.shape.outer);
        for (const object of level.objects ?? []) {
            if (replaced.has(object.id)) continue;
            const ring = objectRing(object, footprintOf(object), 0.01);
            const box = boundingBox(ring);
            if (box.maxX < near.minX || box.minX > near.maxX) continue;
            if (box.maxY < near.minY || box.minY > near.maxY) continue;
            this.rings.push({ ring, tucks: objectType(object.type)?.tucks === true });
        }

        for (const wall of wallSegments(level)) {
            const length = Math.hypot(wall.b[0] - wall.a[0], wall.b[1] - wall.a[1]);
            if (length < 1e-6) continue;
            const along: Vec2 = [
                (wall.b[0] - wall.a[0]) / length,
                (wall.b[1] - wall.a[1]) / length,
            ];
            const ring = rectangle(scale(add(wall.a, wall.b), 0.5), along, length, wall.thickness);
            this.blocked.push(ring);
            this.walls.push(ring);
        }
        for (const connection of doc.connections)
            for (const stop of connection.stops)
                if (stop.levelId === level.id) this.blocked.push(stop.shape.outer);
        // Zones inside this one (the café's tables in its dining room) keep their own Objects.
        for (const other of level.zones)
            if (
                other.id !== zone.id &&
                shapeArea(other.shape) < this.area &&
                locateInShape(ringCentre(other.shape.outer), zone.shape) === 'inside'
            )
                this.blocked.push(other.shape.outer);

        this.sides = zone.stand ? sidesOfStand(level, zone) : zoneSides(level, zone);
        this.acrossAisle = level.zones.filter(
            (z) => z.id !== zone.id && !WALKWAY_CATEGORIES.has(z.category ?? ''),
        );
        // The same clear area the Problems check (core's `doorClearArea`).
        for (const opening of level.openings) {
            const clear = doorClearArea(level, opening);
            if (clear) this.blocked.push(clear);
        }
        for (const side of this.sides)
            if (side.kind === 'open')
                this.openStrips.push(
                    rectangle(
                        add(scale(add(side.a, side.b), 0.5), scale(side.inward, DOOR_CLEAR / 2)),
                        side.along,
                        side.length,
                        DOOR_CLEAR,
                    ),
                );
    }

    /**
     * Keeps only `side` clear (when it is open), and no other open side; those then count as a
     * neighbour's, but a stand's (ADR-0043) stay open, to the aisle.
     */
    keepClearOnly(side: ZoneSide | undefined) {
        this.openStrips.length = 0;
        if (side?.kind === 'open')
            this.openStrips.push(
                rectangle(
                    add(scale(add(side.a, side.b), 0.5), scale(side.inward, DOOR_CLEAR / 2)),
                    side.along,
                    side.length,
                    DOOR_CLEAR,
                ),
            );
        if (this.stand) return;
        for (const s of this.sides) if (s.kind === 'open' && s !== side) s.kind = 'neighbour';
    }

    /** The Object `item` would be, if it fits: inside the Zone and clear of everything. */
    fits(item: Placing, others: { ring: Ring; tucks: boolean }[] = []): PlacedObject | undefined {
        const object = objectOf(item);
        const size = footprintOf(item);
        const ring = objectRing(object, size, 0.01);
        if (!ringWithinShape(ring, this.zone.shape)) return undefined;
        if (!ringWithinShape(ring, this.level.outline)) return undefined;
        const box = boxOf(ring);
        const hits = (other: Ring) => boxesMeet(box, boxOf(other)) && ringsOverlap(ring, other);
        if (this.blocked.some(hits)) return undefined;
        if (
            this.restricted.some(
                (z) => hits(z.shape.outer) || locateInShape(item.at, z.shape) !== 'outside',
            )
        )
            return undefined;
        if (!item.exempt && this.openStrips.some(hits)) return undefined;
        // A walkway kept clear in front of shelves and counters is kept clear of chairs too.
        if (this.keepOut.some(hits)) return undefined;
        const tucks = objectType(item.type)?.tucks === true;
        for (const other of [...this.rings, ...others])
            if (!tucks && !other.tucks && hits(other.ring)) return undefined;
        if (item.use && this.frontBlocked(item, item.use, [...this.rings, ...others]))
            return undefined;
        return object;
    }

    /** Whether something already placed stands within `depth` in front of `item`. */
    private frontBlocked(item: Placing, depth: number, rings: { ring: Ring; tucks: boolean }[]) {
        const [w, d] = footprintOf(item);
        const along: Vec2 = [-item.front[1], item.front[0]];
        const centre = add(item.at, scale(item.front, d / 2 + depth / 2));
        // A little narrower than the Object, so its neighbours in a run don't count.
        const strip = rectangle(centre, along, w - 0.04, depth);
        const box = boxOf(strip);
        return rings.some(
            (other) =>
                !other.tucks &&
                boxesMeet(box, boxOf(other.ring)) &&
                ringsOverlap(strip, other.ring),
        );
    }

    /** Places every item, or none of them (a desk without its chair is no use). */
    group(items: Placing[]): boolean {
        const fitted: PlacedObject[] = [];
        const rings: { ring: Ring; tucks: boolean }[] = [];
        for (const item of items) {
            const object = this.fits(item, rings);
            if (!object) return false;
            fitted.push(object);
            rings.push({
                ring: objectRing(object, footprintOf(item), 0.01),
                tucks: objectType(item.type)?.tucks === true,
            });
        }
        for (let i = 0; i < fitted.length; i++) this.keep(fitted[i]!, rings[i]!);
        return true;
    }

    /** Places one item if it fits. */
    one(item: Placing): boolean {
        return this.group([item]);
    }

    private keep(object: PlacedObject, ring: { ring: Ring; tucks: boolean }) {
        this.placed.push({ ...object, id: newId() });
        this.rings.push(ring);
    }

    /** Keeps `margin` metres clear round every Object placed from `from` on, for what comes next. */
    spaceOut(margin: number, from = 0) {
        for (const object of this.placed.slice(from))
            this.keepOut.push(objectRing(object, footprintOf(object), -margin));
    }

    /** A ring's box along the rows and across them, from the Zone's centre. */
    private localBox(ring: Ring): Box {
        const local = ring.map((p): Vec2 => {
            const rel: Vec2 = [p[0] - this.centre[0], p[1] - this.centre[1]];
            return [dot(rel, this.u), dot(rel, this.v)];
        });
        return {
            x0: Math.min(...local.map((p) => p[0])),
            x1: Math.max(...local.map((p) => p[0])),
            y0: Math.min(...local.map((p) => p[1])),
            y1: Math.max(...local.map((p) => p[1])),
        };
    }

    /** The box round a group's footprints, in the Zone's own directions. */
    private groupBox(items: Placing[]): Box {
        const boxes = items.map((item) =>
            this.localBox(objectRing(objectOf(item), footprintOf(item))),
        );
        return {
            x0: Math.min(...boxes.map((b) => b.x0)),
            x1: Math.max(...boxes.map((b) => b.x1)),
            y0: Math.min(...boxes.map((b) => b.y0)),
            y1: Math.max(...boxes.map((b) => b.y1)),
        };
    }

    /**
     * Fills what an earlier layout left room for: the Zone swept in `FILL_STEP` rows, at each point
     * the first of `builds` that fits, every group kept `margin` metres from all placed before it.
     * A point a placed group's box already covers is skipped over without checking it.
     */
    fill(builds: ((x: number, y: number) => Placing[])[], margin: number): number {
        this.spaceOut(margin);
        const taken: Box[] = this.placed.map((o) =>
            this.localBox(objectRing(o, footprintOf(o), -margin)),
        );
        // Each build's box at the point (0, 0): it moves with the point.
        const shapes = builds.map((build) => this.groupBox(build(0, 0)));
        const { x0, x1, y0, y1 } = this.extent();
        let made = 0;
        for (let y = y0; y <= y1 + 1e-9; y += FILL_STEP) {
            let x = x0;
            while (x <= x1 + 1e-9) {
                let next = Infinity;
                let placed = false;
                for (let i = 0; i < builds.length && !placed; i++) {
                    const box = shapes[i]!;
                    const blocker = taken.find(
                        (t) =>
                            x + box.x0 < t.x1 &&
                            x + box.x1 > t.x0 &&
                            y + box.y0 < t.y1 &&
                            y + box.y1 > t.y0,
                    );
                    // Clear of that box from here on: try there next.
                    if (blocker) {
                        next = Math.min(next, Math.max(x + FILL_STEP, blocker.x1 - box.x0));
                        continue;
                    }
                    next = Math.min(next, x + FILL_STEP);
                    const before = this.placed.length;
                    if (this.group(builds[i]!(x, y))) {
                        this.spaceOut(margin, before);
                        for (const o of this.placed.slice(before))
                            taken.push(this.localBox(objectRing(o, footprintOf(o), -margin)));
                        made++;
                        placed = true;
                    }
                }
                x = placed ? x + FILL_STEP : next;
            }
        }
        return made;
    }

    /** Keeps `depth` metres clear in front of a placed Object: the walkway it is used from. */
    clearInFront(item: Placing, depth = AISLE) {
        const [w, d] = footprintOf(item);
        const along: Vec2 = [-item.front[1], item.front[0]];
        const centre = add(item.at, scale(item.front, d / 2 + depth / 2));
        this.keepOut.push(rectangle(centre, along, w, depth));
    }

    /**
     * Whether a walkway (`AISLE`) as wide as `item` is deep stays at both its ends: inside the Zone,
     * whatever its shape, and clear of the Walls' faces and of what stands there already.
     */
    clearAtEnds(item: Placing): boolean {
        const [w, d] = footprintOf(item);
        const along: Vec2 = [-item.front[1], item.front[0]];
        // A centimetre short, so a walkway of just that width counts.
        const depth = AISLE - 0.01;
        return [1, -1].every((end) => {
            const centre = add(item.at, scale(along, end * (w / 2 + depth / 2)));
            const strip = rectangle(centre, along, depth, d);
            return (
                ringWithinShape(strip, this.zone.shape) &&
                !this.walls.some((wall) => ringsOverlap(strip, wall)) &&
                !this.rings.some((other) => !other.tucks && ringsOverlap(strip, other.ring))
            );
        });
    }

    /** The Zone's outline. */
    zoneRing(): Ring {
        return this.zone.shape.outer;
    }

    /** The point `x` along the rows and `y` across them from the Zone's centre. */
    at(x: number, y: number): Vec2 {
        return add(this.centre, add(scale(this.u, x), scale(this.v, y)));
    }

    /** The Zone's extent along the rows and across them, from its centre. */
    extent(): { x0: number; x1: number; y0: number; y1: number } {
        const local = this.zone.shape.outer.map((p) => {
            const rel: Vec2 = [p[0] - this.centre[0], p[1] - this.centre[1]];
            return [dot(rel, this.u), dot(rel, this.v)] as Vec2;
        });
        return {
            x0: Math.min(...local.map((p) => p[0])),
            x1: Math.max(...local.map((p) => p[0])),
            y0: Math.min(...local.map((p) => p[1])),
            y1: Math.max(...local.map((p) => p[1])),
        };
    }

    /**
     * Copies of a group laid out in rows: `build(x, y)` gives the group at that point; `pitch` is
     * from one copy to the next, along and across. The grid is centred in the Zone, and copies that
     * do not fit are left out.
     */
    grid(
        size: [number, number],
        pitch: [number, number],
        build: (x: number, y: number) => Placing[],
    ): number {
        const { x0, x1, y0, y1 } = this.extent();
        const count = (span: number, unit: number, step: number) =>
            Math.max(0, Math.floor((span - unit) / step + 1e-9) + 1);
        const nx = count(x1 - x0, size[0], pitch[0]);
        const ny = count(y1 - y0, size[1], pitch[1]);
        const sx = (x0 + x1) / 2 - ((nx - 1) * pitch[0]) / 2;
        const sy = (y0 + y1) / 2 - ((ny - 1) * pitch[1]) / 2;
        let made = 0;
        for (let j = 0; j < ny; j++)
            for (let i = 0; i < nx; i++)
                if (this.group(build(sx + i * pitch[0], sy + j * pitch[1]))) made++;
        return made;
    }

    /**
     * Along a side, backs to it: the longest `lengths` first, as many as fit, each facing into the
     * Zone. `gap` is left between the side's face and the Object's back.
     */
    run(
        side: ZoneSide,
        types: string[],
        { gap = 0.01, clear = AISLE, max = Infinity, exempt = false } = {},
    ): Placing[] {
        const made: Placing[] = [];
        let t = 0.02;
        while (t < side.length - 0.2 && made.length < max) {
            let advanced = false;
            for (const type of types) {
                const [w, d] = footprint(type);
                if (t + w > side.length - 0.02) continue;
                const item: Placing = {
                    type: shelfAt(type, made.length),
                    at: add(
                        add(side.a, scale(side.along, t + w / 2)),
                        scale(side.inward, side.face + gap + d / 2),
                    ),
                    front: side.inward,
                    exempt,
                    use: USE_CLEAR,
                };
                if (this.one(item)) {
                    this.clearInFront(item, clear);
                    made.push(item);
                    t += w;
                    advanced = true;
                    break;
                }
            }
            if (!advanced) t += 0.1;
        }
        return made;
    }

    /**
     * Pot plants tucked into corners between two sides with something along them: each with
     * `chance`, at most `max` of them, from a corner the variant picks. A Zone from
     * `TALL_PLANT_AREA` gets a tall plant in some of them, where a small pot would look lost.
     */
    cornerPlants({ chance = 1, max = Infinity } = {}): number {
        const count = this.sides.length;
        const first = Math.floor(this.pick() * count);
        let made = 0;
        for (let k = 0; k < count && made < max; k++) {
            const i = (first + k) % count;
            const side = this.sides[i]!;
            const next = this.sides[(i + 1) % count]!;
            if (side.kind === 'open' || next.kind === 'open') continue;
            if (this.pick() > chance) continue;
            const type =
                this.area >= TALL_PLANT_AREA && this.pick() < 0.5 ? 'plant-tall' : 'plant-pot';
            const size = footprint(type)[0];
            const at = add(
                add(side.b, scale(side.inward, side.face + size / 2 + 0.05)),
                scale(next.inward, next.face + size / 2 + 0.05),
            );
            if (this.one({ type, at, front: side.inward })) made++;
        }
        return made;
    }

    /**
     * A pot plant, tall where the Zone is big enough, backed to `side` as near its start as it
     * fits: where a cabinet or shelf would not be usable.
     */
    sidePlant(side: ZoneSide): boolean {
        for (const type of this.area >= TALL_PLANT_AREA
            ? ['plant-tall', 'plant-pot']
            : ['plant-pot']) {
            const size = footprint(type)[0];
            for (let t = 0.02; t + size < Math.min(side.length, SIDE_PLANT_REACH); t += 0.1) {
                const at = add(
                    add(side.a, scale(side.along, t + size / 2)),
                    scale(side.inward, side.face + size / 2 + 0.05),
                );
                if (this.one({ type, at, front: side.inward })) return true;
            }
        }
        return false;
    }

    /** A pot plant at each end of `item`, in line with it, where one fits. */
    plantsBeside(item: Placing) {
        const [w] = footprintOf(item);
        const size = footprint('plant-pot')[0];
        const along: Vec2 = [-item.front[1], item.front[0]];
        for (const sign of [1, -1])
            this.one({
                type: 'plant-pot',
                at: add(item.at, scale(along, sign * (w / 2 + size / 2 + 0.1))),
                front: item.front,
            });
    }

    /** Whether the Zone has a stand (ADR-0043): its open sides are where visitors come in. */
    get stand(): boolean {
        return this.zone.stand !== undefined;
    }

    /**
     * The side visitors come in through: a door, else the longest open side. On a stand
     * (ADR-0043) only an open side, a door or not: the one to the widest aisle, as on a corner
     * booth, else the longest. `byAisle` chooses among open sides that way without a stand too.
     */
    entrance({ byAisle = false } = {}): ZoneSide | undefined {
        const longest = (sides: ZoneSide[]) =>
            sides.reduce((m, s) => (s.length > m.length ? s : m));
        const open = this.sides.filter((s) => s.kind === 'open');
        const widest = () => {
            const aisles = new Map(open.map((s) => [s, this.aisleBeyond(s)]));
            return open.reduce((m, s) => {
                const wider = aisles.get(s)! - aisles.get(m)!;
                return wider > AISLE_STEP || (wider > -AISLE_STEP && s.length > m.length) ? s : m;
            });
        };
        if (this.stand) return open.length > 0 ? widest() : undefined;
        const withDoor = this.sides.filter((s) => s.doors.length > 0);
        if (withDoor.length > 0) return longest(withDoor);
        if (open.length === 0) return undefined;
        return byAisle ? widest() : longest(open);
    }

    /**
     * How wide the walkway beyond `side` is, metres, up to `AISLE_LOOK`: out to the nearest Wall,
     * the floor's edge, or another Zone that is not a Walkway Zone. Looked at a quarter, half and
     * three quarters along, the narrowest of the three: a gap between two booths across the aisle
     * is no wider walkway.
     */
    aisleBeyond(side: ZoneSide): number {
        const out = neg(side.inward);
        const ends = (p: Vec2) =>
            locateInShape(p, this.level.outline) === 'outside' ||
            this.walls.some((ring) => locateInShape(p, { outer: ring }) !== 'outside') ||
            this.acrossAisle.some((z) => locateInShape(p, z.shape) !== 'outside');
        const across = (t: number) => {
            const from = add(side.a, scale(side.along, side.length * t));
            for (let d = AISLE_STEP; d <= AISLE_LOOK; d += AISLE_STEP)
                if (ends(add(from, scale(out, d)))) return d;
            return AISLE_LOOK;
        };
        return Math.min(across(0.25), across(0.5), across(0.75));
    }

    /** Whether the Level has a Zone of `category`. */
    levelHas(category: string): boolean {
        return this.level.zones.some((z) => z.category === category);
    }

    /** Turns the rows to run along `direction`, unit. */
    turn(direction: Vec2) {
        this.u = direction;
        this.v = [-direction[1], direction[0]];
    }

    /**
     * What lies along the Zone's edge in the direction `out`: the sides that face that way, at the
     * edge itself (an L's inner sides are not).
     */
    sidesAt(out: Vec2): ZoneSide[] {
        const reach = Math.max(...this.zone.shape.outer.map((p) => dot(p, out)));
        return this.sides.filter(
            (s) =>
                dot(s.inward, out) < -FACING &&
                dot(scale(add(s.a, s.b), 0.5), out) > reach - EDGE_REACH,
        );
    }

    /**
     * Where a row `depth` metres deep, `y` across the rows from the Zone's centre, lies in the Zone:
     * its stretches along the rows, each end drawn in by what `takes` gives for the side there,
     * metres square to that side.
     */
    stretches(y: number, depth: number, takes: (side: ZoneSide) => number): [number, number][] {
        const local = (p: Vec2): Vec2 => {
            const rel: Vec2 = [p[0] - this.centre[0], p[1] - this.centre[1]];
            return [dot(rel, this.u), dot(rel, this.v)];
        };
        const ring = this.zone.shape.outer;
        // The row's two long edges and its middle, each cut by the Zone's sides.
        const lines = [y - depth / 2 + 0.01, y, y + depth / 2 - 0.01].map((at) => {
            const cuts: { x: number; in: number }[] = [];
            ring.forEach((p, i) => {
                const [a, b] = [local(p), local(ring[(i + 1) % ring.length]!)];
                if (a[1] > at === b[1] > at) return;
                const x = a[0] + ((at - a[1]) / (b[1] - a[1])) * (b[0] - a[0]);
                // A side too short to count as one (a slip of the pen) takes nothing.
                const side = this.sides.find((s) => s.index === i);
                cuts.push({ x, in: side ? takes(side) / Math.abs(dot(side.inward, this.u)) : 0 });
            });
            cuts.sort((p, q) => p.x - q.x);
            const spans: [number, number][] = [];
            for (let i = 0; i + 1 < cuts.length; i += 2)
                spans.push([cuts[i]!.x + cuts[i]!.in, cuts[i + 1]!.x - cuts[i + 1]!.in]);
            return spans;
        });
        return lines
            .reduce((some, others) =>
                some.flatMap(([a, b]) =>
                    others.map(([c, d]): [number, number] => [Math.max(a, c), Math.min(b, d)]),
                ),
            )
            .filter(([a, b]) => b > a);
    }

    /** Keeps `depth` metres in from a side clear for what comes next. */
    clearAlong(side: ZoneSide, depth: number) {
        const middle = add(scale(add(side.a, side.b), 0.5), scale(side.inward, depth / 2));
        this.keepOut.push(rectangle(middle, side.along, side.length, depth));
    }

    /** How far the Zone reaches in from `side`, metres. */
    depthFrom(side: ZoneSide): number {
        return Math.max(
            ...this.zone.shape.outer.map((p) =>
                dot([p[0] - side.a[0], p[1] - side.a[1]], side.inward),
            ),
        );
    }

    /** The side most nearly facing `side` across the Zone. */
    opposite(side: ZoneSide): ZoneSide | undefined {
        return this.sides
            .filter((s) => s !== side)
            .reduce<ZoneSide | undefined>(
                (best, s) =>
                    !best || dot(s.inward, side.inward) < dot(best.inward, side.inward) ? s : best,
                undefined,
            );
    }
}

/**
 * A stand's sides (ADR-0043) as Furnish sees them: open where the stand is open, a side closed by
 * hand as a neighbour's, and a closed side's panel and posts kept clear (`STAND_INSET`).
 */
function sidesOfStand(level: Level, zone: Zone): ZoneSide[] {
    return standSides(level, zone).map(({ open, ...side }) =>
        open
            ? { ...side, kind: 'open' }
            : {
                  ...side,
                  kind: side.kind === 'open' ? 'neighbour' : side.kind,
                  face: Math.max(side.face, STAND_INSET),
              },
    );
}

/** What a brochure rack or a display column takes at a corner of a stand's front, metres. */
const cornerRoom = (type: string) => footprint(type)[0] + CORNER_INSET;

/**
 * How far from the ends of a stand's front `front` metres long its counter keeps: room for the
 * display column where the counter, a way in and a brochure rack still fit beside it.
 */
function counterEnd(front: number): number {
    const column = cornerRoom('display-column') + 0.02;
    const rest = footprint('counter-1.6m')[0] + WAY_IN + cornerRoom('brochure-rack');
    return front >= column + rest ? column : COUNTER_END;
}

/**
 * How long a stand's counter is made (ADR-0044) for a front `front` metres long, standing at the
 * part `t` of it (0.5 the middle): to its share of the front (`COUNTER_SHARE`), with a way in and
 * a brochure rack's room beside it. In the middle it keeps a way in on both sides, and the rack's
 * room too where the front is wide enough. Undefined when the front is too short for the shortest
 * counter there.
 */
function standCounter(front: number, t: number): number | undefined {
    const rack = cornerRoom('brochure-rack');
    const [own] = footprint('counter-1.6m');
    const { min, max } = objectType('counter-1.6m')!.stretch!;
    const centred = t === 0.5;
    const ways = centred ? 2 : 1;
    const beside = front - (centred ? 0 : counterEnd(front)) - ways * WAY_IN;
    if (beside < min - 1e-6) return undefined;
    const withRacks = beside - ways * rack;
    const room = withRacks >= own - 1e-6 ? withRacks : beside;
    const length = tenths(Math.min(max, room, Math.max(min, front * COUNTER_SHARE)));
    // As good as the Type's own length: that, as long as it fits.
    return Math.abs(length - own) < 0.05 && own <= room + 1e-6 ? own : length;
}

/** `side` run from whichever of its ends is farther from `front`'s middle. */
function fromFarEnd(side: ZoneSide, front: ZoneSide): ZoneSide {
    const middle = scale(add(front.a, front.b), 0.5);
    const far = (p: Vec2) => Math.hypot(p[0] - middle[0], p[1] - middle[1]);
    return far(side.a) >= far(side.b)
        ? side
        : { ...side, a: side.b, b: side.a, along: neg(side.along) };
}

/** `side` with `by` metres taken off each end; undefined when nothing is left. */
function trimmed(side: ZoneSide, by: number): ZoneSide | undefined {
    if (side.length <= 2 * by) return undefined;
    return {
        ...side,
        a: add(side.a, scale(side.along, by)),
        b: add(side.b, scale(side.along, -by)),
        length: side.length - 2 * by,
    };
}

/** A stretch along a side, from and to, metres from its start. */
export type Span = [number, number];

/** The widest stretch of `length` that none of `spans` covers. */
export function widestGap(length: number, spans: Span[]): number {
    let widest = 0;
    let at = 0;
    for (const [from, to] of [...spans].sort((a, b) => a[0] - b[0])) {
        widest = Math.max(widest, from - at);
        at = Math.max(at, to);
    }
    return Math.max(widest, length - at);
}

// ——— The rules ———

const neg = (p: Vec2): Vec2 => [-p[0], -p[1]];

/** A desk with its chair pushed under it, the person facing `front`'s opposite. */
function deskWithChair(at: Vec2, front: Vec2): Placing[] {
    const [, d] = footprint('desk-1.6m');
    return [
        { type: 'desk-1.6m', at, front },
        { type: 'chair-office', at: add(at, scale(front, d / 2 + 0.05)), front: neg(front) },
    ];
}

/**
 * Pairs of desks, then single ones, wherever they fit, a walkway clear round every group: what an
 * open space's groups leave room for (decided 2026-12-14).
 */
function fillDesks(layout: Layout) {
    const { v } = layout;
    const pair = (front: Vec2) => (x: number, y: number) => [
        ...deskWithChair(layout.at(x - 0.8, y), front),
        ...deskWithChair(layout.at(x + 0.8, y), front),
    ];
    const single = (front: Vec2) => (x: number, y: number) => deskWithChair(layout.at(x, y), front);
    layout.fill([pair(neg(v)), pair(v)], AISLE);
    layout.fill([single(neg(v)), single(v)], AISLE);
}

/** The point `along` metres along a side from its start and `depth` in from its face. */
const inFrom = (side: ZoneSide, along: number, depth: number): Vec2 =>
    add(add(side.a, scale(side.along, along)), scale(side.inward, side.face + depth));

/** Whether something `w` metres wide, `t` along `side`, would stand in the way in from a door. */
const inWayIn = (side: ZoneSide, t: number, w: number) =>
    side.doors.some((door) => Math.abs(t - door.t) < door.width / 2 + DOOR_SIDE + w / 2);

/**
 * The promo stand on a shop's display strip, facing the main aisle: as near as it fits to `share`
 * of the way along the front (0 and 1 its corners), never in the way in from a door.
 */
function promoStand(layout: Layout, front: ZoneSide, share: number) {
    const type = 'display-column';
    const [w] = footprint(type);
    const places: number[] = [];
    for (let t = w / 2; t <= front.length - w / 2; t += 0.05)
        if (!inWayIn(front, t, w)) places.push(t);
    const wanted = front.length * share;
    places.sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted));
    places.some((t) =>
        layout.one({
            type,
            at: inFrom(front, t, DOOR_CLEAR + STRIP_ITEM / 2),
            front: neg(front.inward),
        }),
    );
}

/**
 * Low things along a shop's display strip, in line with the promo stand: display tables, and
 * pallets of boxes among them where `pallets`, a walkway at both ends of each and none in the way
 * in from a door. The variant picks the end they start from and how far apart they stand.
 */
function displayStrip(layout: Layout, front: ZoneSide, pallets: boolean) {
    const fromStart = layout.pick() < 0.5;
    const gap = STRIP_GAPS[Math.floor(layout.pick() * STRIP_GAPS.length)]!;
    let pallet = pallets && layout.pick() < PALLET_SHARE;
    for (let from = 0; from <= front.length; from += 0.1) {
        const t = fromStart ? from : front.length - from;
        const type = pallet ? 'pallet-boxes' : 'table-display-1.2m';
        const [w] = footprint(type);
        const item: Placing = {
            type,
            at: inFrom(front, t, DOOR_CLEAR + STRIP_ITEM / 2),
            front: neg(front.inward),
        };
        if (inWayIn(front, t, w) || !layout.clearAtEnds(item) || !layout.one(item)) continue;
        pallet = pallets && layout.pick() < PALLET_SHARE;
        from += w + gap - 0.1;
    }
}

/**
 * The `i`th shelf of a run of `type`: itself or its twin with other goods, in the order A B B A
 * B A A B…, which never settles into a pattern as A B A B would.
 */
function shelfAt(type: string, i: number): string {
    let odd = false;
    for (let bits = i; bits > 0; bits >>= 1) if (bits & 1) odd = !odd;
    return (odd && OTHER_GOODS[type]) || type;
}

/** What stands on a shop's floor in rows: how deep a row is, and how one stretch of it is filled. */
interface ShopRow {
    depth: number;
    /** Places row `row` of `rows`, `y` across them, between `from` and `to` along them. */
    fill(
        layout: Layout,
        at: { y: number; row: number; rows: number },
        from: number,
        to: number,
    ): void;
}

/** Island shelves end to end, an end cap on each end of a row (ADR-0040 update 2026-12-22). */
const ISLAND_ROW: ShopRow = {
    depth: footprint('shelf-island-1.2m')[1],
    fill(layout, { y, row }, from, to) {
        const type = 'shelf-island-1.2m';
        const [w] = footprint(type);
        const [, capDepth] = footprint('shelf-end-0.9m');
        // Too short for a shelf between two caps (under 2.1 m): the shelf alone.
        const cap = to - from >= w + 2 * capDepth ? capDepth : 0;
        for (const units of rowUnits(from, to, w, cap)) {
            const shelf = (x: number): Placing => ({ type, at: layout.at(x, y), front: layout.v });
            // Each row begins elsewhere in the order, so neighbours differ too.
            const place = (xs: number[]) =>
                xs.forEach((x, i) => layout.one({ ...shelf(x), type: shelfAt(type, i + 3 * row) }));
            const capAt = (x: number, end: 1 | -1): Placing => ({
                type: 'shelf-end-0.9m',
                at: layout.at(x + end * (w / 2 + cap / 2), y),
                front: scale(layout.u, end),
                use: USE_CLEAR,
            });
            const free = units.filter((x) => layout.fits(shelf(x)));
            if (cap === 0) {
                place(free);
                continue;
            }
            // Where an end's cap would stand in the way, the row is a shelf shorter there; a row of
            // one shelf keeps it, and the cap that fits.
            const capped = [...free];
            while (capped.length > 0 && !layout.fits(capAt(capped[0]!, -1))) capped.shift();
            while (capped.length > 0 && !layout.fits(capAt(capped.at(-1)!, 1))) capped.pop();
            const shelves = capped.length > 0 ? capped : free;
            place(shelves);
            if (shelves.length === 0) continue;
            layout.one(capAt(shelves[0]!, -1));
            layout.one(capAt(shelves.at(-1)!, 1));
        }
    },
};

/**
 * Nesting tables for clothes, one behind another with a walkway between: facing the front, or
 * `sideways`, their long side along the row, where the shop is too narrow for that. A big shop, of
 * `MIXED_ROWS` rows or more, has free-standing rails in every other place, as a chessboard has.
 */
const tableRow = (sideways: boolean): ShopRow => ({
    depth: footprint('table-nesting')[sideways ? 1 : 0],
    fill(layout, { y, row, rows }, from, to) {
        const type = 'table-nesting';
        const d = footprint(type)[sideways ? 0 : 1];
        const n = Math.floor((to - from + SHOP_AISLE) / (d + SHOP_AISLE) + 1e-9);
        const first = (from + to) / 2 - ((n - 1) * (d + SHOP_AISLE)) / 2;
        for (let i = 0; i < n; i++)
            layout.one({
                type: rows >= MIXED_ROWS && (row + i) % 2 === 1 ? 'rack-clothes-1.2m' : type,
                at: layout.at(first + i * (d + SHOP_AISLE), y),
                front: sideways ? layout.v : neg(layout.u),
            });
    },
});

/**
 * A shop's rows (ADR-0040 update 2026-12-22): along the layout's direction, clear of the display
 * strip at the front, with aisles of `SHOP_AISLE` between the rows and beside the shelved Walls.
 * Where one row does not leave that much, its aisles shrink to no less than `AISLE`; where even
 * that does not fit, there is none, and it returns false.
 */
function shopRows(
    layout: Layout,
    { depth: d, fill }: ShopRow,
    { front, strip, wallDepth }: { front: ZoneSide | undefined; strip: number; wallDepth: number },
): boolean {
    const { y0, y1 } = layout.extent();
    /** Kept free in from the front: its own metre, then the strip or, with none, a walkway. */
    const atFront = (side: ZoneSide) => side.face + (strip > 0 ? DOOR_CLEAR + strip : AISLE);
    // What each edge of the Zone takes from the rows' width, and whether an aisle must be left
    // beside it: shelves stand along a Wall or a neighbour, and an open edge's metre is its aisle.
    const besideRows = (out: Vec2): { takes: number; aisle: boolean } => {
        const sides = layout.sidesAt(out);
        if (front && sides.includes(front)) return { takes: atFront(front), aisle: false };
        const backed = sides.filter((s) => s.kind !== 'open');
        if (backed.length === 0) return { takes: DOOR_CLEAR, aisle: false };
        return { takes: Math.max(...backed.map((s) => s.face)) + wallDepth, aisle: true };
    };
    const [left, right] = [besideRows(neg(layout.v)), besideRows(layout.v)];
    const width = y1 - y0 - left.takes - right.takes;
    const edgeAisles = Number(left.aisle) + Number(right.aisle);
    const rows = Math.max(
        1,
        Math.floor((width + (1 - edgeAisles) * SHOP_AISLE) / (d + SHOP_AISLE) + 1e-9),
    );
    const aisles = rows - 1 + edgeAisles;
    const aisle = aisles > 0 ? (width - rows * d) / aisles : 0;
    if (width < d || (aisles > 0 && aisle < AISLE + AISLE_SLACK)) return false;
    const firstRow = y0 + left.takes + (left.aisle ? aisle : 0) + d / 2;
    // With no aisle to share the width out to, the one row stands in the middle of it.
    const middle = aisles === 0 ? (width - d) / 2 : 0;

    // An L's inner front is at no edge of the Zone, so what it keeps free is kept here too.
    if (front) layout.clearAlong(front, atFront(front) - AISLE_SLACK);
    const endAisle = Math.min(SHOP_AISLE, aisles > 0 ? aisle : SHOP_AISLE);
    const atEnd = (side: ZoneSide) => {
        if (side === front) return atFront(side);
        return side.kind === 'open' ? DOOR_CLEAR : side.face + wallDepth + endAisle;
    };
    for (let row = 0; row < rows; row++) {
        const y = firstRow + middle + row * (d + aisle);
        for (const [from, to] of layout.stretches(y, d, atEnd))
            fill(layout, { y, row, rows }, from, to);
    }
    return true;
}

/**
 * The centres of a row's units, `w` metres wide each, between `from` and `to`, part by part, with
 * `cap` metres kept at both ends of each part for its end cap. Whole units only: a row is cut by a
 * cross aisle once they are longer than `ROW_LENGTH`, into even parts, and what is left over goes
 * to the row's two ends.
 */
function rowUnits(from: number, to: number, w: number, cap: number): number[][] {
    const length = to - from;
    let parts = 1;
    let units = Math.floor((length - 2 * cap) / w + 1e-9);
    while (units * w > ROW_LENGTH + 1e-9) {
        parts++;
        units = Math.floor(((length - (parts - 1) * SHOP_AISLE) / parts - 2 * cap) / w + 1e-9);
    }
    const part = units * w + 2 * cap + SHOP_AISLE;
    const first = from + (length - (parts * part - SHOP_AISLE)) / 2 + cap + w / 2;
    return Array.from({ length: parts }, (_, k) =>
        Array.from({ length: units }, (_, i) => first + k * part + i * w),
    );
}

const RULES: Record<FurnishRule, (layout: Layout, zone: Zone, options: FurnishOptions) => void> = {
    'open-space'(layout, _zone, { desks }) {
        if (desks === 'pairs') {
            fillDesks(layout);
            layout.cornerPlants({ chance: 0.5 });
            return;
        }
        const pairs = layout.pick() < 0.6;
        const { v } = layout;
        // Two desks side by side; in pairs, two more facing them back to back. Groups stand
        // further apart than the 1.2 m a walkway needs, so an open space reads as a calm office,
        // not a call centre.
        const [along, across] = OPEN_SPACE_GAPS;
        if (pairs)
            layout.grid([3.2, 1.6 + 1.1], [3.2 + along, 1.6 + 1.1 + across], (x, y) => [
                ...deskWithChair(layout.at(x - 0.8, y - 0.4), neg(v)),
                ...deskWithChair(layout.at(x + 0.8, y - 0.4), neg(v)),
                ...deskWithChair(layout.at(x - 0.8, y + 0.4), v),
                ...deskWithChair(layout.at(x + 0.8, y + 0.4), v),
            ]);
        else
            layout.grid([3.2, 0.8 + 0.55], [3.2 + along, 0.8 + 0.55 + across], (x, y) => [
                ...deskWithChair(layout.at(x - 0.8, y + 0.27), neg(v)),
                ...deskWithChair(layout.at(x + 0.8, y + 0.27), neg(v)),
            ]);
        // What the groups leave room for, a room too small for another group included.
        fillDesks(layout);
        layout.cornerPlants({ chance: 0.5 });
    },

    'private-office'(layout) {
        const door = layout.entrance();
        // The person sits facing the door: the desk's knee side faces away from it.
        const away = door ? door.inward : layout.v;
        const deep = layout.extent();
        const offsets = [0, -0.5, 0.5, -1, 1];
        for (const shift of offsets) {
            const at = add(layout.at(0, 0), scale([-away[1], away[0]], shift));
            const back = add(at, scale(away, Math.min(0.4, (deep.y1 - deep.y0) / 8)));
            if (layout.group(deskWithChair(back, away))) break;
        }
        const walls = layout.sides.filter((s) => s.kind !== 'open' && s !== door);
        const wall = walls[Math.floor(layout.pick() * walls.length)];
        if (wall) layout.run(wall, ['cabinet-0.8m'], { max: layout.pick() < 0.5 ? 1 : 2 });
        layout.cornerPlants({ max: 1 });
    },

    'meeting-room'(layout) {
        const { u, v } = layout;
        // A table for `seats` along each long side, its chairs with it.
        const table = (seats: number, centre: Vec2, along: Vec2, across: Vec2): Placing[] => [
            {
                type: 'table-meeting-2.4m',
                length: tenths(seats * CHAIR_PITCH),
                at: centre,
                front: across,
            },
            ...Array.from({ length: seats }, (_, i) => (i - (seats - 1) / 2) * CHAIR_PITCH).flatMap(
                (x) => [
                    {
                        type: 'chair-office',
                        at: add(centre, add(scale(along, x), scale(across, 0.72))),
                        front: neg(across),
                    },
                    {
                        type: 'chair-office',
                        at: add(centre, add(scale(along, x), scale(across, -0.72))),
                        front: across,
                    },
                ],
            ),
        ];
        // In the middle, or moved a little off it (out of a door's clear space), along the table
        // or across it.
        const shifts = [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75];
        const spots = shifts.flatMap((s) => [layout.at(0, s), layout.at(s, 0)]);
        const { min, max } = objectType('table-meeting-2.4m')!.stretch!;
        const own = Math.round(footprint('table-meeting-2.4m')[0] / CHAIR_PITCH);
        const { x0, x1, y0, y1 } = layout.extent();
        // Along the direction, or turned across it.
        const directions = [
            { along: u, across: neg(v), span: x1 - x0 },
            { along: v, across: u, span: y1 - y0 },
        ];
        type Direction = (typeof directions)[number];
        /** Whether a table for `seats` a side went down, with a walkway at its ends if asked. */
        const placeTable = (seats: number, { along, across }: Direction, walkways: boolean) =>
            spots.some((at) => {
                const items = table(seats, at, along, across);
                return (!walkways || layout.clearAtEnds(items[0]!)) && layout.group(items);
            });
        // Made to its room (ADR-0044): the longest with a walkway at both its ends, else the Type's
        // own wherever that fits; along the direction first, across it in a room too short for that.
        const made = directions.some((direction) => {
            const most = Math.floor(Math.min(max, direction.span - 2 * AISLE) / CHAIR_PITCH + 1e-6);
            for (let seats = most; seats > own; seats--)
                if (placeTable(seats, direction, true)) return true;
            return placeTable(own, direction, false);
        });
        // A room too small for that gets a shorter one, rather than none.
        if (!made)
            for (let seats = own - 1; seats * CHAIR_PITCH >= min - 1e-6; seats--)
                if (directions.some((direction) => placeTable(seats, direction, false))) break;
        layout.cornerPlants({ chance: 0.5 });
    },

    kitchen(layout) {
        // Counters along the longest Wall with no door in it, else along a neighbour.
        const backs = (kind: ZoneSide['kind']) =>
            layout.sides
                .filter((s) => s.kind === kind && s.doors.length === 0)
                .sort((a, b) => b.length - a.length);
        const wall = backs('wall')[0] ?? backs('neighbour')[0];
        if (wall) layout.run(wall, ['counter-1.6m']);
        if (layout.area < KITCHEN_TABLE_AREA) return;
        // A table with four chairs, or two where four don't fit, in the middle of what is left.
        const { u, v } = layout;
        const reach = 0.35 + 0.17;
        const { x0, x1, y0, y1 } = layout.extent();
        const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
        const set = (x: number, y: number, outs: Vec2[]): Placing[] => {
            const centre = layout.at(x, y);
            return [
                { type: 'table-cafe-0.7m', at: centre, front: neg(v) },
                ...outs.map((out) => ({
                    type: 'chair-cafe',
                    at: add(centre, scale(out, reach)),
                    front: neg(out),
                })),
            ];
        };
        // Nearest the middle first, a tenth of a metre at a time: in a small kitchen the strip
        // between the door's clear space and the counters' walkway is narrow.
        const reachX = Math.min(cx - x0, x1 - cx);
        const reachY = Math.min(cy - y0, y1 - cy);
        const steps = (reach: number) =>
            Array.from(
                { length: 2 * Math.floor(reach / 0.1) + 1 },
                (_, i) => (i - Math.floor(reach / 0.1)) * 0.1,
            );
        const spots = steps(reachY)
            .flatMap((dy) => steps(reachX).map((dx): Vec2 => [cx + dx, cy + dy]))
            .sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy));
        for (const outs of [
            [u, neg(u), v, neg(v)],
            [u, neg(u)],
            [v, neg(v)],
        ])
            if (spots.some(([x, y]) => layout.group(set(x, y, outs)))) break;
    },

    reception(layout) {
        const door = layout.entrance();
        if (door) {
            const mid = scale(add(door.a, door.b), 0.5);
            for (const shift of [0, -1, 1, -2, 2]) {
                const at = add(
                    add(mid, scale(door.along, shift)),
                    scale(door.inward, door.face + DOOR_CLEAR + 0.6),
                );
                if (layout.one({ type: 'counter-1.6m', at, front: neg(door.inward) })) break;
            }
        }
        const walls = layout.sides.filter((s) => s.kind === 'wall' && s !== door);
        const wall = walls.sort((a, b) => b.length - a.length)[0];
        if (wall) layout.run(wall, ['sofa-2m'], { max: 1 });
        layout.cornerPlants({ chance: 0.8 });
    },

    shop(layout, zone, options) {
        // A Zone drawn as narrow as a row of shelves: one row of island shelves down its middle.
        const e = layout.extent();
        if (Math.min(e.x1 - e.x0, e.y1 - e.y0) < 3) {
            const along = e.x1 - e.x0 >= e.y1 - e.y0 ? layout.u : layout.v;
            const across: Vec2 = [-along[1], along[0]];
            const type = RAIL_CATEGORIES.has(zone.category ?? '')
                ? 'rack-clothes-1.2m'
                : 'shelf-island-1.2m';
            const [w] = footprint(type);
            const span = Math.max(e.x1 - e.x0, e.y1 - e.y0);
            const n = Math.floor((span - 0.4) / w);
            for (let i = 0; i < n; i++)
                layout.one({
                    type: shelfAt(type, i),
                    at: add(layout.at(0, 0), scale(along, (i - (n - 1) / 2) * w)),
                    front: across,
                    exempt: true,
                });
            return;
        }
        const rails = RAIL_CATEGORIES.has(zone.category ?? '');
        // The rows run in from the front, square to the main aisle, unless a direction is picked.
        const front = layout.entrance({ byAisle: true });
        if (front && options.direction === undefined) layout.turn(front.inward);
        // The counter by the entrance, to one side, facing into the shop; a store with a checkout
        // has its tills there.
        const fromStart = layout.pick() < 0.5;
        if (front && !layout.levelHas('checkout')) {
            const [w] = footprint('counter-1.6m');
            for (let t = 0.4 + w / 2; t < front.length - w / 2; t += 0.2) {
                const along = fromStart ? t : front.length - t;
                const item: Placing = {
                    type: 'counter-1.6m',
                    at: inFrom(front, along, DOOR_CLEAR + 0.4),
                    front: front.inward,
                };
                if (layout.one(item)) {
                    layout.clearInFront(item);
                    break;
                }
            }
        }
        const depth = front ? layout.depthFrom(front) : 0;
        const strip =
            depth < STRIP_FROM ? 0 : Math.min(STRIP_DEPTH[1], Math.max(STRIP_DEPTH[0], depth / 10));
        // In a corner before the shelving, which then makes room for it.
        const aside = front !== undefined && front.length <= PROMO_ASIDE;
        if (front && strip > 0 && aside) promoStand(layout, front, fromStart ? 1 : 0);
        const wallTypes = rails
            ? ['rack-clothes-1.2m']
            : ['shelf-tall-1.2m', 'shelf-tall-0.9m', 'shelf-tall-0.6m'];
        for (const side of layout.sides)
            if (side.kind !== 'open' && side !== front) layout.run(side, wallTypes);

        if (front && strip > 0) {
            if (!aside) promoStand(layout, front, fromStart ? 0.75 : 0.25);
            displayStrip(layout, front, !NO_PALLETS.has(zone.category ?? ''));
        }
        const room = { front, strip, wallDepth: footprint(wallTypes[0]!)[1] };
        if (!rails) shopRows(layout, ISLAND_ROW, room);
        else if (!shopRows(layout, tableRow(false), room)) shopRows(layout, tableRow(true), room);
    },

    checkout(layout) {
        // Counters in one row along the direction, across the Zone's middle, a lane between each.
        const [w] = footprint('counter-1.6m');
        const { x0, x1, y0, y1 } = layout.extent();
        const n = Math.max(0, Math.floor((x1 - x0 - w) / (w + AISLE) + 1e-9) + 1);
        const start = (x0 + x1) / 2 - ((n - 1) * (w + AISLE)) / 2;
        for (let i = 0; i < n; i++)
            layout.one({
                type: 'counter-1.6m',
                at: layout.at(start + i * (w + AISLE), (y0 + y1) / 2),
                front: neg(layout.v),
                exempt: true,
            });
    },

    'cafe-table'(layout) {
        // The Zone is the table and its chairs: none of its sides is kept clear.
        layout.keepClearOnly(undefined);
        const { x0, x1, y0, y1 } = layout.extent();
        const [long, short] = [x1 - x0, y1 - y0];
        const { u, v } = layout;
        // A long, narrow strip is seats at a counter, not a table: bar stools in a row, facing
        // the long side with a Wall along it (the counter), else one facing a neighbour.
        if (long >= 2.5 * short && short < 1.6) {
            const counter = ['wall', 'neighbour']
                .flatMap((kind) => layout.sides.filter((s) => s.kind === kind))
                .find((s) => s.length >= 0.9 * long);
            if (counter) {
                const count = Math.floor(counter.length / STOOL_PITCH);
                const start = (counter.length - (count - 1) * STOOL_PITCH) / 2;
                const off = counter.face + footprint('stool-bar')[1] / 2 + 0.05;
                for (let i = 0; i < count; i++)
                    layout.one({
                        type: 'stool-bar',
                        at: add(
                            add(counter.a, scale(counter.along, start + i * STOOL_PITCH)),
                            scale(counter.inward, off),
                        ),
                        front: neg(counter.inward),
                    });
                return;
            }
        }
        const centre = layout.at((x0 + x1) / 2, (y0 + y1) / 2);
        if (!layout.one({ type: 'table-cafe-0.7m', at: centre, front: neg(v) })) return;
        const reach = 0.35 + 0.17;
        const ends = [u, neg(u)];
        const sides = Math.min(long, short) < 1.6 ? [] : [v, neg(v)];
        // Chairs in facing pairs, so a table has two or four, never one or three.
        const chair = (out: Vec2): Placing => ({
            type: 'chair-cafe',
            at: add(centre, scale(out, reach)),
            front: neg(out),
        });
        if (layout.group(ends.map(chair)) && sides.length > 0) layout.group(sides.map(chair));
    },

    dining(layout) {
        const four = layout.pick() < 0.6;
        const { u, v } = layout;
        const reach = 0.35 + 0.17;
        const set = (x: number, y: number): Placing[] => {
            const centre = layout.at(x, y);
            const outs = four ? [u, neg(u), v, neg(v)] : [u, neg(u)];
            return [
                { type: 'table-cafe-0.7m', at: centre, front: neg(v) },
                ...outs.map((out) => ({
                    type: 'chair-cafe',
                    at: add(centre, scale(out, reach)),
                    front: neg(out),
                })),
            ];
        };
        const size: [number, number] = four ? [1.5, 1.5] : [1.5, 0.7];
        layout.grid(size, [size[0] + AISLE, size[1] + AISLE], set);
        layout.cornerPlants({ chance: 0.5 });
    },

    bar(layout) {
        // The longest side with a Wall, else the longest facing a neighbour.
        const backs = (kind: ZoneSide['kind']) =>
            layout.sides
                .filter((s) => s.kind === kind && s.doors.length === 0)
                .sort((a, b) => b.length - a.length);
        const wall = backs('wall')[0] ?? backs('neighbour')[0];
        if (!wall) return;
        // The counter off the wall, 0.9 m for whoever serves where the bar is deep enough, and
        // stools on the room side; a bar drawn as narrow as its counter keeps less. How deep the
        // bar is, is measured straight out from that wall.
        const [, cd] = footprint('counter-1.6m');
        const deep = Math.max(
            ...layout.zoneRing().map((p) => dot([p[0] - wall.a[0], p[1] - wall.a[1]], wall.inward)),
        );
        const gap = Math.min(0.9, Math.max(0.02, deep - wall.face - cd - 0.5));
        const counters = layout.run(wall, ['counter-1.6m'], { gap, clear: 0, exempt: true });
        // Stools only where there is room to serve from behind the counter; a bar Zone drawn as
        // the space behind a counter that is itself a low Wall is only for whoever serves.
        if (gap < 0.9) return;
        for (const counter of counters) {
            const [w, d] = footprint('counter-1.6m');
            const along: Vec2 = [-counter.front[1], counter.front[0]];
            for (let x = -w / 2 + 0.3; x <= w / 2 - 0.3 + 1e-9; x += 0.6)
                layout.one({
                    type: 'stool-bar',
                    at: add(add(counter.at, scale(along, x)), scale(counter.front, d / 2 + 0.15)),
                    front: neg(counter.front),
                    exempt: true,
                });
        }
    },

    booth(layout) {
        const front = layout.entrance();
        // Only the front is kept clear: a booth's other sides face its neighbours or the hall.
        layout.keepClearOnly(front);
        const closed = layout.sides.filter((s) => s.kind !== 'open');
        const out = front ? neg(front.inward) : neg(layout.v);
        // The counter at the front, facing the aisle; where along the front each thing stands.
        const taken: Span[] = [];
        if (front) {
            const [own, d] = footprint('counter-1.6m');
            const place = [0.5, 0.25, 0.75][Math.floor(layout.pick() * 3)]!;
            const roomy = layout.stand ? counterEnd(front.length) : COUNTER_END;
            const counterAt = (t: number, length: number, end = roomy): boolean => {
                const along = Math.min(
                    Math.max(t * front.length, length / 2 + end),
                    front.length - length / 2 - end,
                );
                const at = add(
                    add(front.a, scale(front.along, along)),
                    scale(front.inward, front.face + d / 2 + COUNTER_SET_BACK),
                );
                const item = { type: 'counter-1.6m', length, at, front: out, exempt: true };
                if (!layout.one(item)) return false;
                taken.push([along - length / 2, along + length / 2]);
                return true;
            };
            // On a stand it is made to the front (ADR-0044), the Type's own length elsewhere.
            const tries = [place, 0.5, 0.25, 0.75].flatMap((t) => {
                const length = layout.stand ? standCounter(front.length, t) : own;
                return length === undefined ? [] : [{ t, length }];
            });
            const stands = tries.some(({ t, length }) => counterAt(t, length));
            // Something stands in the way of that (a store, a pillar's Zone): the longest that
            // goes beside it, up to the front's corners if need be, rather than no counter.
            if (!stands && layout.stand) {
                const { min } = objectType('counter-1.6m')!.stretch!;
                const longest = Math.max(0, ...tries.map(({ length }) => length));
                const lengths = Array.from(
                    { length: Math.max(0, Math.round((longest - min) * 10) + 1) },
                    (_, i) => tenths(longest - i / 10),
                ).map((length) => (Math.abs(length - own) < 0.05 ? own : length));
                lengths.some((length) =>
                    [roomy, COUNTER_END].some((end) =>
                        tries.some((at) => length <= at.length && counterAt(at.t, length, end)),
                    ),
                );
            }
        }
        // A stand's display column and brochure rack (ADR-0043) at the front's corners, facing the aisle,
        // as long as a way in stays open beside the counter.
        if (front && layout.stand) {
            const extras = layout.pick() < 0.5 ? STAND_EXTRAS : [...STAND_EXTRAS].reverse();
            for (const type of extras) {
                const [w, d] = footprint(type);
                for (const along of [w / 2 + CORNER_INSET, front.length - w / 2 - CORNER_INSET]) {
                    const span: Span = [along - w / 2, along + w / 2];
                    if (widestGap(front.length, [...taken, span]) < WAY_IN - 1e-6) continue;
                    const at = add(
                        add(front.a, scale(front.along, along)),
                        scale(front.inward, front.face + d / 2 + EXTRAS_SET_BACK),
                    );
                    if (layout.one({ type, at, front: out, exempt: true })) {
                        taken.push(span);
                        break;
                    }
                }
            }
        }
        const back = front ? layout.opposite(front) : undefined;
        const shelves = layout.pick() < 0.5;
        const types = shelves ? ['shelf-1.2m', 'shelf-0.9m', 'shelf-0.6m'] : ['cabinet-0.8m'];
        if (back && (!layout.stand || closed.includes(back))) layout.run(back, types);
        // On a stand, one along each of its other closed sides too, so the booth stays open, at
        // the end away from the front so the way in stays clear.
        // Where a unit there would face into the back run, a plant stands in that corner instead.
        let plants = 0;
        if (layout.stand)
            for (const side of closed
                .filter((s) => s !== back)
                .sort((a, b) => b.length - a.length)) {
                const run = front ? fromFarEnd(side, front) : side;
                if (layout.run(run, types, { max: 1 }).length === 0 && layout.sidePlant(run))
                    plants++;
            }
        layout.cornerPlants({ max: 1 - plants });
        if (layout.area >= 20) {
            // A sofa against a closed side; on a big stand, an island or a sponsor's, a lounge
            // 1 m in from an open side, its back one too, kept clear (`DOOR_CLEAR`), with a plant
            // at each end of the sofa: nothing backs onto an aisle.
            const sides = layout.sides.filter(
                (s) =>
                    s !== front &&
                    (layout.stand
                        ? s !== back || s.kind === 'open'
                        : s !== back && s.kind !== 'open'),
            );
            const room = DOOR_CLEAR + footprint('plant-pot')[0] + 0.15;
            for (const side of sides.sort((a, b) => b.length - a.length)) {
                const open = side.kind === 'open';
                // An open side's ends are clear of the open sides across them too, plants and all.
                const along = open ? trimmed(side, room) : side;
                const gap = open ? DOOR_CLEAR + 0.05 : 0.01;
                const [sofa] = along ? layout.run(along, ['sofa-2m'], { max: 1, gap }) : [];
                if (!sofa) continue;
                if (layout.stand) layout.plantsBeside(sofa);
                break;
            }
        }
        if (layout.area >= 12) {
            const reach = 0.35 + 0.15;
            const { x0, x1, y0, y1 } = layout.extent();
            const spots: Vec2[] = [];
            for (let y = (y0 + y1) / 2, k = 0; k < 5; k++, y += (k % 2 ? 1 : -1) * k * 0.4)
                for (const x of [(x0 + x1) / 2, x0 + 1.2, x1 - 1.2]) spots.push([x, y]);
            for (const [x, y] of spots) {
                const centre = layout.at(x, y);
                const { u } = layout;
                if (
                    layout.group([
                        { type: 'table-cafe-0.7m', at: centre, front: out },
                        { type: 'stool', at: add(centre, scale(u, reach)), front: neg(u) },
                        { type: 'stool', at: add(centre, scale(u, -reach)), front: u },
                    ])
                )
                    break;
            }
        }
    },

    lounge(layout) {
        const { v } = layout;
        const [w, d] = footprint('sofa-2m');
        const between = 1.2;
        const depth = 2 * d + between;
        const plant = footprint('plant-pot')[0];
        layout.grid([w + plant + 0.3, depth], [w + plant + 0.3 + AISLE, depth + AISLE], (x, y) => [
            {
                type: 'sofa-2m',
                at: layout.at(x - (plant + 0.3) / 2, y - depth / 2 + d / 2),
                front: v,
            },
            {
                type: 'sofa-2m',
                at: layout.at(x - (plant + 0.3) / 2, y + depth / 2 - d / 2),
                front: neg(v),
            },
            { type: 'plant-pot', at: layout.at(x + w / 2 + 0.15, y), front: neg(v) },
        ]);
    },

    plants(layout) {
        const size = footprint('plant-pot')[0];
        // A plant on each side of every door in the Zone's sides, against the Wall.
        for (const side of layout.sides)
            for (const door of side.doors)
                for (const sign of [-1, 1]) {
                    const t = door.t + sign * (door.width / 2 + 0.2 + size / 2 + 0.05);
                    const at = add(
                        add(side.a, scale(side.along, t)),
                        scale(side.inward, side.face + size / 2 + 0.05),
                    );
                    layout.one({ type: 'plant-pot', at, front: side.inward });
                }
        layout.cornerPlants({ chance: 0.8 });
    },
};
