// A Through route (CONTEXT.md): from Here in the outer Space, through a fitted Inner Space's
// entrance, to a place inside it. When the View shows a shop's plan laid into its unit, the two
// share coordinates, so the outer plan with the shop's ground floor merged in (`withInnerSpace`)
// carries one route. Wayfinding keeps one `Through` per unit gone into, and asks it what to route
// on and what to draw where.
import {
    containsPoint,
    textIn,
    withInnerSpace,
    type AreaformDocument,
    type Shape,
    type Vec2,
} from '@areaform/core';
import type { NavMesh } from '@areaform/wayfinding';
import type { InnerUnit } from '../view.ts';
import { zonePoint } from './wayfindingModel.ts';

/** A point on a Level, as Wayfinding keeps Here and a route's place. */
interface LevelPoint {
    levelId: string;
    point: Vec2;
}

export interface Through {
    /** The unit on the host's plan, its Zone and Level. */
    unit: InnerUnit;
    /** The shop's ground floor, the Level shown inside. */
    shopLevelId: string;
    /** The shop's name, for "Enter Volt". */
    name: string;
    /** Each plan's name the route goes into, outermost first: "Enter Unit G17", "Enter Shelf A". */
    names: string[];
    /**
     * Where the route ends when it cannot go as deep as the plan shown, a level on the way having
     * no Fit or no Directions: that level's Zone, on the host's plan (ADR-0034).
     */
    endsAt?: Vec2;
    unitShape: Shape;
    /** Here in the centre when the visitor went in. */
    from: LevelPoint | null;
    /** The shop's plan, laid in. */
    shop: AreaformDocument;
    /** The host's plan the merged one was made from, to make it again once the host's changes. */
    home: AreaformDocument;
    /** The plans gone through above the shop's, laid in, outermost first (ADR-0034). */
    via: AreaformDocument[];
    /** The host's plan with the shop's ground floor in, and its navmeshes as they are built. */
    doc: AreaformDocument;
    meshes: Map<string, NavMesh>;
}

/**
 * The Through for a unit gone into, or null when its shop is not laid in or the unit is gone. From
 * two levels down it goes in as far as each level is fitted and has Directions (`directionsIn`),
 * and ends at the next one's Zone (ADR-0034).
 */
export function throughOf(
    home: AreaformDocument,
    unit: InnerUnit,
    shop: AreaformDocument,
    shopLevelId: string,
    from: LevelPoint | null,
    language: string | undefined,
    directionsIn: (doc: AreaformDocument) => boolean = () => true,
): Through | null {
    const zones = unit.zoneId.split('/');
    const docs = [...(unit.via ?? []), shop];
    const fits = unit.fits ?? docs.map(() => unit.fitted);
    let reach = 0;
    while (reach < docs.length && fits[reach] && directionsIn(docs[reach]!)) reach++;
    if (reach === 0) return null;
    const via = docs.slice(0, reach - 1);
    const inner = docs[reach - 1]!;
    const gone = { ...unit, zoneId: zones.slice(0, reach).join('/'), fitted: true, via };
    const above = merged(home, gone, via);
    const unitShape = above?.levels
        .find((l) => l.id === unit.levelId)
        ?.zones.find((z) => z.id === gone.zoneId)?.shape;
    if (!above || !unitShape) return null;
    let endsAt: Vec2 | undefined;
    if (reach < docs.length) {
        const next = inner.levels.flatMap((l) => l.zones).find((z) => z.id === zones[reach]);
        if (!next) return null;
        endsAt = zonePoint(next);
    }
    const nameOf = (doc: AreaformDocument) =>
        textIn(doc.name, doc.names, doc.languages, language) ?? doc.name;
    return {
        unit: gone,
        via,
        shopLevelId,
        name: nameOf(inner),
        names: docs.slice(0, reach).map(nameOf),
        ...(endsAt && { endsAt }),
        unitShape,
        from,
        shop: inner,
        home,
        doc: withInnerSpace(above, gone, inner),
        meshes: new Map(),
    };
}

/**
 * The host's plan with the ground floors of the plans gone through merged in, one level at a
 * time, each under the Zones above it (`flat-4`, then `flat-4/kitchen`), so the last Zone is
 * found as `unit.zoneId` (ADR-0034); null when a Zone on the way is not on its plan's ground
 * floor, where the route cannot go.
 */
function merged(
    home: AreaformDocument,
    unit: InnerUnit,
    via: readonly AreaformDocument[],
): AreaformDocument | null {
    const zones = unit.zoneId.split('/');
    let doc = home;
    for (const [i, plan] of via.entries()) {
        const zoneId = zones.slice(0, i + 1).join('/');
        const level = doc.levels.find((l) => l.id === unit.levelId);
        if (!level?.zones.some((z) => z.id === zoneId)) return null;
        doc = withInnerSpace(doc, { levelId: unit.levelId, zoneId }, plan);
    }
    // And the Zone gone into last, on the plan with all above it merged in.
    const level = doc.levels.find((l) => l.id === unit.levelId);
    return level?.zones.some((z) => z.id === unit.zoneId) ? doc : null;
}

/**
 * The merged plan to route on, made again if the host's plan changed since; null when a Zone on
 * the way is gone from it, and the route with it.
 */
export function routePlan(through: Through, home: AreaformDocument): AreaformDocument | null {
    if (through.home !== home) {
        const above = merged(home, through.unit, through.via);
        if (!above) return null;
        through.home = home;
        through.doc = withInnerSpace(above, through.unit, through.shop);
        through.meshes.clear();
    }
    return through.doc;
}

/** Whether a place on `levelId` is on the shop's floor, where a Through route can go. */
export const onShopFloor = (through: Through, levelId: string) => levelId === through.shopLevelId;

/** The same place as the Through route goes to it: on the unit's Level of the host's plan. */
export const throughPlace = <P extends LevelPoint>(through: Through, place: P) => ({
    ...place,
    levelId: through.unit.levelId,
    // Short of the plan shown, the route goes to the Zone it ends at (ADR-0034).
    ...(through.endsAt && { point: through.endsAt }),
    through: through.unit.zoneId,
});

/**
 * Whether what stands on `levelId` is shown on `shownLevel`: the same Level, or, inside a shop,
 * the unit's Level of the host's plan, which the shop's floor lies on.
 */
export function shownOn(inside: Through | null, levelId: string, shownLevel: string): boolean {
    return (
        levelId === shownLevel ||
        // A route that ends short of the plan shown is not on it: its plan lies elsewhere.
        (inside !== null &&
            !inside.endsAt &&
            levelId === inside.unit.levelId &&
            shownLevel === inside.shopLevelId)
    );
}

/** A leg as drawn inside a shop: from where it comes into the unit. Elsewhere, all of it. */
export function shownPoints(inside: Through | null, leg: { levelId: string; points: Vec2[] }) {
    if (!inside || leg.levelId !== inside.unit.levelId) return leg.points;
    const first = leg.points.findIndex((p) => containsPoint(inside.unitShape, p));
    return first < 0 ? [] : leg.points.slice(Math.max(0, first - 1));
}

/** The scene's Level for a leg in 3D: inside a shop, the shop's floor for the unit's Level. */
export const sceneLevel = (inside: Through | null, levelId: string) =>
    inside && !inside.endsAt && levelId === inside.unit.levelId ? inside.shopLevelId : levelId;
