// Zones in 3D, apart from the rest of the Level: their look changes at runtime (a host's Style
// Overrides, a highlight), and rebuilding only them leaves the Walls and the baked labels alone.
// Their stands (ADR-0043) are built here too: a fascia takes its booth's colour as drawn, and a
// booth a host hides takes its stand with it. Pure, like meshes.ts.
import type { ElementRef, Level, Ring, Zone } from '@areaform/core';
import { mergeStyles, type StyleResolver, type Theme } from '@areaform/render-2d';
import { MeshBuilder, ZONE_LIFT, type ColorParser, type MeshData, type Rgba } from './meshes.ts';
import { PLINTH_SIDE, zoneBase } from './plinths.ts';
import { SHADOW_STRENGTH, wallFoot } from './shadows.ts';
import { buildStand, type StandLook } from './stands.ts';
import { defaultTheme3D, type Theme3D } from './theme3d.ts';

/** Zone outlines float this far above the floor (or a plinth): over Zones and thresholds, under names. */
export const OUTLINE_LIFT = 0.013;

/**
 * Line segments of one width, in screen pixels, and one opacity: every two points are a segment.
 * Highlighted outlines are kept apart so they can be drawn over a neighbour's on a shared edge.
 */
export interface OutlineData {
    width: number;
    /** The Zone's opacity, as 2D gives its stroke. */
    opacity: number;
    highlight: boolean;
    /** x, y, z per point. */
    positions: Float32Array;
    /** r, g, b per point. */
    colors: Float32Array;
}

export interface ZoneLayer {
    opaque: MeshData;
    /** Zones drawn with an opacity below 1. */
    transparent: MeshData;
    outlines: OutlineData[];
    /** The booths' stands (ADR-0043), each side anchored at its middle, to go down in the cutaway as Walls do. */
    stands: Required<MeshData>;
}

/** What changes a Zone's look at runtime, over its own: as in 2D. */
export interface ZoneLookOptions {
    theme: Theme;
    styleResolver?: StyleResolver;
    highlight?: ElementRef[];
    /** Zones brought forward by id, the others pale, as in 2D (ADR-0038); none when empty. */
    focus?: readonly string[];
}

export interface ZoneLayerOptions extends ZoneLookOptions {
    color: ColorParser;
    /** Walk-around Zones stand on plinths (default on). */
    plinths?: boolean;
    /** The stands' colours and the contact shadows' look; `defaultTheme3D` when absent. */
    theme3d?: Theme3D;
    /** The stands' panels darken at their foot, as Walls do with contact shadows (default on). */
    shadows?: boolean;
}

/** A Zone's own look, as in 2D: the Theme, its category, `restricted`, then its own style. */
export function zoneStyle(zone: Zone, theme: Theme) {
    return mergeStyles(
        theme.zone,
        zone.category !== undefined ? theme.categories[zone.category] : undefined,
        zone.restricted ? theme.restricted : undefined,
        zone.style,
    );
}

/**
 * Each Zone's look on the Level as drawn: its own (`zoneStyle`), then the host's Style Override,
 * focus and the highlight. Zones and the Objects standing in them read the same one.
 */
export function zoneLooks(level: Level, options: ZoneLookOptions) {
    const { theme } = options;
    const highlighted = new Set((options.highlight ?? []).map(refKey));
    const focused = new Set(options.focus ?? []);
    return (zone: Zone) => {
        const ref: ElementRef = { kind: 'zone', id: zone.id, levelId: level.id };
        const highlight = highlighted.has(refKey(ref));
        const runtime = mergeStyles(
            options.styleResolver?.(ref, zone),
            focused.size === 0 ? undefined : focused.has(zone.id) ? theme.focus : theme.unfocused,
            highlight ? theme.highlight : undefined,
        );
        return { style: mergeStyles(zoneStyle(zone, theme), runtime), highlight };
    };
}

const refKey = (ref: ElementRef) => `${ref.kind}:${ref.id}:${'levelId' in ref ? ref.levelId : ''}`;

/**
 * The Level's Zones in their look as in 2D: the Theme, the category, `restricted`, the Zone's own
 * style, then the host's Style Override and the highlight, each Zone filled and outlined in its
 * stroke, so a row of booths reads as separate booths. Zones later in the list draw their outline
 * over earlier ones on a shared edge, as in 2D.
 */
export function buildZoneLayer(level: Level, options: ZoneLayerOptions): ZoneLayer {
    const { color } = options;
    const lookOf = zoneLooks(level, options);
    const opaque = new MeshBuilder();
    const transparent = new MeshBuilder();
    const stands = new MeshBuilder();
    const standLook = standLookOf(options);
    const lines = new Map<
        string,
        { width: number; opacity: number; highlight: boolean; points: number[] }
    >();

    for (const zone of level.zones) {
        const { style, highlight } = lookOf(zone);
        const opacity = style.opacity ?? 1;
        if (opacity <= 0) continue;
        const target = opacity < 1 ? transparent : opaque;
        const fill = color(style.fill ?? '#dbe7f5');
        const base = zoneBase(zone, options.plinths !== false);
        if (base > 0) {
            const side = fill.map((c) => c * PLINTH_SIDE) as typeof fill;
            target.prism(zone.shape, 0, base + ZONE_LIFT, [...side, opacity], [...fill, opacity]);
        } else target.cap(zone.shape, ZONE_LIFT, [...fill, opacity], 'up');
        if (zone.stand) {
            const look = { ...standLook, fascia: [...fill, 1] as Rgba };
            buildStand(level, zone, options.plinths !== false, look, stands);
        }

        const width = style.strokeWidth ?? 1;
        if (style.stroke === undefined || width <= 0) continue;
        const key = `${width}:${opacity}:${highlight}`;
        let group = lines.get(key);
        if (!group) lines.set(key, (group = { width, opacity, highlight, points: [] }));
        const rgb = color(style.stroke);
        for (const ring of [zone.shape.outer, ...(zone.shape.holes ?? [])])
            pushRing(group.points, ring, rgb, base + OUTLINE_LIFT);
    }

    const outlines = [...lines.values()].map(({ points, ...look }): OutlineData => {
        const count = points.length / 6;
        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            positions.set(points.slice(6 * i, 6 * i + 3), 3 * i);
            colors.set(points.slice(6 * i + 3, 6 * i + 6), 3 * i);
        }
        return { ...look, positions, colors };
    });
    return {
        opaque: opaque.build(),
        transparent: transparent.build(),
        outlines,
        stands: stands.buildAnchored(),
    };
}

/** The stands' own colours, their panels darkened at the foot as the Walls' are. */
function standLookOf(options: ZoneLayerOptions): Omit<StandLook, 'fascia'> {
    const { color } = options;
    const theme3d = options.theme3d ?? defaultTheme3D;
    const panel: Rgba = [...color(theme3d.stand.panel), 1];
    const post: Rgba = [...color(theme3d.stand.post), 1];
    if (options.shadows === false) return { panel, post };
    return { panel, post, foot: wallFoot(panel, theme3d.shadow?.strength ?? SHADOW_STRENGTH) };
}

/** A closed ring as segments at height `y`, each point as x, y, z, r, g, b. */
function pushRing(out: number[], ring: Ring, [r, g, b]: [number, number, number], y: number) {
    for (let i = 0; i < ring.length; i++) {
        const p = ring[i]!;
        const q = ring[(i + 1) % ring.length]!;
        out.push(p[0], y, -p[1], r, g, b, q[0], y, -q[1], r, g, b);
    }
}
