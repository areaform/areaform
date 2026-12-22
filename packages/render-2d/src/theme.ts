import type { AreaformDocument, Connection } from '@areaform/core';
import { categoryIcons } from './icons/categoryIcons.ts';
import { iconCollection, iconSvg } from './icons/collection.ts';
import { connectionIcons } from './icons/connectionIcons.ts';

/** A look for an item. Colours are CSS strings; `strokeWidth` is in screen pixels. */
export interface Style {
    fill?: string;
    stroke?: string;
    strokeWidth?: number;
    opacity?: number;
}

export interface Theme {
    outline: Style;
    zone: Style;
    /** Defaults per Zone Category, layered over `zone`. */
    categories: Record<string, Style>;
    restricted: Style;
    obstacle: Style;
    stop: Style;
    /** Colour of Connection icons (`stroke`) drawn in each Stop. */
    connectionIcon: Style;
    /** The SVG icon drawn in a Stop for each Connection kind (24 × 24, white, tinted). */
    connectionIcons: Record<Connection['kind'], string>;
    /** Largest Connection icon, metres; smaller Stops get a smaller icon. */
    connectionIconSize: number;
    /**
     * The SVG icon drawn above a Zone's name, by Zone Category id: a one-colour silhouette in the
     * name's colour, whatever colours the SVG uses. `''` leaves a category without one.
     */
    categoryIcons: Record<string, string>;
    /** Largest Zone icon, metres: twice the name's height, at most this. */
    zoneIconSize: number;
    /** Widest host logo on a Zone, metres; a logo is as tall as an icon would be. */
    zoneLogoSize: number;
    wall: Style;
    /**
     * A stand's closed sides (ADR-0043): a thin band just inside the booth's edge, lighter than
     * `wall`, so it is never taken for the building's.
     */
    stand: Style;
    /** How wide a stand's closed side is drawn, metres: about a panel's thickness, under a Wall's. */
    standWidth: number;
    opening: Style;
    /** Merged over `opening` for emergency exits. */
    emergencyExit: Style;
    label: Style;
    /**
     * A band round every Zone name and icon, so lines and furniture under them never cross the
     * text (ADR-0010 update): `width` in screen pixels (0: none), in the colour of the Zone the
     * name is in, or `color` for every name.
     */
    labelHalo: { width: number; color?: string };
    /** Grid lines (`stroke`, `opacity`); every fifth line is drawn twice as strong. */
    grid: Style;
    /** The rulers along the canvas's edges: strip (`fill`, `opacity`), ticks and numbers (`stroke`). */
    ruler: Style;
    /** The mark at the origin, 0/0 (`stroke`, `strokeWidth`). */
    origin: Style;
    highlight: Style;
    /** Merged over a focused Zone's look (`focus`): its outline drawn thick, its colours kept. */
    focus: Style;
    /** Every other Zone while some are focused: pale and grey, whatever its category. */
    unfocused: Style;
    /** Names and icons of the Zones `unfocused` covers, 0–1. */
    unfocusedLabelOpacity: number;
    /** Default label height, metres. */
    labelSize: number;
    /** Labels smaller than this on screen are not drawn. */
    minLabelPx: number;
    /** Openings and Obstacles smaller than this on screen are not drawn. */
    minFeaturePx: number;
    /** Depth drawn for a free Opening, which has no Wall to take a thickness from. */
    freeOpeningDepth: number;
    /** Furniture in the Editor (ADR-0040): each Object's footprint, to place and move it by. */
    object: Style;
    /** The bar along an Object's front in the Editor (`stroke`, `strokeWidth` in pixels). */
    objectFront: Style;
    /** Merged over `object` for pot plants, drawn round. */
    plant: Style;
    /** Furniture for visitors, in place of `object`: faint, as the 2D plan is for finding the way. */
    objectFaint: Style;
}

export const defaultTheme: Theme = {
    outline: { fill: '#f7f6f2', stroke: '#9a9a96', strokeWidth: 1 },
    zone: { fill: '#dbe7f5', stroke: '#7d99bd', strokeWidth: 1, opacity: 1 },
    // A colour for every category the built-in Presets suggest, by family. Restricted Zones
    // (aisles, corridors, roads) are drawn in `restricted` over these.
    categories: {
        // Units that must not overlap: amber.
        booth: { fill: '#ffe8a8', stroke: '#c79a2c' },
        bay: { fill: '#fbe2b4', stroke: '#c08a34' },
        'fitting-room': { fill: '#fdebc2', stroke: '#c9a04a' },
        table: { fill: '#ffe8a8', stroke: '#c79a2c' },
        unit: { fill: '#ffe8a8', stroke: '#c79a2c' },
        anchor: { fill: '#e6ece0', stroke: '#93a283' },
        // Ways through: greys.
        aisle: { fill: '#eeeeea', stroke: '#c9c9c4' },
        corridor: { fill: '#eeeeea', stroke: '#c9c9c4' },
        hall: { fill: '#ebebe6', stroke: '#bdbdb6' },
        road: { fill: '#e2e2dd', stroke: '#a3a39c' },
        mall: { fill: '#f0efea', stroke: '#cfcec8' },
        parking: { fill: '#e4e6e8', stroke: '#9aa1a8' },
        'car-ramp': { fill: '#dcdfe2', stroke: '#8d949b' },
        // Rooms to work in: greens.
        room: { fill: '#e3f0e1', stroke: '#86a982' },
        'meeting-room': { fill: '#d6ead3', stroke: '#6f9a6a' },
        'open-space': { fill: '#edf5ea', stroke: '#a1bf97' },
        office: { fill: '#e3f0e1', stroke: '#86a982' },
        // Water: blues.
        kitchen: { fill: '#dcebf6', stroke: '#6f9cc2' },
        wc: { fill: '#d4e5f3', stroke: '#6390b8' },
        bathroom: { fill: '#d4e5f3', stroke: '#6390b8' },
        // Living and gathering: warm.
        living: { fill: '#f6e4d4', stroke: '#c08b5e' },
        bedroom: { fill: '#f4dfe4', stroke: '#b67f8d' },
        lounge: { fill: '#f6e4d4', stroke: '#c08b5e' },
        cafe: { fill: '#f6e4d4', stroke: '#c08b5e' },
        'dining-room': { fill: '#f8ece0', stroke: '#c9a283' },
        bar: { fill: '#ecd2bb', stroke: '#a8714a' },
        terrace: { fill: '#e6efd8', stroke: '#8fa56f' },
        'food-court': { fill: '#f8e6d6', stroke: '#c68f62' },
        stage: { fill: '#fbdcbc', stroke: '#d08a45' },
        // Serving visitors: teals.
        registration: { fill: '#d4eee8', stroke: '#5ea596' },
        info: { fill: '#d4eee8', stroke: '#5ea596' },
        reception: { fill: '#d4eee8', stroke: '#5ea596' },
        'first-aid': { fill: '#dcefe0', stroke: '#4f9a66' },
        checkout: { fill: '#d4eee8', stroke: '#5ea596' },
        department: { fill: '#e2f1ec', stroke: '#86b3a3' },
        // Goods behind the scenes: tans.
        storage: { fill: '#ece3d5', stroke: '#a8957a' },
        stockroom: { fill: '#ece3d5', stroke: '#a8957a' },
        staging: { fill: '#f1eadf', stroke: '#b5a58c' },
        'loading-dock': { fill: '#e5d9c6', stroke: '#9a8669' },
        service: { fill: '#ece3d5', stroke: '#a8957a' },
        print: { fill: '#ece3d5', stroke: '#a8957a' },
        // A shopping centre's shops, by what they sell: food warm, shopping lilac, home and
        // books tan, health green, technology blue, services teal, fun orange.
        restaurant: { fill: '#f6e4d4', stroke: '#c08b5e' },
        supermarket: { fill: '#e2f1ec', stroke: '#86b3a3' },
        fashion: { fill: '#ece4f4', stroke: '#9c86b8' },
        shoes: { fill: '#ece4f4', stroke: '#9c86b8' },
        beauty: { fill: '#f4dfe4', stroke: '#b67f8d' },
        jewellery: { fill: '#f4dfe4', stroke: '#b67f8d' },
        optics: { fill: '#ece4f4', stroke: '#9c86b8' },
        kids: { fill: '#fde9d9', stroke: '#d0946a' },
        'parents-room': { fill: '#fde9d9', stroke: '#d0946a' },
        home: { fill: '#efe6d8', stroke: '#ad9776' },
        books: { fill: '#efe6d8', stroke: '#ad9776' },
        cloakroom: { fill: '#efe6d8', stroke: '#ad9776' },
        sports: { fill: '#dcefe0', stroke: '#4f9a66' },
        pharmacy: { fill: '#dcefe0', stroke: '#4f9a66' },
        electronics: { fill: '#dde8f5', stroke: '#6f8fbf' },
        charging: { fill: '#dde8f5', stroke: '#6f8fbf' },
        press: { fill: '#e8eef7', stroke: '#7d93b8' },
        services: { fill: '#d4eee8', stroke: '#5ea596' },
        bank: { fill: '#d4eee8', stroke: '#5ea596' },
        'parcel-lockers': { fill: '#d4eee8', stroke: '#5ea596' },
        entrance: { fill: '#d4eee8', stroke: '#5ea596' },
        'customer-service': { fill: '#d4eee8', stroke: '#5ea596' },
        entertainment: { fill: '#fbdcbc', stroke: '#d08a45' },
        cinema: { fill: '#fbdcbc', stroke: '#d08a45' },
        // Offices and homes.
        'phone-booth': { fill: '#d6ead3', stroke: '#6f9a6a' },
        'server-room': { fill: '#e2e2dd', stroke: '#a3a39c' },
        'break-room': { fill: '#f6e4d4', stroke: '#c08b5e' },
        study: { fill: '#e3f0e1', stroke: '#86a982' },
        balcony: { fill: '#edf5ea', stroke: '#a1bf97' },
    },
    restricted: { fill: '#f6dcdc', stroke: '#c46a6a' },
    obstacle: { fill: '#8f8f8a', stroke: '#6b6b67', strokeWidth: 1 },
    stop: { fill: '#e6dcf3', stroke: '#7b5ea7', strokeWidth: 1.5 },
    connectionIcon: { stroke: '#5b3f8a' },
    connectionIcons,
    connectionIconSize: 1.2,
    categoryIcons,
    zoneIconSize: 1.2,
    zoneLogoSize: 2.4,
    wall: { fill: '#3b3b38' },
    stand: { fill: '#9a9a94' },
    standWidth: 0.06,
    opening: { fill: '#f7f6f2', stroke: '#3b3b38', strokeWidth: 1 },
    emergencyExit: { stroke: '#1f8a4c' },
    label: { fill: '#2b2b29' },
    labelHalo: { width: 2.5 },
    grid: { stroke: '#8a8a84', opacity: 0.22, strokeWidth: 1 },
    ruler: { fill: '#ffffff', stroke: '#5f5f5a', opacity: 0.92 },
    origin: { stroke: '#d0453a', strokeWidth: 1.5 },
    highlight: { stroke: '#ff6a00', strokeWidth: 3 },
    focus: { strokeWidth: 3, opacity: 1 },
    unfocused: { fill: '#efeeea', stroke: '#dddcd6', strokeWidth: 1, opacity: 1 },
    unfocusedLabelOpacity: 0.35,
    labelSize: 0.6,
    minLabelPx: 8,
    minFeaturePx: 2,
    freeOpeningDepth: 0.3,
    object: { fill: '#ffffff', stroke: '#6b6b67', strokeWidth: 1, opacity: 0.85 },
    objectFront: { stroke: '#3b3b38', strokeWidth: 2.5 },
    plant: { fill: '#cfe0c4', stroke: '#6f8f5c' },
    // A darker shade of whatever it stands on, so it reads on every Zone's colour.
    objectFaint: { fill: '#3b3b38', opacity: 0.08 },
};

/** Merges styles left to right; later defined values win, undefined values are skipped. */
export function mergeStyles(...styles: (Style | undefined)[]): Style {
    const merged: Style = {};
    for (const style of styles) {
        if (!style) continue;
        for (const [key, value] of Object.entries(style) as [keyof Style, never][]) {
            if (value !== undefined) merged[key] = value;
        }
    }
    return merged;
}

/**
 * `top` laid over `under` at `opacity` (0 to 1), as `#rrggbb`: what a see-through Zone looks like on
 * the floor. Colours not written `#rrggbb` come back as `top`.
 */
export function blend(top: string, under: string, opacity: number): string {
    const hex = /^#[0-9a-f]{6}$/i;
    if (opacity >= 1 || !hex.test(top) || !hex.test(under)) return top;
    const channel = (i: number) =>
        Math.round(
            parseInt(top.slice(i, i + 2), 16) * opacity +
                parseInt(under.slice(i, i + 2), 16) * (1 - opacity),
        )
            .toString(16)
            .padStart(2, '0');
    return `#${channel(1)}${channel(3)}${channel(5)}`;
}

/**
 * A Zone's colour as it shows on the floor, for the halo round its name (ADR-0010 update): its
 * fill laid over the floor at its opacity, or the floor where it has no fill.
 */
export function drawnZoneColor(style: Style, floor: string): string {
    return style.fill === undefined ? floor : blend(style.fill, floor, style.opacity ?? 1);
}

/** `#rrggbb` mixed towards black by `amount` (0 to 1): an outline a shade darker than its fill. */
export function darker(color: string, amount = 0.35): string {
    const channel = (i: number) =>
        Math.round(parseInt(color.slice(i, i + 2), 16) * (1 - amount))
            .toString(16)
            .padStart(2, '0');
    return `#${channel(1)}${channel(3)}${channel(5)}`;
}

const withCategories = new WeakMap<Theme, WeakMap<object, Theme>>();

/**
 * `theme` with the Space's own Zone Categories over it (ADR-0018): a category's colour fills its
 * Zones, outlined a shade darker, and its icon comes from the collection. One the Document leaves
 * without a colour or icon keeps the Theme's; an icon id the collection lacks shows none. The
 * same object for the same Theme and categories, so layouts cached by Theme stay valid.
 */
export function themeWithCategories(
    theme: Theme,
    doc: Pick<AreaformDocument, 'categories'>,
): Theme {
    const categories = doc.categories;
    if (!categories?.length) return theme;
    let byCategories = withCategories.get(theme);
    if (!byCategories) withCategories.set(theme, (byCategories = new WeakMap()));
    let themed = byCategories.get(categories);
    if (!themed) {
        themed = {
            ...theme,
            categories: { ...theme.categories },
            categoryIcons: { ...theme.categoryIcons },
        };
        for (const category of categories) {
            if (category.color)
                themed.categories[category.id] = {
                    fill: category.color,
                    stroke: darker(category.color),
                };
            if (category.icon !== undefined) {
                const body = Object.hasOwn(iconCollection, category.icon)
                    ? iconCollection[category.icon]
                    : undefined;
                themed.categoryIcons[category.id] = body ? iconSvg(body) : '';
            }
        }
        byCategories.set(categories, themed);
    }
    return themed;
}
