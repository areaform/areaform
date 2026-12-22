import type { Connection } from '@areaform/core';

/**
 * The parts of the 3D look the 2D Theme has no say in. Zones, Obstacles and Openings take their
 * colours from the 2D Theme, so a host's category colours apply in both views. Colours are CSS.
 */
export interface Theme3D {
    background: string;
    /** The top of the floor; the 2D Theme's Outline fill when absent. */
    floor?: string;
    /** The edge of the floor slab. */
    slab: string;
    /** The faces of Walls. */
    wall: string;
    /** The tops of Walls; the 2D Theme's Wall fill when absent, so from above it reads like the plan. */
    wallTop?: string;
    /**
     * The sides of Obstacles (a shaft, a column); a step darker than the Walls, so they stand out
     * as landmarks. Their tops take the 2D Theme's Obstacle fill, as on the plan.
     */
    obstacle: string;
    /**
     * Each Stop is a block in its Connection's colour, `height` metres tall (the Level's height when
     * absent), with the Connection's icon on top in `icon` (the 2D Theme's icon colour when absent).
     */
    connections: Record<Connection['kind'], { color: string; height?: number; icon?: string }>;
    /** Zone names on the floor; the 2D Theme's label fill when absent. A Zone's `labelColor` wins. */
    label?: string;
    /**
     * The band round every Zone name and icon (ADR-0010 update): `width` in screen pixels (0: none),
     * in the colour of the Zone the name is on, or `color` for every name. The 2D Theme's
     * `labelHalo` when absent.
     */
    labelHalo?: { width?: number; color?: string };
    /** Window glass (ADR-0037) and how much of what is behind it shows through, 0–1 opaque. */
    glass: { color: string; opacity: number };
    /**
     * Contact shadows at the foot of Walls, Obstacles and Stops (ADR-0039): `strength`, how much
     * darker the floor is right at the foot, 0–1 (0.25 when absent); `color`, the shadow's hue,
     * the floor's when absent.
     */
    shadow?: { color?: string; strength?: number };
    /**
     * Objects' colours (ADR-0040): `base` for most of their surface, `dark` for legs and frames,
     * `accent` for the parts that take the brand colour (a neutral grey until a host gives one: the
     * View gives the page's or the plan's `--af-accent`), and pot plants' `leaves` and `pot`.
     */
    objects: { base: string; dark: string; accent: string; leaves: string; pot: string };
    /**
     * Stands (ADR-0043): the `panel`s on a booth's closed sides and the `post`s and beams of its
     * frame, in light metal. Their fasciae take the booth's own colour.
     */
    stand: { panel: string; post: string };
}

/** A 3D Theme as a host gives it: any part of `defaultTheme3D`, and any of the Objects' colours. */
export type Theme3DOptions = Partial<Omit<Theme3D, 'objects'>> & {
    objects?: Partial<Theme3D['objects']>;
};

/** The 3D Theme with `options` laid over `defaultTheme3D`, the Objects' colours one by one. */
export const withTheme3D = (options: Theme3DOptions = {}): Theme3D => ({
    ...defaultTheme3D,
    ...options,
    objects: { ...defaultTheme3D.objects, ...options.objects },
});

export const defaultTheme3D: Theme3D = {
    background: '#f1f1ed',
    slab: '#cfcfca',
    wall: '#fbfaf7',
    obstacle: '#d2d1cb',
    glass: { color: '#bcd3e0', opacity: 0.4 },
    stand: { panel: '#ffffff', post: '#c3c6c9' },
    objects: {
        base: '#eceae4',
        dark: '#5b5c61',
        accent: '#c9c7c0',
        leaves: '#7f9c6c',
        pot: '#a0705a',
    },
    connections: {
        stairs: { color: '#b9a3dc', height: 0.4, icon: '#3f2a63' },
        escalator: { color: '#a58fcf', height: 0.4, icon: '#3f2a63' },
        ramp: { color: '#cbbbe6', height: 0.15, icon: '#3f2a63' },
        elevator: { color: '#7b5ea7', icon: '#ffffff' },
    },
};
