export * from './model.ts';
export { createSpace, type CreateSpaceOptions } from './createSpace.ts';
export type * from './commands/index.ts';
export {
    defaultPresets,
    exclusiveCategories,
    genericPreset,
    presetFor,
    type Preset,
    type PresetCategory,
} from './presets.ts';
export {
    createEditor,
    type ChangeListener,
    type Editor,
    type ExecResult,
    type PreviewResult,
    type Transaction,
} from './editor.ts';
export { isViewpointTilt, type InvariantError } from './checks/invariants.ts';
export {
    boundingBox,
    locateInShape,
    ringsOverlap,
    ringWithinShape,
    signedArea,
    type Box,
    type Location,
    rectangle,
    ringCentre,
} from './geometry/geometry.ts';
export {
    containsPoint,
    containsRing,
    holesOverlap,
    resolveOpening,
    underlayCorners,
    underlayToWorld,
    worldToUnderlay,
    viewpointSpot,
    wallSegments,
    zoneAt,
    type Placement,
    type WallSegment,
} from './geometry/queries.ts';
export { MITRE_LIMIT, wallOutlines } from './geometry/wallOutlines.ts';
export { newId } from './ids.ts';
export {
    FIT_TOLERANCE,
    fitsUnit,
    fitToUnit,
    INNER_SPACE_DEPTH,
    placeDocument,
    placePoint,
    withInnerSpace,
} from './geometry/place.ts';
export {
    toGeoJSON,
    type GeoFeature,
    type GeoFeatureCollection,
    type GeoFeatureType,
    type GeoGeometry,
    type GeoPosition,
} from './io/geojson.ts';
export { georeferenceAt, lngLatProjection, type LngLat } from './geometry/georeference.ts';
export { refExists } from './elements.ts';
export type { ElementRef, LevelElementKind } from './elements.ts';
export {
    fromJSON,
    toJSON,
    DOCUMENT_SCHEMA_URL,
    type LoadError,
    type LoadOptions,
    type LoadResult,
    type Repair,
    type SaveOptions,
} from './io/serialization.ts';
export {
    CURRENT_SCHEMA_VERSION,
    MIGRATIONS,
    migrate,
    type DocumentData,
    type MigrateOptions,
    type Migration,
    type MigrationError,
    type MigrationResult,
    type Migrations,
} from './io/migrations.ts';
export {
    categoryName,
    isLanguageTag,
    matchLanguage,
    missingTexts,
    offeredLanguages,
    offersLanguage,
    sameLanguage,
    textIn,
    translationIn,
} from './languages.ts';
export {
    DOOR_CLEAR,
    doorClearArea,
    WALKWAY_CATEGORIES,
    WALKWAY_OBJECT_GROUPS,
} from './checks/clearance.ts';
export {
    diagnose,
    objectFootprint,
    type DiagnoseOptions,
    type Diagnostic,
    type ObjectTypeInfo,
} from './checks/diagnostics.ts';
export {
    MAX_OBJECTS_PER_LEVEL,
    objectFront,
    objectsTakeZoneColour,
    objectRing,
    objectZone,
    inObjectFrame,
    normalRotation,
    UNKNOWN_OBJECT_FOOTPRINT,
} from './geometry/objects.ts';
export { standSides, zoneSides, type StandSide, type ZoneSide } from './geometry/zoneSides.ts';
export {
    diff,
    type DiffEntry,
    type DocumentDiff,
    type ElementListKey,
    type ElementValues,
    type LevelProps,
    type SpaceProps,
} from './io/diff.ts';
