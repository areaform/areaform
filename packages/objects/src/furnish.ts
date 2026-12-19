// Furnish (ADR-0040, update 2026-12-09): a proposal of Objects for one Zone, from fixed rules per
// Zone Category, never AI, so the same Zone, direction and variant always give the same layout.
// Rows run along the Zone's longest side unless a direction is given (the Editor's edge pick).
// Every Object proposed is checked as the Problems check it: on the floor and inside the Zone,
// clear of Walls, Stops, doors, open sides, Zones inside this one and each other.
import {
    boundingBox,
    DOOR_CLEAR,
    doorClearArea,
    rectangle,
    WALKWAY_CATEGORIES as WALKWAYS,
    locateInShape,
    newId,
    normalRotation,
    objectRing,
    resolveOpening,
    ringsOverlap,
    ringWithinShape,
    signedArea,
    walksThrough,
    type AreaformDocument,
    type Command,
    type Id,
    type Level,
    type PlacedObject,
    type Ring,
    type Vec2,
    type Zone,
} from '@areaform/core';
import { objectType, UNKNOWN_SIZE } from './catalogue.ts';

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
    /** The direction the rows run along, radians CCW from +X; the Zone's longest side when absent. */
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

/** The rule a Zone gets in a Space of `kind`, or undefined when Furnish has none for it. */
export function furnishRule(kind: string, category: string | undefined): FurnishRule | undefined {
    if (!category) return undefined;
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
    const rule = furnishRule(doc.kind, zone.category);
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

type Side = {
    a: Vec2;
    b: Vec2;
    length: number;
    /** Along the side, unit. */
    along: Vec2;
    /** Into the Zone, unit. */
    inward: Vec2;
    /** A Wall along it, a neighbouring Zone beyond it, or open to a walkway. */
    kind: 'wall' | 'neighbour' | 'open';
    /** How far in from the side a Wall's face stands, metres (0 without one). */
    face: number;
    /** It has a door or an entrance in it. */
    door: boolean;
    /** Where along the side each of its doors is, metres from `a`, and how wide. */
    doors: { t: number; width: number; kind: string }[];
};

/** An Object Furnish means to place: its Type, centre and the way its front faces. */
type Placing = { type: string; at: Vec2; front: Vec2; exempt?: boolean };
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
    readonly sides: Side[];
    /** Along the rows and across them, unit. */
    readonly u: Vec2;
    readonly v: Vec2;
    readonly centre: Vec2;
    readonly area: number;
    readonly pick: () => number;
    private readonly rings: { ring: Ring; tucks: boolean }[] = [];
    private readonly blocked: Ring[] = [];
    private readonly openStrips: Ring[] = [];
    private readonly keepOut: Ring[] = [];
    private restricted: Zone[] = [];

    private readonly level: Level;
    private readonly zone: Zone;

    constructor(doc: AreaformDocument, level: Level, zone: Zone, options: FurnishOptions) {
        this.level = level;
        this.zone = zone;
        const angle = options.direction ?? longestSide(zone);
        this.u = [Math.cos(angle), Math.sin(angle)];
        this.v = [-this.u[1], this.u[0]];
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
            const ring = objectRing(object, footprint(object.type), 0.01);
            const box = boundingBox(ring);
            if (box.maxX < near.minX || box.minX > near.maxX) continue;
            if (box.maxY < near.minY || box.minY > near.maxY) continue;
            this.rings.push({ ring, tucks: objectType(object.type)?.tucks === true });
        }

        const nodes = new Map(level.wallNodes.map((n) => [n.id, n.position]));
        const walls = level.walls.flatMap((wall) => {
            const a = nodes.get(wall.a);
            const b = nodes.get(wall.b);
            return a && b ? [{ a, b, thickness: wall.thickness }] : [];
        });
        for (const wall of walls) {
            const length = Math.hypot(wall.b[0] - wall.a[0], wall.b[1] - wall.a[1]);
            if (length < 1e-6) continue;
            const along: Vec2 = [
                (wall.b[0] - wall.a[0]) / length,
                (wall.b[1] - wall.a[1]) / length,
            ];
            this.blocked.push(
                rectangle(scale(add(wall.a, wall.b), 0.5), along, length, wall.thickness),
            );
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

        const doors = level.openings.filter(walksThrough).flatMap((opening) => {
            const at = resolveOpening(level, opening);
            const thickness =
                opening.host === 'wall'
                    ? (level.walls.find((w) => w.id === opening.wallId)?.thickness ?? 0)
                    : 0;
            return at ? [{ ...at, width: opening.width, kind: opening.kind, thickness }] : [];
        });
        this.sides = this.readSides(walls, doors);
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

    /** Each side of the Zone's outline, with what is along it and beyond it. */
    private readSides(
        walls: { a: Vec2; b: Vec2; thickness: number }[],
        doors: { position: Vec2; angle: number; width: number; kind: string }[],
    ): Side[] {
        const ring = this.zone.shape.outer;
        const ccw = signedArea(ring) > 0;
        return ring.flatMap((a, i): Side[] => {
            const b = ring[(i + 1) % ring.length]!;
            const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
            if (length < 0.05) return [];
            const along: Vec2 = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
            const inward: Vec2 = ccw ? [-along[1], along[0]] : [along[1], -along[0]];
            // How much of the side a Wall runs along, and where the Wall's face is.
            let covered = 0;
            let face = 0;
            for (const wall of walls) {
                const wl = Math.hypot(wall.b[0] - wall.a[0], wall.b[1] - wall.a[1]);
                if (wl < 1e-6) continue;
                const wd: Vec2 = [(wall.b[0] - wall.a[0]) / wl, (wall.b[1] - wall.a[1]) / wl];
                if (Math.abs(Math.abs(dot(wd, along)) - 1) > 0.004) continue; // not parallel (~5°)
                const offA = dot([wall.a[0] - a[0], wall.a[1] - a[1]], inward);
                const offB = dot([wall.b[0] - a[0], wall.b[1] - a[1]], inward);
                if (Math.max(Math.abs(offA), Math.abs(offB)) > wall.thickness / 2 + 0.2) continue;
                const t0 = dot([wall.a[0] - a[0], wall.a[1] - a[1]], along);
                const t1 = dot([wall.b[0] - a[0], wall.b[1] - a[1]], along);
                const overlap = Math.min(length, Math.max(t0, t1)) - Math.max(0, Math.min(t0, t1));
                if (overlap <= 0) continue;
                covered += overlap;
                face = Math.max(face, (offA + offB) / 2 + wall.thickness / 2);
            }
            const inSide = doors.flatMap((d) => {
                const rel: Vec2 = [d.position[0] - a[0], d.position[1] - a[1]];
                const t = dot(rel, along);
                return t > -0.2 && t < length + 0.2 && Math.abs(dot(rel, inward)) < 0.4
                    ? [{ t, width: d.width, kind: d.kind }]
                    : [];
            });
            const door = inSide.length > 0;
            const kind: Side['kind'] = covered >= length * 0.5 ? 'wall' : this.beyond(a, b, inward);
            return [
                { a, b, length, along, inward, kind, face: Math.max(face, 0), door, doors: inSide },
            ];
        });
    }

    /** What lies just outside the middle of a side: a neighbour's Zone, a walkway or nothing. */
    private beyond(a: Vec2, b: Vec2, inward: Vec2): Side['kind'] {
        const probe = add(scale(add(a, b), 0.5), scale(inward, -0.3));
        // Beyond the building's edge with no Wall drawn: nothing to back onto.
        if (locateInShape(probe, this.level.outline) === 'outside') return 'open';
        const holders = this.level.zones.filter(
            (z) =>
                z.id !== this.zone.id &&
                locateInShape(probe, z.shape) !== 'outside' &&
                // Not a Zone this one lies inside (the hall round a booth).
                locateInShape(this.centre, z.shape) === 'outside',
        );
        return holders.some((z) => !WALKWAYS.has(z.category ?? '')) ? 'neighbour' : 'open';
    }

    /** Keeps only `side` clear (when it is open), and no other open side. */
    keepClearOnly(side: Side | undefined) {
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
        for (const s of this.sides) if (s.kind === 'open' && s !== side) s.kind = 'neighbour';
    }

    /** The Object `item` would be, if it fits: inside the Zone and clear of everything. */
    fits(item: Placing, others: { ring: Ring; tucks: boolean }[] = []): PlacedObject | undefined {
        const object: PlacedObject = {
            id: '',
            type: item.type,
            position: item.at,
            rotation: rotationFacing(item.front),
        };
        const size = footprint(item.type);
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
        return object;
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
                ring: objectRing(object, footprint(item.type), 0.01),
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
            this.keepOut.push(objectRing(object, footprint(object.type), -margin));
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
            this.localBox(
                objectRing(
                    {
                        id: '',
                        type: item.type,
                        position: item.at,
                        rotation: rotationFacing(item.front),
                    },
                    footprint(item.type),
                ),
            ),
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
            this.localBox(objectRing(o, footprint(o.type), -margin)),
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
                            taken.push(this.localBox(objectRing(o, footprint(o.type), -margin)));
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
        const [w, d] = footprint(item.type);
        const along: Vec2 = [-item.front[1], item.front[0]];
        const centre = add(item.at, scale(item.front, d / 2 + depth / 2));
        this.keepOut.push(rectangle(centre, along, w, depth));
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
        side: Side,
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
                    type,
                    at: add(
                        add(side.a, scale(side.along, t + w / 2)),
                        scale(side.inward, side.face + gap + d / 2),
                    ),
                    front: side.inward,
                    exempt,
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

    /** The side visitors come in through: a door, else the longest open side. */
    entrance(): Side | undefined {
        const withDoor = this.sides.filter((s) => s.door);
        if (withDoor.length > 0) return withDoor.reduce((m, s) => (s.length > m.length ? s : m));
        const open = this.sides.filter((s) => s.kind === 'open');
        if (open.length > 0) return open.reduce((m, s) => (s.length > m.length ? s : m));
        return undefined;
    }

    /** The side most nearly facing `side` across the Zone. */
    opposite(side: Side): Side | undefined {
        return this.sides
            .filter((s) => s !== side)
            .reduce<Side | undefined>(
                (best, s) =>
                    !best || dot(s.inward, side.inward) < dot(best.inward, side.inward) ? s : best,
                undefined,
            );
    }
}

/** The centre of a ring's area (its vertices' mean for a degenerate one). */
function ringCentre(ring: Ring): Vec2 {
    let a = 0;
    let cx = 0;
    let cy = 0;
    ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length]!;
        const cross = p[0] * q[1] - q[0] * p[1];
        a += cross;
        cx += (p[0] + q[0]) * cross;
        cy += (p[1] + q[1]) * cross;
    });
    if (Math.abs(a) < 1e-9)
        return [
            ring.reduce((s, p) => s + p[0], 0) / ring.length,
            ring.reduce((s, p) => s + p[1], 0) / ring.length,
        ];
    return [cx / (3 * a), cy / (3 * a)];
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
        const table = (centre: Vec2, along: Vec2, across: Vec2) => [
            { type: 'table-meeting-2.4m', at: centre, front: across } as Placing,
            ...[-0.8, 0, 0.8].flatMap((x) => [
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
            ]),
        ];
        // In the middle, or moved a little off it (out of a door's clear space); along the
        // direction first, turned across it in a room too short for that.
        const shifts = [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75];
        const tries = [
            ...shifts
                .flatMap((s) => [layout.at(0, s), layout.at(s, 0)])
                .map((c) => table(c, u, neg(v))),
            ...shifts.flatMap((s) => [layout.at(0, s), layout.at(s, 0)]).map((c) => table(c, v, u)),
        ];
        tries.some((placing) => layout.group(placing));
        layout.cornerPlants({ chance: 0.5 });
    },

    kitchen(layout) {
        // Counters along the longest Wall with no door in it, else along a neighbour.
        const backs = (kind: Side['kind']) =>
            layout.sides
                .filter((s) => s.kind === kind && !s.door)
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

    shop(layout, zone) {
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
                    type,
                    at: add(layout.at(0, 0), scale(along, (i - (n - 1) / 2) * w)),
                    front: across,
                    exempt: true,
                });
            return;
        }
        const door = layout.entrance();
        // The counter by the entrance, to one side, facing into the shop.
        if (door) {
            const fromStart = layout.pick() < 0.5;
            const [w] = footprint('counter-1.6m');
            for (let t = 0.4 + w / 2; t < door.length - w / 2; t += 0.2) {
                const along = fromStart ? t : door.length - t;
                const at = add(
                    add(door.a, scale(door.along, along)),
                    scale(door.inward, door.face + DOOR_CLEAR + 0.4),
                );
                const item: Placing = { type: 'counter-1.6m', at, front: door.inward };
                if (layout.one(item)) {
                    layout.clearInFront(item);
                    break;
                }
            }
        }
        for (const side of layout.sides)
            if (side.kind !== 'open' && side !== door)
                layout.run(side, ['shelf-1.2m', 'shelf-0.9m', 'shelf-0.6m']);
        const { v } = layout;
        if (RAIL_CATEGORIES.has(zone.category ?? '')) {
            const [w, d] = footprint('rack-clothes-1.2m');
            layout.grid([2 * w, d], [2 * w + AISLE, d + AISLE], (x, y) => [
                { type: 'rack-clothes-1.2m', at: layout.at(x - w / 2, y), front: v },
                { type: 'rack-clothes-1.2m', at: layout.at(x + w / 2, y), front: v },
            ]);
        } else {
            const [w, d] = footprint('shelf-island-1.2m');
            layout.grid([2 * w, d], [2 * w + AISLE, d + AISLE], (x, y) => [
                { type: 'shelf-island-1.2m', at: layout.at(x - w / 2, y), front: v },
                { type: 'shelf-island-1.2m', at: layout.at(x + w / 2, y), front: v },
            ]);
        }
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
        const backs = (kind: Side['kind']) =>
            layout.sides
                .filter((s) => s.kind === kind && !s.door)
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
        const out = front ? neg(front.inward) : neg(layout.v);
        // The counter at the front, facing the aisle.
        if (front) {
            const [w, d] = footprint('counter-1.6m');
            const place = [0.5, 0.25, 0.75][Math.floor(layout.pick() * 3)]!;
            for (const t of [place, 0.5, 0.25, 0.75]) {
                const at = add(
                    add(
                        front.a,
                        scale(
                            front.along,
                            Math.min(
                                Math.max(t * front.length, w / 2 + 0.1),
                                front.length - w / 2 - 0.1,
                            ),
                        ),
                    ),
                    scale(front.inward, front.face + d / 2 + 0.3),
                );
                if (layout.one({ type: 'counter-1.6m', at, front: out, exempt: true })) break;
            }
        }
        const back = front ? layout.opposite(front) : undefined;
        if (back) {
            const shelves = layout.pick() < 0.5;
            layout.run(
                back,
                shelves ? ['shelf-1.2m', 'shelf-0.9m', 'shelf-0.6m'] : ['cabinet-0.8m'],
            );
        }
        layout.cornerPlants({ max: 1 });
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
        if (layout.area >= 20) {
            const sides = layout.sides.filter(
                (s) => s !== front && s !== back && s.kind !== 'open',
            );
            for (const side of sides.sort((a, b) => b.length - a.length))
                if (layout.run(side, ['sofa-2m'], { max: 1 }).length > 0) break;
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
