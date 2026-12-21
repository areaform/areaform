# @areaform/render-2d

## 0.5.0

### Minor Changes

- 13e1694: Two more plants: `plant-tall`, a 1.8 m floor plant, which Furnish puts in some corners of Zones from 40 m², and `planter-1.2m`, a long, low planter to divide an open space, a café or a terrace, placed by hand. On the 2D plan a plant is drawn round only when its footprint is about square, so a planter keeps its trough's shape.

### Patch Changes

- Updated dependencies [b63ae2e]
- Updated dependencies [13e1694]
- Updated dependencies [13e1694]
    - @areaform/objects@0.5.0
    - @areaform/core@0.5.0

## 0.4.0

### Minor Changes

- c17f294: A halo round every Zone name and category icon (ADR-0010 update), so furniture, Underlay images and lines under a name never cross it: a band about 2.5 px wide on screen in the colour of the Zone as drawn (its category, Style, the host's runtime look, or the pale grey of an unfocused Zone), the floor's for a Zone with no fill. On the bare floor it cannot be seen. In 3D it comes from the same distance field, and names are drawn over furniture (a stencil keeps Objects off them), while Walls still hide them. `Theme.labelHalo` and `Theme3D.labelHalo` set its `width` (0: none) and an optional fixed `color`; `blend()` is exported from `@areaform/render-2d`. Window glass is now drawn after furniture, so furniture behind a window is tinted by it.
- c17f294: An Object's `rotation` is now degrees counter-clockwise, any angle (ADR-0040 update 2026-12-08), in place of 0 to 3 quarter turns: furniture can stand along a slanted Wall. Commands keep it within 0 to 360 and to a tenth of a degree (`normalRotation`); the Invariants and the JSON Schema accept 0 up to 360. Footprints, Problems and hit-testing use the exact turned rectangle (`objectRing`, `inObjectFrame`); `turnedFootprint` is gone. In the Editor the rotate handle turns an Object in 15° steps and catches any Wall's angle within 3° (Alt turns freely), R / Shift+R still turn ±90°, and Properties has a rotation field. The 2D scene's `object` item carries the unturned `size` and an `angle`, with `front: true`.
- c17f294: Objects can be edited in the Editor (ADR-0040): a click picks an Object rather than the Zone under it (a desk over the chair pushed under it), a drag moves it by grid steps, R and Shift+R turn a lone Object a quarter in place, Delete removes it, a box selects the ones wholly inside, and copy, cut, paste and duplicate carry them. Properties shows its Type's name, its size and Turn left / Turn right. `hitTest` takes `{ objects: true }` to pick Objects; the 2D Renderer does so in `edit` interaction only, so visitors' clicks still go to the Zone.
- c17f294: The Editor has an Object tool (key I, ADR-0040). Its catalogue in the sidebar lists the Types that suit the Space Kind first, then the rest under "All"; with one picked, a ghost of its footprint follows the pointer and each click places one, selected, as one undo step; R turns it first, Esc stops placing. Near a Wall (within 0.3 m) an Object goes flush against the Wall's face at its angle, facing away (each R a quarter turn on top, to stand it end-on), clear of the Walls meeting it at a corner, and only where its whole footprint is on the floor, so never on the outside of an outer Wall; chairs and other Types that tuck under others never snap to Walls; otherwise its centre goes to the grid, and Alt turns snapping off. Dragging a lone Object in any tool snaps the same way. Without a Type picked, the tool clicks, boxes, moves and turns Objects only, never the Zones under them, and lets go of anything else selected. `EditorController` gains `setObjectType`, its state `objectType`; render-2d exports `objectAt`; core exports `ringWithinShape`; the View's icons gain `object`.
- c17f294: Objects on the 2D plan (ADR-0040). In the Editor (`interaction: 'edit'`) each Object is drawn as its footprint with a bar along its front, a pot plant round, so it can be placed and moved; for visitors as a faint shade on the floor with no front, since the 2D plan is for finding the way. Chairs go under desks, Objects in a Zone the host hides go with it, and they fade with an unfocused Zone. `objects: false` (Renderer, View, `data-objects="off"`) leaves them out of 2D as well as 3D; `setObjects(on)` on the Renderer, `objects` in `buildScene`'s options, and `object`, `objectFront`, `plant` and `objectFaint` in the Theme. `@areaform/render-2d` now depends on `@areaform/objects` for footprints. The Editor's Problems use the catalogue's footprints, so a chair pushed under a desk is no longer reported as an overlap.
- d3552f5: `focus(zoneIds)` on the View, both renderers and the snippet's `element.areaform` (ADR-0038): the Zones named keep their colours with a thick outline on every Level, and every other Zone turns pale with its name faded, in 2D and 3D, e.g. a category's shops picked beside the plan. `[]`, `reset()` or a new focus ends it. React: the `focus` prop. The Theme gains `focus`, `unfocused` and `unfocusedLabelOpacity`.
- d3552f5: Windows (ADR-0037): a new Opening kind, `window`, on a Wall, with optional `sill` and `top` heights (0.9 m and 2.1 m when absent). The 3D view keeps the Wall below and above it with glass between, the 2D plan draws the architect's symbol, Wayfinding never routes through one, and the Editor places windows with a kind picker beside the Door tool. Readers up to 0.3.0 refuse a plan with a window; from this version on, `fromJSON` skips an Opening of a kind it does not know instead of refusing the plan.
- d3552f5: Zone Categories of your own and a complete built-in set (ADR-0018). A Document can define `categories`, each with a name in every Content Language, a `#rrggbb` colour and an icon from the new icon collection (58 Lucide icons, `iconCollection` in `@areaform/render-2d`); both views draw them, the tooltip names them, and the Editor has a Categories part in This Space. The built-in Presets now suggest 70 categories with colours, icons and names in en, pl, uk and ru, including a shopping centre's shop kinds; the `mall` walkway is called "Walkway".

### Patch Changes

- c17f294: A host page's prose rules no longer reach inside the View: a `* + * { margin-top }`, as in Starlight and many CMS themes, had pushed the overlay below the plan, so the outline of a plan inside a zone, the place card and the breadcrumb sat 16 px low, and the 2D / 3D buttons drew apart. A margin of the View's own is now written as `.af-view .af-…`.

    In 2D the place card over a Zone now stands at the Zone's top edge, or just above the name in a tall one, so the name stays in sight; it keeps below the breadcrumb of a plan inside a zone, and its gap is the `--af-card-gap` custom property (12 px, 18 px large). The breadcrumb's links and the current name share one baseline.

    `@areaform/render-2d`: a free Opening, one in no Wall, is drawn as a narrow gap in the line it crosses, no longer a Wall's depth that covered what stood beside it, such as the boxes along a shelf's front.

- 0384b25: A plan out of sight costs nothing: scrolled off the page, the View stops drawing in 2D and in 3D, and draws again when it comes back (its motion already held). The 3D renderer gets `setPaused(paused)`, as the 2D one has; Pixi's page-wide ticker, which kept asking for a frame 60 times a second for its clean-ups, now runs only while a 2D plan draws.
- Updated dependencies [1c24f7a]
- Updated dependencies [c17f294]
- Updated dependencies [ae3c7fd]
- Updated dependencies [c8bbd1d]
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
- Updated dependencies [6e4ac7a]
- Updated dependencies [d3552f5]
- Updated dependencies [d3552f5]
    - @areaform/objects@0.4.0
    - @areaform/core@0.4.0

## 0.3.0

### Minor Changes

- e528884: A `storage` Space Kind for self-storage: its Preset rents units (`unit`, exclusive, routes go round them) along corridors, with a reception, a loading bay, parking, an office, WCs and service rooms, on a 25 cm grid with 3 m Levels. A new `reception` Zone Category, with its colour and the `concierge-bell` icon, named in English, Polish, Ukrainian and Russian. The Editor's wizard offers "Self-storage", and the MCP server lists the Kind.

### Patch Changes

- Updated dependencies [a9d7557]
- Updated dependencies [8289ac8]
- Updated dependencies [e528884]
    - @areaform/core@0.3.0

## 0.2.0

### Patch Changes

- @areaform/core@0.2.0

## 0.1.0

### Minor Changes

- First public release. Draws a Document with PixiJS v8, loaded on first use: camera, level of detail, hit-testing, Element events, Style Overrides and a Theme.
