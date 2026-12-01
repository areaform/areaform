# @areaform/view

## 0.3.0

### Minor Changes

- a9d7557: The `--af-*` variables can be set on any ancestor of the View, or on `:root`: their defaults now sit on the page's root at no specificity, instead of on `.af-view` itself, so a wrapper's values reach the View. `--af-bg` becomes the plan's background in 2D and 3D (read when the View mounts; a `theme3d.background` still wins), and the new `--af-on-accent` colours text on the accent (white by default). `planBackground(element, view)` gives that background, e.g. for a loader of your own.
- a9d7557: Inner Spaces in any Zone, at any depth (ADR-0034). The Inner Space Plugin goes into an Inner Space's own Inner Spaces (house → flat → room → shelf → box), laying each plan into every fitted level above; `enter(zoneId)` goes in from the plan shown now, and `leave()` goes up one level. From two levels down a breadcrumb under **← back** goes straight back to any level, and going into a plan already shown above goes back to it instead of round in a circle. Wayfinding takes `directionsIn(doc)`, so each Space's own Directions switch holds inside it: one without shows no card, Here or route, and no Through route goes into it; `placeCard.host` takes `showing` to match. The core's `diagnose` gives `zone-id-slash` for a Zone id holding `/`, which joins the Zones of a link inside. The Editor shows **Inside** on every Zone, with **Make a plan for this zone** and **Fit to the zone**; `makeForUnit` is now `makeForZone` (the old name still works, deprecated) and is given the Space Kind guessed from this Space's (a shopping centre's unit holds a store; anything else, its own Kind), and a `name` for the new Space: the Zone's label, else its Zone Category's name, else "Inside {outer}". Its request is the exported `ZonePlanRequest` (`MakeForZone`). The source may give `open(space)`, which opens the plan just made, and `canOpen(space)`, which shows **Open** on **Inside** for a named Space the person may edit. Problems gains "Flat 4 leads back to Maple House" (`inner-space-loop`). A Space can be renamed: the new **This Space** section, after Properties, has its **Name** (in the language being filled in, as a Zone's label) and its Space Kind, whose picker, as in the create form, has **Other…** for a Kind of the client's own. `<AreaformEditor>` takes `canRename` (false shows the name read-only) and `renaming`, which opens the section with the name selected; the source's `open(space, { made })` says a Space was just made. **Make a plan for this zone** is off for a Zone under 0.5 × 0.5 m, and gives the new Space (`makeForZone`'s `gridStep`) the coarsest step that fits ten times across the Zone. The grid step is now a dropdown beside the units in the toolbar and in the create form, from a ladder in metres or in feet and inches. `restoreFolded` and `SIDEBAR_SECTIONS` help a host bring back saved `foldedSections`, folding a section added since. `<AreaformEditor>` takes `spaceExtra`, the host's own at the end of **This Space**, such as hosted **Make it a place**. Through routes go through every fitted level: `InnerUnit` gives, from two levels down, the Zones gone through joined by `/` and the plans on the way (`via`).
- 8289ac8: Inner Spaces (see Inner Space in `CONTEXT.md`): a Zone can show another Space inside it, such as a shop's own plan in a shopping centre's unit. `innerSpace: { space, fit? }` on a Zone, in the format and the JSON Schema; `placeDocument`, `fitToUnit` and `fitsUnit` in the core. The View gets `showSpace`, `getHomeDocument` and `spaceChange`, and `placeCard`, through which a Plugin puts buttons on Wayfinding's place card; Wayfinding keeps each Space's Here and route apart. The new Inner Space Plugin (`@areaform/view/plugins/innerSpace`) adds **See inside** to a unit's card, goes in and comes back out with **← back**, and has `enter` and `leave` for the page. The Editor gets **Inside** on a shopping centre's Zones (paste a link, choose or make a plan, **Fit to the unit**) through its `innerSpaces` prop, and two Problems: an Inner Space that is not published, and one that no longer fits its unit. The place card's close button now reads the message `placeCard.close` (it was `wayfinding.close`), shared by every Plugin that draws a place card. For the centre's counts, the Inner Space Plugin takes `onEnter(unit)`, and the Editor's `innerSpaces` source may give `opens()`, shown on a unit's **Inside**. With a fit, one route goes from Here in the centre through the shop's entrance to a department, with an **Enter …** step: `withInnerSpace` in the core, and `showSpace`'s `unit` (on `spaceChange`) in the View.
- 8289ac8: A Kiosk's building blocks, for a touch screen that shows the plan to one visitor after another. `controlSize: 'large'` (`setControlSize`) makes the View's buttons, the place card, the route panel and the pins bigger, every button at least 52 px tall. `idleAfter` (`setIdleAfter`) sends `idle` after that many seconds with nobody using the page, and `reset()` puts the View back as it opened, then sends `reset`, on which Wayfinding clears its route and goes back to its Here. The Plugin `wayfinding(…)` returns has `show(zoneId)`, which opens a place as `to` does, for a page's own shop buttons. `<AreaformView>` takes `idleAfter`, `controlSize`, `onIdle` and `onReset`.
- e528884: A `storage` Space Kind for self-storage: its Preset rents units (`unit`, exclusive, routes go round them) along corridors, with a reception, a loading bay, parking, an office, WCs and service rooms, on a 25 cm grid with 3 m Levels. A new `reception` Zone Category, with its colour and the `concierge-bell` icon, named in English, Polish, Ukrainian and Russian. The Editor's wizard offers "Self-storage", and the MCP server lists the Kind.

### Patch Changes

- Updated dependencies [a9d7557]
- Updated dependencies [8289ac8]
- Updated dependencies [e528884]
    - @areaform/core@0.3.0
    - @areaform/render-2d@0.3.0
    - @areaform/render-3d@0.3.0
    - @areaform/wayfinding@0.3.0

## 0.2.0

### Minor Changes

- The page drives the plan's camera ([ADR-0030](https://github.com/areaform/areaform/blob/main/docs/adr/0030-the-camera-driven-by-the-page.md)).

    - **The View** (view): `flyTo(viewpointId | camera, { seconds })`, a Promise of `{ interrupted }`; `lookAt(zoneId | [x, y], { seconds, distance })`, which turns the camera and brings it closer to a small Zone or sends it back from one too big (`ZONE_SHARE`, 40–80 % of the view's shorter side); `setProgress(t)` along the shown Level's Viewpoints, for scroll-driven pages; and `getCamera()`. A Viewpoint or Zone on another Level shows that Level first; in 2D the plan pans and zooms instead; the visitor's touch stops what the page started; under `prefers-reduced-motion` the camera jumps. New events: `viewpoint`, `zoneClick` and `tourStep`; `levelChange` is also sent when an update takes away the Level shown. `<AreaformView>` and `<Areaform3DView>` give the View through `ref` and take `onViewpoint`, `onZoneClick` and `onTourStep`. `CameraTarget`, `FlightResult`, `FlyToOptions`, `LookAtOptions` and `ZONE_SHARE` are exported.
    - **The 3D renderer** (render-3d): `flyTo(camera, { seconds, path })` and `stopFlight()`, a flight ended by the visitor's drag or zoom, another flight, a tour, `setCamera`, another Level or a view preset; a `tourStep` event when a tour stays at a Viewpoint. `poseAlong`, `flightAt`, `ease` and the `FlightPath` and `FlightOptions` types are exported.
    - **The Editor** (editor): **Copy** on each Viewpoint gives a ready `flyTo` line, and a new sidebar section, **For your page** (`page` in `foldedSections`, folded at first), gives the `setLevel` line for the Level shown, the `lookAt` line for the Zone selected, **Pick a point…** for `lookAt([x, y])`, and **Copy camera** in 3D. `startHerePick('page')` picks any point, outside the building too.

### Patch Changes

- Updated dependencies
    - @areaform/render-3d@0.2.0
    - @areaform/core@0.2.0
    - @areaform/render-2d@0.2.0
    - @areaform/wayfinding@0.2.0

## 0.1.0

### Minor Changes

- First public release. `createView` in plain TypeScript and `<AreaformView>` / `<Areaform3DView>` for React: pan, zoom, click, hover and highlight, 2D and 3D, the plan controls, the visitor's language, and Plugins (the tooltip card, Wayfinding).
