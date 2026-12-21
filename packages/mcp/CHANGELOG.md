# @areaform/mcp

## 0.3.0

### Minor Changes

- 39da97a: Tool descriptions say only what each tool does; how to work with the tools moved into the server's instructions. New exports: `WORKING_NOTES` (the part of the instructions both servers share), and `descriptionProblems` with `TOOL_NAMES` to check a tool's description. The instructions add: never move a calibrated Source image.

### Patch Changes

- Updated dependencies [b63ae2e]
- Updated dependencies [13e1694]
- Updated dependencies [a39bf55]
- Updated dependencies [13e1694]
    - @areaform/objects@0.5.0
    - @areaform/core@0.5.0
    - @areaform/render-3d@0.5.0
    - @areaform/render-2d@0.5.0

## 0.2.0

### Minor Changes

- 6e4ac7a: `furnish_zone` takes `zoneIds` to furnish many Zones of a Level in one call and one undo step, such as every stand of a hall (at most 300); a Zone it cannot furnish (no rule, Restricted, unknown, or already furnished without `replace`) is skipped with the reason. `render_preview` loads one font file instead of scanning every system font (about 300 ms down to about 100 on a hall of 1,200 Objects), and `ServerOptions.rasterize` lets a host draw previews elsewhere: `workerRasterizer()` draws them on worker threads, a few at a time.
- 1c24f7a: `furnish_zone`: fills one Zone with Objects by the same rules as the Editor's Furnish button, rows along its longest side or a side given, applied as one undo step. It asks first: a Zone that already holds Objects is refused until called with `replace: true`. `dryRun` only says what it would add.
- c8bbd1d: `flag` clears flags too: `done` takes the Elements (and, if given, the reason) whose flags the person has answered or the agent has fixed, all or none, in a call of its own; the answer lists them as `cleared`. `DraftSession` gains `clearFlags`. The Command reference shows `level.update` with a ceiling `height` and `space.update` with a Space `kind`, both of which already worked. `furnish_zone` takes `desks` (`groups` or `pairs`) for an open space, and when the groups seat four or fewer and pairs would seat more, its answer carries `ask`, a question for the person.
- 6e4ac7a: Easier on large plans. `get_document` can return less: one Level (`levelId`), some parts of each Level (`include`), or a `summary` of counts and Zone names; with none, the whole Document as before. `flag` takes several flags at once (`flags`), all or none, and answers with only the flags added and the total, instead of the whole list each time. `render_preview` draws Objects as their catalogue footprints, turned, with a tick on the front, red when a Problem names them, and reports `objectsDrawn`. `get_diagnostics` includes the new furniture Problems from `@areaform/core`. `DraftSession` gains `flagMany`, and `SourceImage` (what `attachSource` takes) gains `src`, where the Underlay finds the image such as an uploaded asset's id, and `ref`, what the Source is called in `meta.import`.
- 6e4ac7a: A Source image can be attached before it is calibrated: `SourceImage.beforeCalibration` places it at 1 px = 1 cm (`PROVISIONAL_METRES_PER_PIXEL`) without writing a scale, `render_preview` then answers `sourceNotCalibrated` with how to read the image's pixels from the preview, and `calibrate` puts it at its real size. `imageInfo` (a PNG's or JPEG's type and size from its bytes) is exported.
- d3552f5: `figma_extract` reads `Window` layers as windows on their Wall, with the sill and top from a name such as `Window 0.8-2.5`, and skips a window on no Wall. The command reference shows the Space's own Zone Categories with the icon collection's ids, and windows with their heights.
- c17f294: Objects in the Document (ADR-0040): a Level's optional `objects`, each an `id`, a catalogue `type`, the `position` of its centre and a `rotation` of 0 to 3 quarter turns, changed through `object.add`, `object.update` and `object.delete`, in the JSON Schema, copied with a Level, and reported in a diff. Core's `objectRing`, `objectFront`, `objectZone` and `turnedFootprint` say where one stands. `diagnose` takes `objectTypes` (the catalogue's sizes and `tucks`) and reports an Object off the floor, overlapping a Wall, a Stop or another Object, in a Restricted Zone, or more than 3,000 on a Level; the Editor words them in four languages. The MCP server lists the catalogue in its Command reference and checks Objects at their real size.

### Patch Changes

- cbbb56e: `mcpName` in `package.json`: the name the server is listed under in the MCP Registry, `app.areaform/areaform-local`, which the Registry checks against npm's copy before it lists a version.
- 1f18f64: `three` is a dependency of `@areaform/mcp`, which draws furniture pictures with it, so installs that skip peer dependencies start too.
- 6e4ac7a: Every tool now has a title and MCP's four hints (read only, destructive, idempotent, open world), set from what it really does, so MCP clients ask before a tool writes files or drops the Draft, and not before one only reads.
- c17f294: An Object's `rotation` is now degrees counter-clockwise, any angle (ADR-0040 update 2026-12-08), in place of 0 to 3 quarter turns: furniture can stand along a slanted Wall. Commands keep it within 0 to 360 and to a tenth of a degree (`normalRotation`); the Invariants and the JSON Schema accept 0 up to 360. Footprints, Problems and hit-testing use the exact turned rectangle (`objectRing`, `inObjectFrame`); `turnedFootprint` is gone. In the Editor the rotate handle turns an Object in 15° steps and catches any Wall's angle within 3° (Alt turns freely), R / Shift+R still turn ±90°, and Properties has a rotation field. The 2D scene's `object` item carries the unturned `size` and an `angle`, with `front: true`.
- c17f294: A plan can carry its owner's brand colour (ADR-0033 update): the Document's optional `accent`, `#rrggbb`, set with `space.update` and in the Editor under This Space → Brand colour, which warns when white text on it is hard to read. The View uses it as `--af-accent` (pressed buttons, the route, Objects outside any Zone) unless the page sets its own; in the Editor, the catalogue and Properties pictures and the 3D view's Objects take it, while the Editor's own buttons keep Areaform's blue. A file with an accent that is not `#rrggbb` opens without it. The MCP's command reference shows it.

    Furniture follows it (ADR-0040 update): an Object's accent parts take its Zone's new optional `objectColor` first; then, in a shopping centre, an exhibition or self-storage, its Zone's colour; else the brand colour; else a neutral grey, `defaultTheme3D.objects.accent` now `#c9c7c0` (it was Areaform's blue). The cards and pictures follow the same rule. The Zone's Properties gain **Object colour**.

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
- Updated dependencies [d3552f5]
- Updated dependencies [6e4ac7a]
- Updated dependencies [d3552f5]
- Updated dependencies [d3552f5]
- Updated dependencies [c17f294]
    - @areaform/objects@0.4.0
    - @areaform/render-3d@0.4.0
    - @areaform/core@0.4.0
    - @areaform/render-2d@0.4.0

## 0.1.2

### Patch Changes

- e528884: A `storage` Space Kind for self-storage: its Preset rents units (`unit`, exclusive, routes go round them) along corridors, with a reception, a loading bay, parking, an office, WCs and service rooms, on a 25 cm grid with 3 m Levels. A new `reception` Zone Category, with its colour and the `concierge-bell` icon, named in English, Polish, Ukrainian and Russian. The Editor's wizard offers "Self-storage", and the MCP server lists the Kind.
- Updated dependencies [a9d7557]
- Updated dependencies [8289ac8]
- Updated dependencies [e528884]
    - @areaform/core@0.3.0
    - @areaform/render-3d@0.3.0

## 0.1.1

### Patch Changes

- Updated dependencies
    - @areaform/render-3d@0.2.0
    - @areaform/core@0.2.0

## 0.1.0

### Minor Changes

- First public release. An MCP server (`npx @areaform/mcp`) through which an agent such as Claude builds a Draft of a plan from a Figma frame or an image for a person to review, and updates a saved plan from the person's own records.
