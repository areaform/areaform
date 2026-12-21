# @areaform/render-3d

## 0.5.0

### Minor Changes

- 13e1694: Seasonal Objects: a new Seasonal group in the catalogue with eight Types for the holidays, for offices, shops, shopping centres, cafés and exhibitions: a Christmas tree and a pile of gifts, an Easter egg on a stand and a basket of eggs, a carved pumpkin and a pile of pumpkins, a heart to take photos in and a small heart on a stand. They are placed and taken away by hand; Furnish never places them. A Type may now fix its own `base` and `dark` colours (`colors`: a pumpkin's orange, a red heart) while its `accent` still takes the place's colour, so the tree's baubles and star follow the brand. Small pieces (`walkway` on a Type, and `ObjectTypeInfo.walkway` for Problems) may stand in a walkway without a Problem, as plants may.
- a39bf55: The 3D view shows an open hand while ⌘, Ctrl or Shift is held over it, and a closed hand while the view moves sideways (a drag with one of those keys, or a right-button drag), so the way to move the view can be found. A mouse only; touch is unchanged.

### Patch Changes

- Updated dependencies [b63ae2e]
- Updated dependencies [13e1694]
- Updated dependencies [13e1694]
    - @areaform/objects@0.5.0
    - @areaform/core@0.5.0
    - @areaform/render-2d@0.5.0

## 0.4.0

### Minor Changes

- c17f294: The Object tool's catalogue shows cards (ADR-0040 update: catalogue cards): each Type as it looks in 3D, drawn in the browser from its own model in the 3D Theme's colours, with its name and size, in two columns, grouped by what it is (Desks & tables, Seating, Storage, Shop, Plants) with a count; groups suiting the Space Kind come first and open, the rest folded, and only open groups draw their pictures. Under the cards, the Type hovered or picked shows its size, height and what it is for. A card dragged onto the plan places one Object there (the ghost and Wall snap show as it moves); a click still picks a Type to keep placing. A selected Object's Properties show its picture. The pictures' accent parts take `--af-accent` from the Editor's element, so a brand colour set there reaches them. `@areaform/objects`: each Type has a `group` and a `description` in every language, with `OBJECT_GROUPS` and `groupsFor(kind)`. `@areaform/render-3d`: `createObjectPictures()` draws a Type's picture, kept once drawn, and `pictureCamera()` places its camera. `EditorController` gains `dragObject` and `dropObject`.
- ae3c7fd: Contact shadows in 3D (ADR-0039): a soft band on the floor at the foot of every Wall, Obstacle and Stop, 0.4 m wide and 25 % darker at the foot, left out under doorways and off the floor, and gone with a Wall the cutaway lowers. It is built with the Level's meshes and costs nothing per frame. `shadows: false` (Renderer, View, `<Areaform3DView>`, the Editor's 3D canvas) leaves it out; `theme3d.shadow` sets its `strength` and `color`. `@areaform/core` exports `MITRE_LIMIT`, the length at which `wallOutlines` cuts a mitre square.
- c8bbd1d: A lighter 3D look (ADR-0010, update 2026-12-14): Walls' sides are white and shaded more softly, their tops stay the 2D Wall fill; Obstacles' sides are light grey (new `theme3d.obstacle`), and Obstacles are 5 % see-through, so a name behind one shows through paler. The cutaway lowers Walls up to 2 m past the orbit target (`CUT_BEYOND`), so a Wall through the middle of the view goes down from either side. `Theme3D` gains a required `obstacle` colour: a Theme3D built without `withTheme3D` must now give one.
- c17f294: A halo round every Zone name and category icon (ADR-0010 update), so furniture, Underlay images and lines under a name never cross it: a band about 2.5 px wide on screen in the colour of the Zone as drawn (its category, Style, the host's runtime look, or the pale grey of an unfocused Zone), the floor's for a Zone with no fill. On the bare floor it cannot be seen. In 3D it comes from the same distance field, and names are drawn over furniture (a stencil keeps Objects off them), while Walls still hide them. `Theme.labelHalo` and `Theme3D.labelHalo` set its `width` (0: none) and an optional fixed `color`; `blend()` is exported from `@areaform/render-2d`. Window glass is now drawn after furniture, so furniture behind a window is tinted by it.
- c8bbd1d: In 3D, a name fades close up (ADR-0010, update 2026-12-14): from letters 20 px tall on screen to 10 % at 60 px, its icon and halo with it, so the room and the furniture on the name show. Furniture no longer keeps off names; a name is drawn again over the furniture standing on it, as strong as the name.
- c8bbd1d: In 3D, a Zone name and its icon that a Wall or an Obstacle stands in front of now show through it at 45 %, so a name in a small room seen at a tilt, or behind a column, can still be read (ADR-0010, update 2026-12-14). On by default; `namesThrough: false` (Renderer, View, `<Areaform3DView>`) or `data-names-through="off"` on the snippet leaves them hidden there as before.
- 1c24f7a: `createObjectViewer(container)` shows one Object Type in live 3D, as `/docs/objects/` does: orbited by a drag, turned with `setRotation(degrees)`, on a 1 m grid beside a 1.75 m figure for scale, its accent parts in `setAccent(colour)` or the Theme's.
- c17f294: Objects in 3D: furniture and pot plants grow up from the floor as names become readable, one draw call per Type. Their accent parts take the colour of the Zone they stand in, as drawn at the moment: a host's Style Override, focus and the highlight included; an Object in a Zone the host hides is hidden with it, and one outside any Zone takes `--af-accent`. Models load only for the Types a plan uses, after the plan shows. `objects: false` / `data-objects="off"` leaves them out, `objectModels` serves the models from elsewhere, and `theme3d.objects` sets their colours, each on its own.

    `@areaform/objects`: `modelUrl` without a base now names each model by a pattern a bundler such as Vite follows, so the models are copied into the build; with a base given without its last slash, the file name no longer replaces the folder's name.

- 0384b25: A plan out of sight costs nothing: scrolled off the page, the View stops drawing in 2D and in 3D, and draws again when it comes back (its motion already held). The 3D renderer gets `setPaused(paused)`, as the 2D one has; Pixi's page-wide ticker, which kept asking for a frame 60 times a second for its clean-ups, now runs only while a 2D plan draws.
- c17f294: A plan can carry its owner's brand colour (ADR-0033 update): the Document's optional `accent`, `#rrggbb`, set with `space.update` and in the Editor under This Space → Brand colour, which warns when white text on it is hard to read. The View uses it as `--af-accent` (pressed buttons, the route, Objects outside any Zone) unless the page sets its own; in the Editor, the catalogue and Properties pictures and the 3D view's Objects take it, while the Editor's own buttons keep Areaform's blue. A file with an accent that is not `#rrggbb` opens without it. The MCP's command reference shows it.

    Furniture follows it (ADR-0040 update): an Object's accent parts take its Zone's new optional `objectColor` first; then, in a shopping centre, an exhibition or self-storage, its Zone's colour; else the brand colour; else a neutral grey, `defaultTheme3D.objects.accent` now `#c9c7c0` (it was Areaform's blue). The cards and pictures follow the same rule. The Zone's Properties gain **Object colour**.

- 4a91661: `setDamping(on)` on the 3D renderer: off, the camera stops where a drag or a zoom leaves it instead of coasting on and easing to a stop. On by default; meant for tests and screenshots, which then need not wait for the camera to settle.
- d3552f5: `focus(zoneIds)` on the View, both renderers and the snippet's `element.areaform` (ADR-0038): the Zones named keep their colours with a thick outline on every Level, and every other Zone turns pale with its name faded, in 2D and 3D, e.g. a category's shops picked beside the plan. `[]`, `reset()` or a new focus ends it. React: the `focus` prop. The Theme gains `focus`, `unfocused` and `unfocusedLabelOpacity`.
- d3552f5: Windows (ADR-0037): a new Opening kind, `window`, on a Wall, with optional `sill` and `top` heights (0.9 m and 2.1 m when absent). The 3D view keeps the Wall below and above it with glass between, the 2D plan draws the architect's symbol, Wayfinding never routes through one, and the Editor places windows with a kind picker beside the Door tool. Readers up to 0.3.0 refuse a plan with a window; from this version on, `fromJSON` skips an Opening of a kind it does not know instead of refusing the plan.
- d3552f5: Zone Categories of your own and a complete built-in set (ADR-0018). A Document can define `categories`, each with a name in every Content Language, a `#rrggbb` colour and an icon from the new icon collection (58 Lucide icons, `iconCollection` in `@areaform/render-2d`); both views draw them, the tooltip names them, and the Editor has a Categories part in This Space. The built-in Presets now suggest 70 categories with colours, icons and names in en, pl, uk and ru, including a shopping centre's shop kinds; the `mall` walkway is called "Walkway".
- c17f294: Zone plinths in 3D (ADR-0039, update 2026-12-07): Walk-around Zones stand on a plinth with slightly darker sides, so from afar they read as blocks rather than paint. Open things (`booth`, `table`, `bar`, `terrace`, `bay`) stand 15 cm high, any other Walk-around Zone 5 cm, so a shop's door shows no step. Their outlines, names and contact shadows lie on top. `plinths: false` (Renderer, View, `<Areaform3DView>`, the Editor's 3D canvas) lays them flat. 2D does not change.

### Patch Changes

- c17f294: An Object's `rotation` is now degrees counter-clockwise, any angle (ADR-0040 update 2026-12-08), in place of 0 to 3 quarter turns: furniture can stand along a slanted Wall. Commands keep it within 0 to 360 and to a tenth of a degree (`normalRotation`); the Invariants and the JSON Schema accept 0 up to 360. Footprints, Problems and hit-testing use the exact turned rectangle (`objectRing`, `inObjectFrame`); `turnedFootprint` is gone. In the Editor the rotate handle turns an Object in 15° steps and catches any Wall's angle within 3° (Alt turns freely), R / Shift+R still turn ±90°, and Properties has a rotation field. The 2D scene's `object` item carries the unturned `size` and an `angle`, with `front: true`.
- Updated dependencies [1c24f7a]
- Updated dependencies [c17f294]
- Updated dependencies [ae3c7fd]
- Updated dependencies [c8bbd1d]
- Updated dependencies [c17f294]
- Updated dependencies [6e4ac7a]
- Updated dependencies [c8bbd1d]
- Updated dependencies [1c24f7a]
- Updated dependencies [1c24f7a]
- Updated dependencies [6e4ac7a]
- Updated dependencies [ae3c7fd]
- Updated dependencies [c17f294]
- Updated dependencies [c17f294]
- Updated dependencies [c17f294]
- Updated dependencies [c17f294]
- Updated dependencies [c17f294]
- Updated dependencies [c17f294]
- Updated dependencies [c17f294]
- Updated dependencies [c17f294]
- Updated dependencies [0384b25]
- Updated dependencies [c17f294]
- Updated dependencies [d3552f5]
- Updated dependencies [6e4ac7a]
- Updated dependencies [d3552f5]
- Updated dependencies [d3552f5]
    - @areaform/objects@0.4.0
    - @areaform/core@0.4.0
    - @areaform/render-2d@0.4.0

## 0.3.0

### Patch Changes

- Updated dependencies [a9d7557]
- Updated dependencies [8289ac8]
- Updated dependencies [e528884]
    - @areaform/core@0.3.0
    - @areaform/render-2d@0.3.0

## 0.2.0

### Minor Changes

- The page drives the plan's camera ([ADR-0030](https://github.com/areaform/areaform/blob/main/docs/adr/0030-the-camera-driven-by-the-page.md)).

    - **The View** (view): `flyTo(viewpointId | camera, { seconds })`, a Promise of `{ interrupted }`; `lookAt(zoneId | [x, y], { seconds, distance })`, which turns the camera and brings it closer to a small Zone or sends it back from one too big (`ZONE_SHARE`, 40–80 % of the view's shorter side); `setProgress(t)` along the shown Level's Viewpoints, for scroll-driven pages; and `getCamera()`. A Viewpoint or Zone on another Level shows that Level first; in 2D the plan pans and zooms instead; the visitor's touch stops what the page started; under `prefers-reduced-motion` the camera jumps. New events: `viewpoint`, `zoneClick` and `tourStep`; `levelChange` is also sent when an update takes away the Level shown. `<AreaformView>` and `<Areaform3DView>` give the View through `ref` and take `onViewpoint`, `onZoneClick` and `onTourStep`. `CameraTarget`, `FlightResult`, `FlyToOptions`, `LookAtOptions` and `ZONE_SHARE` are exported.
    - **The 3D renderer** (render-3d): `flyTo(camera, { seconds, path })` and `stopFlight()`, a flight ended by the visitor's drag or zoom, another flight, a tour, `setCamera`, another Level or a view preset; a `tourStep` event when a tour stays at a Viewpoint. `poseAlong`, `flightAt`, `ease` and the `FlightPath` and `FlightOptions` types are exported.
    - **The Editor** (editor): **Copy** on each Viewpoint gives a ready `flyTo` line, and a new sidebar section, **For your page** (`page` in `foldedSections`, folded at first), gives the `setLevel` line for the Level shown, the `lookAt` line for the Zone selected, **Pick a point…** for `lookAt([x, y])`, and **Copy camera** in 3D. `startHerePick('page')` picks any point, outside the building too.

### Patch Changes

- @areaform/core@0.2.0
    - @areaform/render-2d@0.2.0

## 0.1.0

### Minor Changes

- First public release. A 3D view of a Level with Three.js, loaded on first use: Walls with door gaps and lintels, Zones, Obstacles, Stops, labels on the floor, orbit, pan and zoom, and camera tours through the Level's Viewpoints.
