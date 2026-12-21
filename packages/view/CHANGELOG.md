# @areaform/view

## 0.5.0

### Patch Changes

- Updated dependencies [13e1694]
- Updated dependencies [a39bf55]
- Updated dependencies [13e1694]
    - @areaform/core@0.5.0
    - @areaform/render-3d@0.5.0
    - @areaform/render-2d@0.5.0
    - @areaform/wayfinding@0.5.0

## 0.4.0

### Minor Changes

- ae3c7fd: Contact shadows in 3D (ADR-0039): a soft band on the floor at the foot of every Wall, Obstacle and Stop, 0.4 m wide and 25 % darker at the foot, left out under doorways and off the floor, and gone with a Wall the cutaway lowers. It is built with the Level's meshes and costs nothing per frame. `shadows: false` (Renderer, View, `<Areaform3DView>`, the Editor's 3D canvas) leaves it out; `theme3d.shadow` sets its `strength` and `color`. `@areaform/core` exports `MITRE_LIMIT`, the length at which `wallOutlines` cuts a mitre square.
- ae3c7fd: Camera and Wayfinding for a page with its own panel, as the hosted Kiosk has:

    - `view.frame(points, { levelId, angle, seconds })` flies to show all of the points, e.g. a whole floor or a route.
    - `lookAt(…, { angle: 'perspective' })` arrives in the Angled view (or `'top'`); by default the camera keeps its own angle, as before.
    - Wayfinding `panels: false` leaves the place card and the route's words to the page: taps on Zones go to `onPlace`, the route's state to `onRoute`, and the route it draws is framed on each floor. The handle gains `route(zoneId)` and `clear()`.
    - The 2D canvas no longer sticks out over the page when the View shrinks while 3D is shown.

- c8bbd1d: A lighter 3D look (ADR-0010, update 2026-12-14): Walls' sides are white and shaded more softly, their tops stay the 2D Wall fill; Obstacles' sides are light grey (new `theme3d.obstacle`), and Obstacles are 5 % see-through, so a name behind one shows through paler. The cutaway lowers Walls up to 2 m past the orbit target (`CUT_BEYOND`), so a Wall through the middle of the view goes down from either side. `Theme3D` gains a required `obstacle` colour: a Theme3D built without `withTheme3D` must now give one.
- c8bbd1d: In 3D, a Zone name and its icon that a Wall or an Obstacle stands in front of now show through it at 45 %, so a name in a small room seen at a tilt, or behind a column, can still be read (ADR-0010, update 2026-12-14). On by default; `namesThrough: false` (Renderer, View, `<Areaform3DView>`) or `data-names-through="off"` on the snippet leaves them hidden there as before.
- c17f294: The Editor has an Object tool (key I, ADR-0040). Its catalogue in the sidebar lists the Types that suit the Space Kind first, then the rest under "All"; with one picked, a ghost of its footprint follows the pointer and each click places one, selected, as one undo step; R turns it first, Esc stops placing. Near a Wall (within 0.3 m) an Object goes flush against the Wall's face at its angle, facing away (each R a quarter turn on top, to stand it end-on), clear of the Walls meeting it at a corner, and only where its whole footprint is on the floor, so never on the outside of an outer Wall; chairs and other Types that tuck under others never snap to Walls; otherwise its centre goes to the grid, and Alt turns snapping off. Dragging a lone Object in any tool snaps the same way. Without a Type picked, the tool clicks, boxes, moves and turns Objects only, never the Zones under them, and lets go of anything else selected. `EditorController` gains `setObjectType`, its state `objectType`; render-2d exports `objectAt`; core exports `ringWithinShape`; the View's icons gain `object`.
- c17f294: Objects on the 2D plan (ADR-0040). In the Editor (`interaction: 'edit'`) each Object is drawn as its footprint with a bar along its front, a pot plant round, so it can be placed and moved; for visitors as a faint shade on the floor with no front, since the 2D plan is for finding the way. Chairs go under desks, Objects in a Zone the host hides go with it, and they fade with an unfocused Zone. `objects: false` (Renderer, View, `data-objects="off"`) leaves them out of 2D as well as 3D; `setObjects(on)` on the Renderer, `objects` in `buildScene`'s options, and `object`, `objectFront`, `plant` and `objectFaint` in the Theme. `@areaform/render-2d` now depends on `@areaform/objects` for footprints. The Editor's Problems use the catalogue's footprints, so a chair pushed under a desk is no longer reported as an overlap.
- c17f294: Objects in 3D: furniture and pot plants grow up from the floor as names become readable, one draw call per Type. Their accent parts take the colour of the Zone they stand in, as drawn at the moment: a host's Style Override, focus and the highlight included; an Object in a Zone the host hides is hidden with it, and one outside any Zone takes `--af-accent`. Models load only for the Types a plan uses, after the plan shows. `objects: false` / `data-objects="off"` leaves them out, `objectModels` serves the models from elsewhere, and `theme3d.objects` sets their colours, each on its own.

    `@areaform/objects`: `modelUrl` without a base now names each model by a pattern a bundler such as Vite follows, so the models are copied into the build; with a base given without its last slash, the file name no longer replaces the folder's name.

- c17f294: A plan can carry its owner's brand colour (ADR-0033 update): the Document's optional `accent`, `#rrggbb`, set with `space.update` and in the Editor under This Space → Brand colour, which warns when white text on it is hard to read. The View uses it as `--af-accent` (pressed buttons, the route, Objects outside any Zone) unless the page sets its own; in the Editor, the catalogue and Properties pictures and the 3D view's Objects take it, while the Editor's own buttons keep Areaform's blue. A file with an accent that is not `#rrggbb` opens without it. The MCP's command reference shows it.

    Furniture follows it (ADR-0040 update): an Object's accent parts take its Zone's new optional `objectColor` first; then, in a shopping centre, an exhibition or self-storage, its Zone's colour; else the brand colour; else a neutral grey, `defaultTheme3D.objects.accent` now `#c9c7c0` (it was Areaform's blue). The cards and pictures follow the same rule. The Zone's Properties gain **Object colour**.

- ae3c7fd: The light edge under a route is see-through (60%) in 2D and now in 3D too, so the plan shows under it; style it with `stroke-opacity` on `.af-route-casing`. Route steps carry their floor and direction (`toLevelId`, `up`).
- d3552f5: `focus(zoneIds)` on the View, both renderers and the snippet's `element.areaform` (ADR-0038): the Zones named keep their colours with a thick outline on every Level, and every other Zone turns pale with its name faded, in 2D and 3D, e.g. a category's shops picked beside the plan. `[]`, `reset()` or a new focus ends it. React: the `focus` prop. The Theme gains `focus`, `unfocused` and `unfocusedLabelOpacity`.
- d3552f5: `setLevelNotes(notes)` puts a short note beside a Level's name in the Level switcher, such as how many places found are on each floor; `reset()` clears it. The Wayfinding Plugin's `hereFacing` draws an arrow on the Here pin in 2D, the way a kiosk screen at Here faces (ADR-0038).
- d3552f5: Windows (ADR-0037): a new Opening kind, `window`, on a Wall, with optional `sill` and `top` heights (0.9 m and 2.1 m when absent). The 3D view keeps the Wall below and above it with glass between, the 2D plan draws the architect's symbol, Wayfinding never routes through one, and the Editor places windows with a kind picker beside the Door tool. Readers up to 0.3.0 refuse a plan with a window; from this version on, `fromJSON` skips an Opening of a kind it does not know instead of refusing the plan.
- d3552f5: Zone Categories of your own and a complete built-in set (ADR-0018). A Document can define `categories`, each with a name in every Content Language, a `#rrggbb` colour and an icon from the new icon collection (58 Lucide icons, `iconCollection` in `@areaform/render-2d`); both views draw them, the tooltip names them, and the Editor has a Categories part in This Space. The built-in Presets now suggest 70 categories with colours, icons and names in en, pl, uk and ru, including a shopping centre's shop kinds; the `mall` walkway is called "Walkway".
- c17f294: Zone plinths in 3D (ADR-0039, update 2026-12-07): Walk-around Zones stand on a plinth with slightly darker sides, so from afar they read as blocks rather than paint. Open things (`booth`, `table`, `bar`, `terrace`, `bay`) stand 15 cm high, any other Walk-around Zone 5 cm, so a shop's door shows no step. Their outlines, names and contact shadows lie on top. `plinths: false` (Renderer, View, `<Areaform3DView>`, the Editor's 3D canvas) lays them flat. 2D does not change.

### Patch Changes

- c17f294: A host page's prose rules no longer reach inside the View: a `* + * { margin-top }`, as in Starlight and many CMS themes, had pushed the overlay below the plan, so the outline of a plan inside a zone, the place card and the breadcrumb sat 16 px low, and the 2D / 3D buttons drew apart. A margin of the View's own is now written as `.af-view .af-…`.

    In 2D the place card over a Zone now stands at the Zone's top edge, or just above the name in a tall one, so the name stays in sight; it keeps below the breadcrumb of a plan inside a zone, and its gap is the `--af-card-gap` custom property (12 px, 18 px large). The breadcrumb's links and the current name share one baseline.

    `@areaform/render-2d`: a free Opening, one in no Wall, is drawn as a narrow gap in the line it crosses, no longer a Wall's depth that covered what stood beside it, such as the boxes along a shelf's front.

- a332403: Wayfinding no longer takes the map back to Here's floor when its code arrives after the visitor has already chosen a floor with the Level switcher (a slow connection, a kiosk just woken). Plugins get `levelChosen()` in their context to tell the same.
- 0384b25: A plan out of sight costs nothing: scrolled off the page, the View stops drawing in 2D and in 3D, and draws again when it comes back (its motion already held). The 3D renderer gets `setPaused(paused)`, as the 2D one has; Pixi's page-wide ticker, which kept asking for a frame 60 times a second for its clean-ups, now runs only while a 2D plan draws.
- ae3c7fd: Wayfinding: when the route code fails to load (a page left open across a release), the route panel says "Could not find the way. Try again." instead of "Finding the way…" for ever.
- Updated dependencies [c17f294]
- Updated dependencies [ae3c7fd]
- Updated dependencies [c8bbd1d]
- Updated dependencies [c17f294]
- Updated dependencies [6e4ac7a]
- Updated dependencies [1c24f7a]
- Updated dependencies [6e4ac7a]
- Updated dependencies [ae3c7fd]
- Updated dependencies [c8bbd1d]
- Updated dependencies [c17f294]
- Updated dependencies [c8bbd1d]
- Updated dependencies [c8bbd1d]
- Updated dependencies [c17f294]
- Updated dependencies [c17f294]
- Updated dependencies [c17f294]
- Updated dependencies [1c24f7a]
- Updated dependencies [c17f294]
- Updated dependencies [c17f294]
- Updated dependencies [c17f294]
- Updated dependencies [0384b25]
- Updated dependencies [c17f294]
- Updated dependencies [4a91661]
- Updated dependencies [d3552f5]
- Updated dependencies [6e4ac7a]
- Updated dependencies [d3552f5]
- Updated dependencies [d3552f5]
- Updated dependencies [c17f294]
    - @areaform/render-3d@0.4.0
    - @areaform/core@0.4.0
    - @areaform/render-2d@0.4.0
    - @areaform/wayfinding@0.4.0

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
