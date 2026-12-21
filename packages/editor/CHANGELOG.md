# @areaform/editor

## 0.5.0

### Minor Changes

- a39bf55: The picked tool is easy to see: its button is filled with the accent colour and, where the toolbar is at least 900 px wide, shows the tool's name beside its icon. A line at the plan's bottom-left in 2D names the tool and says what it does and how to finish ("**Wall** · Click where the Wall starts, then at each corner…"), following the tool and its mode, and what can be done with a selection. It gives way to a tool's message and to the one-job tools' own prompts. In English, Polish, Ukrainian and Russian.
- 13e1694: Seasonal Objects: a new Seasonal group in the catalogue with eight Types for the holidays, for offices, shops, shopping centres, cafés and exhibitions: a Christmas tree and a pile of gifts, an Easter egg on a stand and a basket of eggs, a carved pumpkin and a pile of pumpkins, a heart to take photos in and a small heart on a stand. They are placed and taken away by hand; Furnish never places them. A Type may now fix its own `base` and `dark` colours (`colors`: a pumpkin's orange, a red heart) while its `accent` still takes the place's colour, so the tree's baubles and star follow the brand. Small pieces (`walkway` on a Type, and `ObjectTypeInfo.walkway` for Problems) may stand in a walkway without a Problem, as plants may.
- 39da97a: The tour has Play and Pause in the Editor. In the Viewpoints section **Play tour** has a play icon and becomes **Pause tour** while the tour plays; in 3D the plan's own buttons get the same Play / Pause icon a client's page shows. Pause holds the camera where it is and Play goes on from there; a touch of the plan still ends the tour. `PlanControls` takes `motion` and `onMotionToggle`.
- 13e1694: Two more plants: `plant-tall`, a 1.8 m floor plant, which Furnish puts in some corners of Zones from 40 m², and `planter-1.2m`, a long, low planter to divide an open space, a café or a terrace, placed by hand. On the 2D plan a plant is drawn round only when its footprint is about square, so a planter keeps its trough's shape.

### Patch Changes

- Updated dependencies [b63ae2e]
- Updated dependencies [13e1694]
- Updated dependencies [a39bf55]
- Updated dependencies [13e1694]
    - @areaform/objects@0.5.0
    - @areaform/core@0.5.0
    - @areaform/render-3d@0.5.0
    - @areaform/render-2d@0.5.0
    - @areaform/view@0.5.0
    - @areaform/wayfinding@0.5.0

## 0.4.0

### Minor Changes

- c17f294: In the Select tool, a drag with ⌘ (Ctrl elsewhere) held draws a selection box wherever it starts, even on a Zone, and moves nothing; with Shift too it adds to the selection, and a ⌘-click without a drag is a plain click. The keyboard shortcuts window and the embedding guide list it. `PointerInput` gains `meta`.
- c17f294: The Object tool's catalogue shows cards (ADR-0040 update: catalogue cards): each Type as it looks in 3D, drawn in the browser from its own model in the 3D Theme's colours, with its name and size, in two columns, grouped by what it is (Desks & tables, Seating, Storage, Shop, Plants) with a count; groups suiting the Space Kind come first and open, the rest folded, and only open groups draw their pictures. Under the cards, the Type hovered or picked shows its size, height and what it is for. A card dragged onto the plan places one Object there (the ghost and Wall snap show as it moves); a click still picks a Type to keep placing. A selected Object's Properties show its picture. The pictures' accent parts take `--af-accent` from the Editor's element, so a brand colour set there reaches them. `@areaform/objects`: each Type has a `group` and a `description` in every language, with `OBJECT_GROUPS` and `groupsFor(kind)`. `@areaform/render-3d`: `createObjectPictures()` draws a Type's picture, kept once drawn, and `pictureCamera()` places its camera. `EditorController` gains `dragObject` and `dropObject`.
- ae3c7fd: Contact shadows in 3D (ADR-0039): a soft band on the floor at the foot of every Wall, Obstacle and Stop, 0.4 m wide and 25 % darker at the foot, left out under doorways and off the floor, and gone with a Wall the cutaway lowers. It is built with the Level's meshes and costs nothing per frame. `shadows: false` (Renderer, View, `<Areaform3DView>`, the Editor's 3D canvas) leaves it out; `theme3d.shadow` sets its `strength` and `color`. `@areaform/core` exports `MITRE_LIMIT`, the length at which `wallOutlines` cuts a mitre square.
- d3552f5: The host's own sidebar sections (`sections`), after This Space, and `usePlacePick()` for them: the person presses where something stands on the plan and drags towards where it faces, such as a Kiosk Screen (ADR-0038); `controller.pickPlace()` underneath.
- c8bbd1d: **To check** in the sidebar, under Problems: the flags an AI assistant left in `meta.import` (Import Flags), each with its Element's name and the reason; a click shows the Element and **Done** clears the flag, one step to undo. Flags on deleted Elements are left out, and Done leaves every other entry in `meta.import` as it was. `toCheck` and `clearFlag` are exported for hosts. In English, Polish, Ukrainian and Russian.
- 1c24f7a: **Furnish** in a Zone's Properties, on the 2D plan (ADR-0040 update: Furnish): shows furniture for the Zone's Category as ghost footprints, with the rows along its longest side or along a side picked with a click, **Shuffle** for another layout by the same rules, **Apply** to add it in one step to undo, and **Cancel**. A Zone that already holds Objects asks before they are replaced. Selecting something else, another Level or 3D ends it. `EditorController` gains `startFurnish`, `shuffleFurnish`, `setFurnishSide`, `pickFurnishSide`, `applyFurnish` and `cancelFurnish`, and its state `furnish`.
- 6e4ac7a: Two new Problems for furniture (ADR-0040): `object-blocks-door`, an Object in the clear metre on either side of a door, entrance or exit, and `object-in-walkway`, an Object other than a plant standing in a corridor, aisle, hall or other walkway Zone. The Editor's Problems list names both in every language. `@areaform/core` exports the rule both use, `doorClearArea`, with `DOOR_CLEAR`, `WALKWAY_CATEGORIES`, `WALKWAY_OBJECT_GROUPS` and `rectangle`; `ObjectTypeInfo` gains `group`. `@areaform/objects`: Furnish keeps the same clear area through `doorClearArea`, so a furnished Zone never shows either Problem.
- c17f294: An Object's `rotation` is now degrees counter-clockwise, any angle (ADR-0040 update 2026-12-08), in place of 0 to 3 quarter turns: furniture can stand along a slanted Wall. Commands keep it within 0 to 360 and to a tenth of a degree (`normalRotation`); the Invariants and the JSON Schema accept 0 up to 360. Footprints, Problems and hit-testing use the exact turned rectangle (`objectRing`, `inObjectFrame`); `turnedFootprint` is gone. In the Editor the rotate handle turns an Object in 15° steps and catches any Wall's angle within 3° (Alt turns freely), R / Shift+R still turn ±90°, and Properties has a rotation field. The 2D scene's `object` item carries the unturned `size` and an `angle`, with `front: true`.
- c17f294: Objects can be edited in the Editor (ADR-0040): a click picks an Object rather than the Zone under it (a desk over the chair pushed under it), a drag moves it by grid steps, R and Shift+R turn a lone Object a quarter in place, Delete removes it, a box selects the ones wholly inside, and copy, cut, paste and duplicate carry them. Properties shows its Type's name, its size and Turn left / Turn right. `hitTest` takes `{ objects: true }` to pick Objects; the 2D Renderer does so in `edit` interaction only, so visitors' clicks still go to the Zone.
- c17f294: The Editor has an Object tool (key I, ADR-0040). Its catalogue in the sidebar lists the Types that suit the Space Kind first, then the rest under "All"; with one picked, a ghost of its footprint follows the pointer and each click places one, selected, as one undo step; R turns it first, Esc stops placing. Near a Wall (within 0.3 m) an Object goes flush against the Wall's face at its angle, facing away (each R a quarter turn on top, to stand it end-on), clear of the Walls meeting it at a corner, and only where its whole footprint is on the floor, so never on the outside of an outer Wall; chairs and other Types that tuck under others never snap to Walls; otherwise its centre goes to the grid, and Alt turns snapping off. Dragging a lone Object in any tool snaps the same way. Without a Type picked, the tool clicks, boxes, moves and turns Objects only, never the Zones under them, and lets go of anything else selected. `EditorController` gains `setObjectType`, its state `objectType`; render-2d exports `objectAt`; core exports `ringWithinShape`; the View's icons gain `object`.
- c17f294: Objects in 3D: furniture and pot plants grow up from the floor as names become readable, one draw call per Type. Their accent parts take the colour of the Zone they stand in, as drawn at the moment: a host's Style Override, focus and the highlight included; an Object in a Zone the host hides is hidden with it, and one outside any Zone takes `--af-accent`. Models load only for the Types a plan uses, after the plan shows. `objects: false` / `data-objects="off"` leaves them out, `objectModels` serves the models from elsewhere, and `theme3d.objects` sets their colours, each on its own.

    `@areaform/objects`: `modelUrl` without a base now names each model by a pattern a bundler such as Vite follows, so the models are copied into the build; with a base given without its last slash, the file name no longer replaces the folder's name.

- c17f294: Objects in the Document (ADR-0040): a Level's optional `objects`, each an `id`, a catalogue `type`, the `position` of its centre and a `rotation` of 0 to 3 quarter turns, changed through `object.add`, `object.update` and `object.delete`, in the JSON Schema, copied with a Level, and reported in a diff. Core's `objectRing`, `objectFront`, `objectZone` and `turnedFootprint` say where one stands. `diagnose` takes `objectTypes` (the catalogue's sizes and `tucks`) and reports an Object off the floor, overlapping a Wall, a Stop or another Object, in a Restricted Zone, or more than 3,000 on a Level; the Editor words them in four languages. The MCP server lists the catalogue in its Command reference and checks Objects at their real size.
- c17f294: A plan can carry its owner's brand colour (ADR-0033 update): the Document's optional `accent`, `#rrggbb`, set with `space.update` and in the Editor under This Space → Brand colour, which warns when white text on it is hard to read. The View uses it as `--af-accent` (pressed buttons, the route, Objects outside any Zone) unless the page sets its own; in the Editor, the catalogue and Properties pictures and the 3D view's Objects take it, while the Editor's own buttons keep Areaform's blue. A file with an accent that is not `#rrggbb` opens without it. The MCP's command reference shows it.

    Furniture follows it (ADR-0040 update): an Object's accent parts take its Zone's new optional `objectColor` first; then, in a shopping centre, an exhibition or self-storage, its Zone's colour; else the brand colour; else a neutral grey, `defaultTheme3D.objects.accent` now `#c9c7c0` (it was Areaform's blue). The cards and pictures follow the same rule. The Zone's Properties gain **Object colour**.

- d3552f5: Windows (ADR-0037): a new Opening kind, `window`, on a Wall, with optional `sill` and `top` heights (0.9 m and 2.1 m when absent). The 3D view keeps the Wall below and above it with glass between, the 2D plan draws the architect's symbol, Wayfinding never routes through one, and the Editor places windows with a kind picker beside the Door tool. Readers up to 0.3.0 refuse a plan with a window; from this version on, `fromJSON` skips an Opening of a kind it does not know instead of refusing the plan.
- c17f294: A Zone carries the Objects standing in it (ADR-0040; each belongs to the smallest Zone its centre is in, so a booth inside a hall keeps its desk, and a duplicate dragged off its original leaves the original's Objects behind): dragging it moves them too, as one undo step, and copying, cutting or duplicating it copies them. Hold Alt while dragging to move the Zone alone (and off the grid); the shortcuts window lists it.
- d3552f5: Zone Categories of your own and a complete built-in set (ADR-0018). A Document can define `categories`, each with a name in every Content Language, a `#rrggbb` colour and an icon from the new icon collection (58 Lucide icons, `iconCollection` in `@areaform/render-2d`); both views draw them, the tooltip names them, and the Editor has a Categories part in This Space. The built-in Presets now suggest 70 categories with colours, icons and names in en, pl, uk and ru, including a shopping centre's shop kinds; the `mall` walkway is called "Walkway".
- c17f294: Zone plinths in 3D (ADR-0039, update 2026-12-07): Walk-around Zones stand on a plinth with slightly darker sides, so from afar they read as blocks rather than paint. Open things (`booth`, `table`, `bar`, `terrace`, `bay`) stand 15 cm high, any other Walk-around Zone 5 cm, so a shop's door shows no step. Their outlines, names and contact shadows lie on top. `plinths: false` (Renderer, View, `<Areaform3DView>`, the Editor's 3D canvas) lays them flat. 2D does not change.
- c17f294: Turning a Zone, with R or the rotate handle, turns the Objects standing in it with it (ADR-0040); hold Alt on the handle to turn the Zone alone.

### Patch Changes

- d3552f5: The Create space form: every field 32px tall in every browser (Safari drew menus shorter than text fields), quieter labels, and width with depth, grid step with language, side by side.
- 9303636: The editor's licence says more plainly what needs a commercial licence. A Competing Offering is a product offered to others whose primary purpose is letting them draw or edit their own floor plans with the editor; building and hosting a product for a client, so that the client draws its own places, is allowed. Each version becomes MIT two years after it is first publicly distributed. Versions up to 0.3.0 keep the licence they were published with.
- ae3c7fd: New ids work on a page served over plain HTTP, such as a kiosk on a shop's own network or a plan opened by its address on the local network: browsers offer `crypto.randomUUID` only on secure pages, so `newId()` (now exported from `@areaform/core`) makes the same kind of id from `crypto.getRandomValues` there. The Editor uses it for every new Element.
- c17f294: Objects on the 2D plan (ADR-0040). In the Editor (`interaction: 'edit'`) each Object is drawn as its footprint with a bar along its front, a pot plant round, so it can be placed and moved; for visitors as a faint shade on the floor with no front, since the 2D plan is for finding the way. Chairs go under desks, Objects in a Zone the host hides go with it, and they fade with an unfocused Zone. `objects: false` (Renderer, View, `data-objects="off"`) leaves them out of 2D as well as 3D; `setObjects(on)` on the Renderer, `objects` in `buildScene`'s options, and `object`, `objectFront`, `plant` and `objectFaint` in the Theme. `@areaform/render-2d` now depends on `@areaform/objects` for footprints. The Editor's Problems use the catalogue's footprints, so a chair pushed under a desk is no longer reported as an overlap.
- d3552f5: Sidebar fields end on the panel's right padding in every browser: text fields no longer run past it in Safari, labels sit beside the first line of their value, the wall thickness keeps its unit on its line, and an Underlay's address sits beside Add.
- Updated dependencies [1c24f7a]
- Updated dependencies [c17f294]
- Updated dependencies [ae3c7fd]
- Updated dependencies [c8bbd1d]
- Updated dependencies [c17f294]
- Updated dependencies [6e4ac7a]
- Updated dependencies [a332403]
- Updated dependencies [c8bbd1d]
- Updated dependencies [1c24f7a]
- Updated dependencies [1c24f7a]
- Updated dependencies [6e4ac7a]
- Updated dependencies [ae3c7fd]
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
- Updated dependencies [c17f294]
- Updated dependencies [0384b25]
- Updated dependencies [c17f294]
- Updated dependencies [4a91661]
- Updated dependencies [ae3c7fd]
- Updated dependencies [ae3c7fd]
- Updated dependencies [d3552f5]
- Updated dependencies [d3552f5]
- Updated dependencies [6e4ac7a]
- Updated dependencies [d3552f5]
- Updated dependencies [d3552f5]
- Updated dependencies [c17f294]
    - @areaform/objects@0.4.0
    - @areaform/render-3d@0.4.0
    - @areaform/core@0.4.0
    - @areaform/view@0.4.0
    - @areaform/render-2d@0.4.0
    - @areaform/wayfinding@0.4.0

## 0.3.0

### Minor Changes

- a9d7557: Inner Spaces in any Zone, at any depth (ADR-0034). The Inner Space Plugin goes into an Inner Space's own Inner Spaces (house → flat → room → shelf → box), laying each plan into every fitted level above; `enter(zoneId)` goes in from the plan shown now, and `leave()` goes up one level. From two levels down a breadcrumb under **← back** goes straight back to any level, and going into a plan already shown above goes back to it instead of round in a circle. Wayfinding takes `directionsIn(doc)`, so each Space's own Directions switch holds inside it: one without shows no card, Here or route, and no Through route goes into it; `placeCard.host` takes `showing` to match. The core's `diagnose` gives `zone-id-slash` for a Zone id holding `/`, which joins the Zones of a link inside. The Editor shows **Inside** on every Zone, with **Make a plan for this zone** and **Fit to the zone**; `makeForUnit` is now `makeForZone` (the old name still works, deprecated) and is given the Space Kind guessed from this Space's (a shopping centre's unit holds a store; anything else, its own Kind), and a `name` for the new Space: the Zone's label, else its Zone Category's name, else "Inside {outer}". Its request is the exported `ZonePlanRequest` (`MakeForZone`). The source may give `open(space)`, which opens the plan just made, and `canOpen(space)`, which shows **Open** on **Inside** for a named Space the person may edit. Problems gains "Flat 4 leads back to Maple House" (`inner-space-loop`). A Space can be renamed: the new **This Space** section, after Properties, has its **Name** (in the language being filled in, as a Zone's label) and its Space Kind, whose picker, as in the create form, has **Other…** for a Kind of the client's own. `<AreaformEditor>` takes `canRename` (false shows the name read-only) and `renaming`, which opens the section with the name selected; the source's `open(space, { made })` says a Space was just made. **Make a plan for this zone** is off for a Zone under 0.5 × 0.5 m, and gives the new Space (`makeForZone`'s `gridStep`) the coarsest step that fits ten times across the Zone. The grid step is now a dropdown beside the units in the toolbar and in the create form, from a ladder in metres or in feet and inches. `restoreFolded` and `SIDEBAR_SECTIONS` help a host bring back saved `foldedSections`, folding a section added since. `<AreaformEditor>` takes `spaceExtra`, the host's own at the end of **This Space**, such as hosted **Make it a place**. Through routes go through every fitted level: `InnerUnit` gives, from two levels down, the Zones gone through joined by `/` and the plans on the way (`via`).
- 8289ac8: Inner Spaces (see Inner Space in `CONTEXT.md`): a Zone can show another Space inside it, such as a shop's own plan in a shopping centre's unit. `innerSpace: { space, fit? }` on a Zone, in the format and the JSON Schema; `placeDocument`, `fitToUnit` and `fitsUnit` in the core. The View gets `showSpace`, `getHomeDocument` and `spaceChange`, and `placeCard`, through which a Plugin puts buttons on Wayfinding's place card; Wayfinding keeps each Space's Here and route apart. The new Inner Space Plugin (`@areaform/view/plugins/innerSpace`) adds **See inside** to a unit's card, goes in and comes back out with **← back**, and has `enter` and `leave` for the page. The Editor gets **Inside** on a shopping centre's Zones (paste a link, choose or make a plan, **Fit to the unit**) through its `innerSpaces` prop, and two Problems: an Inner Space that is not published, and one that no longer fits its unit. The place card's close button now reads the message `placeCard.close` (it was `wayfinding.close`), shared by every Plugin that draws a place card. For the centre's counts, the Inner Space Plugin takes `onEnter(unit)`, and the Editor's `innerSpaces` source may give `opens()`, shown on a unit's **Inside**. With a fit, one route goes from Here in the centre through the shop's entrance to a department, with an **Enter …** step: `withInnerSpace` in the core, and `showSpace`'s `unit` (on `spaceChange`) in the View.
- e528884: A `storage` Space Kind for self-storage: its Preset rents units (`unit`, exclusive, routes go round them) along corridors, with a reception, a loading bay, parking, an office, WCs and service rooms, on a 25 cm grid with 3 m Levels. A new `reception` Zone Category, with its colour and the `concierge-bell` icon, named in English, Polish, Ukrainian and Russian. The Editor's wizard offers "Self-storage", and the MCP server lists the Kind.

### Patch Changes

- Updated dependencies [a9d7557]
- Updated dependencies [a9d7557]
- Updated dependencies [8289ac8]
- Updated dependencies [8289ac8]
- Updated dependencies [e528884]
    - @areaform/view@0.3.0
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

- Plan files picked by a person, as Import a plan uses them in the playground and the hosted builder: `sortDraftFiles(files)` finds `plan.json` and the images next to it in a picked folder (`DraftFiles`); `relativeSources(doc)` lists the Underlay `src`s that name such a file rather than a URL; `describeLoadError` and `describeLoadErrors` say in plain sentences why a plan file does not load, naming what is wrong by its id or its place in the file.

### Patch Changes

- Updated dependencies
    - @areaform/render-3d@0.2.0
    - @areaform/view@0.2.0
    - @areaform/core@0.2.0
    - @areaform/render-2d@0.2.0
    - @areaform/wayfinding@0.2.0

## 0.1.0

### Minor Changes

- First public release, under the Business Source License 1.1 (see LICENSE). Drawing tools for Walls, Openings, Zones, Outlines and Underlays with calibration, snapping, selection and clipboard in a framework-free controller, and `<AreaformEditor>` for React.
