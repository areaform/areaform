# Changelog

What changed in each release of the Areaform packages. Each package's own `CHANGELOG.md` (in `packages/<name>/`, and on npm) lists its changes in detail.

The packages are at 0.x: a minor version (0.2.0) can change the API, a patch (0.1.1) does not. `@areaform/core`, `render-2d`, `render-3d`, `view`, `wayfinding`, `objects` and `editor` always share one version; `@areaform/mcp` has its own.

## 0.4.0

Furniture in plans: a new package with a built-in catalogue of Objects, furnished by rules; windows; a complete set of Zone Categories; the owner's brand colour in the plan; and a lighter 3D look.

- [`@areaform/objects`](packages/objects/CHANGELOG.md), new: the built-in catalogue of Objects, low-poly furniture and pot plants for plans in 3D, with groups and descriptions in every language. The code is MIT, the models CC BY 4.0.
- [`@areaform/core`](packages/core/CHANGELOG.md): a Level's `objects`, turned to any angle; `furnishZone` proposes furniture for a Zone from rules per Zone Category; the Problems `object-blocks-door` and `object-in-walkway`; the Opening kind `window` with `sill` and `top`; Zone Categories of your own and a complete built-in set; the Document's `accent` brand colour; `refExists`; new ids on pages served over plain HTTP.
- [`@areaform/view`](packages/view/CHANGELOG.md): `focus(zoneIds)` and `setLevelNotes` for a page with its own panel, as a kiosk has; a plan scrolled out of sight stops drawing; a floor the visitor chose stays shown when Wayfinding arrives late; a host page's prose rules no longer reach inside the View.
- [`@areaform/render-3d`](packages/render-3d/CHANGELOG.md): Objects in 3D, contact shadows and Zone plinths, white Walls, names that show through Walls and fade close up, `createObjectViewer`, `createObjectPictures` and `setDamping`.
- [`@areaform/render-2d`](packages/render-2d/CHANGELOG.md): Objects on the 2D plan and a halo round every Zone name.
- [`@areaform/editor`](packages/editor/CHANGELOG.md): the Object tool (key I) with catalogue cards, **Furnish** in a Zone's Properties, Objects that move and turn with their Zone, **To check** for an AI assistant's flags, the host's own sidebar `sections` with `usePlacePick()`, and a selection box with ⌘ or Ctrl held.
- [`@areaform/mcp`](packages/mcp/CHANGELOG.md) 0.2.0: `furnish_zone` for one Zone or many, `flag` that clears flags with `done`, a title and hints on every tool, windows from Figma, smaller replies on large plans, and `mcpName` for the MCP Registry.
- `@areaform/wayfinding` moves to 0.4.0 with them.

## 0.3.0

Plans inside plans: a Zone can show another Space inside it, at any depth; building blocks for a kiosk; a self-storage Space Kind; and brand colours set by the page.

- [`@areaform/core`](packages/core/CHANGELOG.md): `innerSpace: { space, fit? }` on a Zone, `placeDocument`, `fitToUnit`, `fitsUnit` and `withInnerSpace`; the `storage` Space Kind and the `reception` Zone Category; the `zone-id-slash` Diagnostic.
- [`@areaform/view`](packages/view/CHANGELOG.md): the Inner Space Plugin goes in and out of plans inside Zones, at any depth, with a breadcrumb from two levels down; one route goes from Here through every fitted level. Kiosk building blocks: `controlSize: 'large'`, `idleAfter` and `reset()`. The `--af-*` colours can be set on any ancestor of the View.
- [`@areaform/editor`](packages/editor/CHANGELOG.md): **Inside** on every Zone, with **Make a plan for this zone** (`makeForZone`; `makeForUnit` still works, deprecated) and **Open**; a **This Space** section to rename a Space and change its Kind, with **Other…** for a Kind of your own; the grid step as a dropdown.
- `@areaform/render-2d`, `render-3d` and `wayfinding` move to 0.3.0 with them. [`@areaform/mcp`](packages/mcp/CHANGELOG.md) 0.1.2 lists the `storage` Kind.

## 0.2.0

The page drives the plan's camera ([ADR-0030](docs/adr/0030-the-camera-driven-by-the-page.md)), and the Editor reads plan files picked by a person.

- [`@areaform/view`](packages/view/CHANGELOG.md): `flyTo` a Viewpoint by its id or a camera, `lookAt` a Zone or a point, `setProgress` along a Level's Viewpoints for pages that move the plan as they scroll, and `getCamera`. A touch from the visitor stops what the page started. New events `viewpoint`, `zoneClick` and `tourStep`; the React components give the View through `ref`.
- [`@areaform/render-3d`](packages/render-3d/CHANGELOG.md): `flyTo` and `stopFlight`, and a `tourStep` event.
- [`@areaform/editor`](packages/editor/CHANGELOG.md): **Copy** on each Viewpoint, and a **For your page** section with ready lines for the page's script. `sortDraftFiles`, `relativeSources` and `describeLoadErrors` for importing a `plan.json` with its images.
- `@areaform/core`, `render-2d` and `wayfinding` move to 0.2.0 with them, unchanged. [`@areaform/mcp`](packages/mcp/CHANGELOG.md) 0.1.1 uses them.

## 0.1.0

The first public release.

- [`@areaform/core`](packages/core/CHANGELOG.md): the Document, Commands with undo and redo, Invariants and Diagnostics, Presets, Content Languages, JSON loading with migrations, the JSON Schema and GeoJSON export.
- [`@areaform/render-2d`](packages/render-2d/CHANGELOG.md) and [`@areaform/render-3d`](packages/render-3d/CHANGELOG.md): the plan in 2D with PixiJS and in 3D with Three.js, each loaded when first needed.
- [`@areaform/view`](packages/view/CHANGELOG.md): the View for visitors, with or without React, and its Plugins.
- [`@areaform/wayfinding`](packages/wayfinding/CHANGELOG.md): walking routes inside a Space, in the browser.
- [`@areaform/editor`](packages/editor/CHANGELOG.md): the Editor, under the Business Source License 1.1.
- [`@areaform/mcp`](packages/mcp/CHANGELOG.md): an MCP server that builds a Draft from a Figma frame or an image.
