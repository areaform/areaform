// Document model, schema version 1. See CONTEXT.md for the meaning of each term.

export type Id = string;

/** Metres, Space-local, Y-up (ADR-0002). */
export type Vec2 = [number, number];

/** Closed ring, first point not repeated. Outer rings CCW, holes CW. */
export type Ring = Vec2[];

export interface Shape {
    outer: Ring;
    holes?: Ring[];
}

/** Texts in Content Languages other than the default, by BCP 47 tag, e.g. `{ pl: 'Stoisko 1' }`. */
export type Translations = Record<string, string>;

/**
 * The Content Languages a Space's own text is written in (ADR-0011). `label` and `name` fields
 * are in `default`; `others` are offered as translations. Tags are BCP 47 (`pl`, `pt-BR`).
 */
export interface ContentLanguages {
    default: string;
    others?: string[];
}

/**
 * Where a Space lies on Earth: the latitude and longitude, in degrees, of the plan's origin
 * `[0, 0]`, and `bearing`, the compass direction of the plan's +Y axis in degrees clockwise
 * from north (0: up on the plan is north; 90: east).
 */
export interface Georeference {
    origin: { lat: number; lng: number };
    bearing: number;
}

export interface AreaformDocument {
    schemaVersion: 1;
    id: Id;
    name: string;
    /** `name` in other Content Languages. */
    names?: Translations;
    /** Absent in Documents made before Content Languages: the default language is then unknown. */
    languages?: ContentLanguages;
    kind: string;
    units: 'm';
    grid: { step: number; snap: boolean };
    /** Where the Space lies on Earth; absent when it has not been placed. */
    geo?: Georeference;
    /**
     * The owner's own Zone Categories (ADR-0018): read before the Preset's, so one with a Preset
     * category's id renames or recolours it. Absent when the Space has none.
     */
    categories?: Category[];
    /**
     * The owner's brand colour, `#rrggbb` (ADR-0033): what the View's `--af-accent` is when the
     * page sets none, for pressed buttons, the route and the accent parts of Objects outside any
     * Zone. Areaform's own when absent.
     */
    accent?: string;
    levels: Level[];
    connections: Connection[];
    meta?: Record<string, unknown>;
}

/** A Zone Category the owner defined: what `Zone.category` stores, its name, colour and icon. */
export interface Category {
    /** What a Zone's `category` stores; unique among the Space's categories. */
    id: string;
    /** The name in the default Content Language, e.g. "Bakery". */
    label: string;
    /** `label` in other Content Languages. */
    labels?: Translations;
    /** The Zones' fill, `#rrggbb`; the outline is drawn a shade darker. The Theme's when absent. */
    color?: string;
    /** An icon from the collection by its id (`coffee`, `shirt`…); an unknown id shows none. */
    icon?: string;
}

export interface Level {
    id: Id;
    name: string;
    /** `name` in other Content Languages. */
    names?: Translations;
    group?: string;
    ordinal: number;
    elevation: number;
    height: number;
    outline: Shape;
    wallNodes: WallNode[];
    walls: Wall[];
    openings: Opening[];
    zones: Zone[];
    obstacles: Obstacle[];
    underlays: Underlay[];
    /** The cameras saved on this Level, in the order a tour flies through them (ADR-0025). */
    viewpoints?: Viewpoint[];
    /** Furniture and pot plants standing on this Level's floor, for looks only (ADR-0040). */
    objects?: PlacedObject[];
}

/**
 * An Object: a thing from the built-in catalogue standing on a Level's floor, such as a shelf or
 * a desk (ADR-0040). For looks only: it never changes routes.
 */
export interface PlacedObject {
    id: Id;
    /** Its Object Type's id in the catalogue (`@areaform/objects`), such as `shelf-1.2m`. */
    type: string;
    /** The centre of its footprint, plan metres. */
    position: Vec2;
    /**
     * Degrees counter-clockwise, seen from above, from 0 up to (not including) 360: at 0 its front
     * faces south, down the 2D plan; 90 east, 180 north, 270 west. Commands keep it to a tenth of
     * a degree (ADR-0040 update 2026-12-08).
     */
    rotation: number;
    /**
     * Its length along its own X (its width at rotation 0), metres, for a Type that stretches
     * (ADR-0044); the Type's own when absent. The catalogue gives each such Type its range.
     */
    length?: number;
}

/**
 * The most a Viewpoint may tilt from straight down, degrees: the 3D view stops the camera just above
 * the floor, so it never looks from underneath.
 */
export const MAX_VIEWPOINT_TILT = 87;

/**
 * A camera saved on a Level for the 3D view: the floor point it looks at, from which side and how
 * steeply, and how far away. Unlike the rest of the format its angles are compass degrees, so a
 * person or an AI can write one by hand ("from the south-east, 45° down").
 */
export interface Viewpoint {
    id: Id;
    /** Shown in the Editor's list, e.g. "Entrance A". */
    name?: string;
    /** The point on the floor it looks at, metres. */
    target: Vec2;
    /** Degrees, the compass direction it looks towards: 0 north (+Y), 90 east (+X). */
    bearing: number;
    /** Degrees from straight down (0) towards level with the floor, at most `MAX_VIEWPOINT_TILT`. */
    tilt: number;
    /** Metres from the target. */
    distance: number;
    /** Seconds a tour takes to fly here; 3 when absent. */
    flight?: number;
    /** Seconds a tour stays here; 2 when absent. */
    pause?: number;
}

export interface WallNode {
    id: Id;
    position: Vec2;
}

/** Centre-line edge between two Wall Nodes (ADR-0001). */
export interface Wall {
    id: Id;
    a: Id;
    b: Id;
    thickness: number;
    height?: number;
}

/**
 * What an Opening is. Doors, entrances, passages and emergency exits are ways through a Wall; a
 * window is for looks only (ADR-0037): glass between its sill and top, never on a route.
 */
export type OpeningKind = 'door' | 'entrance' | 'passage' | 'emergency-exit' | 'window';

/** A window's sill and top when the Opening gives none, metres above the floor (ADR-0037). */
export const WINDOW_SILL = 0.9;
export const WINDOW_TOP = 2.1;

interface OpeningBase {
    id: Id;
    kind: OpeningKind;
    width: number;
    /**
     * For doors, the jamb the leaf hangs from: `start` is the end nearer the Wall's `a` node (or,
     * for a free Opening, the end behind its angle). Absent means `start`.
     */
    hinge?: 'start' | 'end';
    /**
     * For doors, the side the leaf opens to, looking from `start` to `end`. Absent means `left`.
     */
    swing?: 'left' | 'right';
    /** For windows, the sill's height above the floor, metres; `WINDOW_SILL` when absent. */
    sill?: number;
    /** For windows, the top's height above the floor, metres, at most the Wall's; `WINDOW_TOP` when absent. */
    top?: number;
}

/** Whether visitors pass through the Opening: every kind but a window (ADR-0037). */
export const walksThrough = (opening: { kind: OpeningKind }): boolean => opening.kind !== 'window';

/** Zone Categories people walk through: nothing but plants and small pieces stands in one. */
export const WALKWAY_CATEGORIES: ReadonlySet<string> = new Set([
    'aisle',
    'corridor',
    'mall',
    'walkway',
    'road',
    'entrance',
    'hall',
]);

export interface HostedOpening extends OpeningBase {
    host: 'wall';
    wallId: Id;
    /** Metres from the Wall's `a` node to the Opening's centre. */
    offset: number;
}

export interface FreeOpening extends OpeningBase {
    host: 'free';
    position: Vec2;
    /** Radians, CCW from +X. */
    angle: number;
}

export type Opening = HostedOpening | FreeOpening;

export interface Zone {
    id: Id;
    shape: Shape;
    label?: string;
    /** `label` in other Content Languages. */
    labels?: Translations;
    labelAnchor?: Vec2;
    /** Font height of the label, metres: the largest it is drawn; it shrinks to fit inside the Zone. */
    labelSize?: number;
    /** Colour of the label text (a CSS colour); the renderer's Theme decides when absent. */
    labelColor?: string;
    /**
     * The colour of the accent parts of the Objects standing in it (a CSS colour, ADR-0040): ahead
     * of the brand colour, or of the Zone's own in Kinds with tenants. The usual rule when absent.
     */
    objectColor?: string;
    category?: string;
    restricted?: boolean;
    /** Walk-around Zone: visitors' routes go around it, not through it (ADR-0017). */
    walkAround?: boolean;
    /**
     * Inner Space: the Space shown inside this Zone, such as a shop's own plan in a shopping
     * centre's unit (Inner Space, CONTEXT.md). Only the outer Space's owner names it.
     */
    innerSpace?: InnerSpaceRef;
    style?: { fill?: string; stroke?: string; opacity?: number };
    /** A stand built on it from its outline (ADR-0043): a booth's walls, posts and fascia. */
    stand?: ZoneStand;
    data?: Record<string, unknown>;
}

/** A stand's sides switched by hand: by the index in `shape.outer` of the point each starts at, `true` open. */
export type StandSides = Record<number, boolean>;

/** A Zone's stand (ADR-0043): settings only; it is built from the Zone's outline when drawn. */
export interface ZoneStand {
    /** The style; `shell` (a shell scheme) only, for now. */
    style: 'shell';
    /**
     * Sides switched by hand, by the index in `shape.outer` of the point each starts at: `true`
     * open, `false` closed. A side not listed is worked out from its neighbours (`zoneSides`).
     */
    sides?: StandSides;
    /** The text on its fascia; when absent, the booth's name as on the floor (a host's, else `label`). */
    fascia?: string;
    /** The height of its panels and posts, metres; `STAND_HEIGHT` when absent. */
    height?: number;
}

/** A stand's height when it sets none, metres: what exhibitions rent (ADR-0043). */
export const STAND_HEIGHT = 2.5;
/** The lowest and highest a stand may be, metres. */
export const MIN_STAND_HEIGHT = 1;
export const MAX_STAND_HEIGHT = 6;
/**
 * How far in from a closed side a stand's posts reach, metres, its panels within them: furniture
 * stands clear of this, and the 3D posts are this square (ADR-0043).
 */
export const STAND_DEPTH = 0.05;

/** A Zone's Inner Space: which Space it is, and where its plan lies in the outer one. */
export interface InnerSpaceRef {
    /** The Space's id: a hosted `sp_…` id, or the host's own name for a plan it loads itself. */
    space: string;
    /** Where the Inner Space's coordinates lie in this Space's; absent, it is shown on its own. */
    fit?: InnerSpaceFit;
}

/**
 * Places an Inner Space's point `p` at `rotate(p, rotation) + [x, y]` in the outer Space: both are
 * in metres, so there is no scale. `rotation` in radians, counter-clockwise.
 */
export interface InnerSpaceFit {
    x: number;
    y: number;
    rotation: number;
}

export interface Obstacle {
    id: Id;
    shape: Shape;
    kind: 'column' | 'shaft' | 'void' | 'other';
}

export interface Connection {
    id: Id;
    kind: 'stairs' | 'elevator' | 'escalator' | 'ramp';
    name?: string;
    /** `name` in other Content Languages. */
    names?: Translations;
    stops: Stop[];
    bidirectional: boolean;
    accessible?: boolean;
}

export interface Stop {
    levelId: Id;
    shape: Shape;
    entry?: Vec2;
}

/**
 * A reference image. Pixels grow right and down; a pixel maps to the plan as
 * `position + rotate(rotation) · [x · scale, −y · scale]`, so `position` is where the
 * image's top-left corner lies.
 */
export interface Underlay {
    id: Id;
    /** URL or asset id, resolved by the host; the core never stores image data. */
    src: string;
    position: Vec2;
    /** Metres per image pixel. */
    scale: number;
    /** Radians, CCW. */
    rotation: number;
    opacity: number;
    /** Locked Underlays cannot be picked or moved on the canvas. */
    locked: boolean;
    /**
     * Image size in pixels, recorded when the image is added. Without it the Underlay still
     * renders but cannot be picked on the canvas (its extent is unknown).
     */
    size?: Vec2;
}
