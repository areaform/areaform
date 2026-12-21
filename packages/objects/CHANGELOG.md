# @areaform/objects

## 0.5.0

### Minor Changes

- 13e1694: Seasonal Objects: a new Seasonal group in the catalogue with eight Types for the holidays, for offices, shops, shopping centres, cafés and exhibitions: a Christmas tree and a pile of gifts, an Easter egg on a stand and a basket of eggs, a carved pumpkin and a pile of pumpkins, a heart to take photos in and a small heart on a stand. They are placed and taken away by hand; Furnish never places them. A Type may now fix its own `base` and `dark` colours (`colors`: a pumpkin's orange, a red heart) while its `accent` still takes the place's colour, so the tree's baubles and star follow the brand. Small pieces (`walkway` on a Type, and `ObjectTypeInfo.walkway` for Problems) may stand in a walkway without a Problem, as plants may.
- 13e1694: Two more plants: `plant-tall`, a 1.8 m floor plant, which Furnish puts in some corners of Zones from 40 m², and `planter-1.2m`, a long, low planter to divide an open space, a café or a terrace, placed by hand. On the 2D plan a plant is drawn round only when its footprint is about square, so a planter keeps its trough's shape.

### Patch Changes

- b63ae2e: The furniture's 3D models load in Vite's dev server without `optimizeDeps.exclude`: each model now has its own fixed `new URL(…, import.meta.url)`, which survives pre-bundling, where one address made from the Type's name was lost and the furniture showed as grey boxes. `objectModels` also takes a path on the page's site, such as `/models/`, besides a full URL.
- Updated dependencies [13e1694]
    - @areaform/core@0.5.0

## 0.4.0

### Minor Changes

- 1c24f7a: Four more Object Types for cafés and stands: `table-cafe-0.7m` (a square café table on one post), `chair-cafe`, `stool-bar` and `stool` (low, without a back). The three seats tuck under a table or a counter.
- c17f294: The Object tool's catalogue shows cards (ADR-0040 update: catalogue cards): each Type as it looks in 3D, drawn in the browser from its own model in the 3D Theme's colours, with its name and size, in two columns, grouped by what it is (Desks & tables, Seating, Storage, Shop, Plants) with a count; groups suiting the Space Kind come first and open, the rest folded, and only open groups draw their pictures. Under the cards, the Type hovered or picked shows its size, height and what it is for. A card dragged onto the plan places one Object there (the ghost and Wall snap show as it moves); a click still picks a Type to keep placing. A selected Object's Properties show its picture. The pictures' accent parts take `--af-accent` from the Editor's element, so a brand colour set there reaches them. `@areaform/objects`: each Type has a `group` and a `description` in every language, with `OBJECT_GROUPS` and `groupsFor(kind)`. `@areaform/render-3d`: `createObjectPictures()` draws a Type's picture, kept once drawn, and `pictureCamera()` places its camera. `EditorController` gains `dragObject` and `dropObject`.
- c8bbd1d: Furnish has a `kitchen` rule in any Space Kind: counters along the longest Wall with no door, and from 10 m² a café table with four chairs, or two. An open space keeps its groups of desks and fills what they leave with pairs and single desks, a walkway round each; `desks: 'pairs'` (a new `FurnishOptions` field) lays pairs and single desks only, which seats more in a small room. Furnish checks each footprint's box first, so it is faster than before.
- 1c24f7a: `furnishPlan(doc, { skip })` furnishes every Zone of a plan that Furnish has a rule for and that holds no Objects of its own yet, smallest Zones first, with ids numbered after each Zone so the same plan always gives the same ids. Furnish also keeps clear of Objects already near the Zone, and looks only at those, so it stays quick on a large plan.
- 1c24f7a: `furnishZone(doc, levelId, zoneId, { direction, variant })` proposes furniture for one Zone from fixed rules per Zone Category (ADR-0040 update: Furnish): offices, shops, checkouts, cafés, bars, exhibition booths and lounges, and plants for corridors and entrances. Everything it proposes is clear of Walls, Stops, doors, open sides, the Zones inside it and each other, so it shows no Problem. `furnishCommands` turns a proposal into Commands, `zoneObjects` gives the Objects a Zone owns, `furnishRule` says which rule a Zone gets, and `longestSide` and `sideDirection` give a row direction. `@areaform/core` now exports `locateInShape` (with its `Location` type), `ringsOverlap` and `signedArea`.
- 6e4ac7a: Two new Problems for furniture (ADR-0040): `object-blocks-door`, an Object in the clear metre on either side of a door, entrance or exit, and `object-in-walkway`, an Object other than a plant standing in a corridor, aisle, hall or other walkway Zone. The Editor's Problems list names both in every language. `@areaform/core` exports the rule both use, `doorClearArea`, with `DOOR_CLEAR`, `WALKWAY_CATEGORIES`, `WALKWAY_OBJECT_GROUPS` and `rectangle`; `ObjectTypeInfo` gains `group`. `@areaform/objects`: Furnish keeps the same clear area through `doorClearArea`, so a furnished Zone never shows either Problem.
- c17f294: A new package: the built-in catalogue of Objects (ADR-0040). Twelve low-poly models, office, shop and a pot plant, as `.glb` files under CC BY 4.0, with their Types: names in English, Polish, Ukrainian and Russian, the Space Kinds they suit, and footprints and heights read from the models. `objectType`, `typesFor`, `modelUrl`, and `checkModel` for the model standard.

### Patch Changes

- c17f294: Objects in 3D: furniture and pot plants grow up from the floor as names become readable, one draw call per Type. Their accent parts take the colour of the Zone they stand in, as drawn at the moment: a host's Style Override, focus and the highlight included; an Object in a Zone the host hides is hidden with it, and one outside any Zone takes `--af-accent`. Models load only for the Types a plan uses, after the plan shows. `objects: false` / `data-objects="off"` leaves them out, `objectModels` serves the models from elsewhere, and `theme3d.objects` sets their colours, each on its own.

    `@areaform/objects`: `modelUrl` without a base now names each model by a pattern a bundler such as Vite follows, so the models are copied into the build; with a base given without its last slash, the file name no longer replaces the folder's name.

- Updated dependencies [ae3c7fd]
- Updated dependencies [c8bbd1d]
- Updated dependencies [6e4ac7a]
- Updated dependencies [1c24f7a]
- Updated dependencies [6e4ac7a]
- Updated dependencies [ae3c7fd]
- Updated dependencies [c17f294]
- Updated dependencies [c17f294]
- Updated dependencies [c17f294]
- Updated dependencies [c17f294]
- Updated dependencies [6e4ac7a]
- Updated dependencies [d3552f5]
- Updated dependencies [d3552f5]
    - @areaform/core@0.4.0
