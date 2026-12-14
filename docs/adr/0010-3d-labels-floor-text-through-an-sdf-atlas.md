---
status: accepted
---

# 3D labels are text on the floor, baked at runtime into one SDF atlas

The 3D view ([ADR-0007](0007-imperative-three-renderer.md)) draws no text, so nobody can tell which booth or shop is where without clicking. A visitor scans a plan by eye; clicking hundreds of Zones to find one name does not work, and hover does not exist on phones or wall-mounted screens. So Zone labels are always shown, as indoor maps do, with a click for details and a search that highlights as separate features on top of picking. Only Zone labels: Level and Connection names wait for Content Languages, and dimensions are an editing aid in a read-only view.

A label is painted on the floor of its Zone, like a decal, at its `labelAnchor` (polylabel otherwise), sized in metres by `labelSize` and coloured by `labelColor`, exactly as in 2D. Walls and Obstacles hide it by depth, and it needs no collision pass, because every label stays inside its own Zone. It follows the plan's x axis as in 2D, and turns 180° when the camera looks at it from behind, so it never reads upside down; the turn is a shader uniform from the camera's azimuth, so orbiting rebuilds nothing. A name too wide for its Zone wraps to two lines, then shrinks; one smaller than the Theme's `minLabelPx` on screen is hidden. That fit rule is one function shared with render-2d, so a booth reads the same in both views, and `labelSize` becomes the largest a label may be, not its fixed size. Floor text squashes when the camera is low; the Zone that is hovered, selected or found by a search will get a standing, screen-facing label once picking exists.

Text is laid out by the browser: each label's lines are drawn with `fillText` in the 2D Theme's `system-ui` stack, turned into a signed distance field (as Mapbox does for CJK at runtime), and packed into 2048 px atlas pages, so a Level's labels are a draw call per page (one for a typical plan) and stay sharp close up. Whole lines are drawn rather than glyphs, so scripts that join or reorder letters (Arabic, Hebrew, Devanagari) come out right. Baking happens in the viewer when a Level is shown, never on a server and never in the Document, because the words change at runtime (host text, the visitor's Content Language). The text comes from one resolver both views call: `zone.label` today, the host's runtime text and the Content Language later.

What to draw is decided in a pure layer, `buildLevelLabels` (Level and a measuring function in, lines, size, anchor and floor rectangle out), tested without WebGL like `buildLevelMeshes`; the Three.js adapter only bakes and uploads. Hosts can turn labels off with `Renderer3DOptions.labels` and style them with `Theme3D.label`, which falls back to the 2D Theme's `label`.

## Update 2026-12-08: name halo

Furniture ([ADR-0040](0040-objects-from-a-built-in-catalogue.md)) puts lines and boxes under the names: a desk's edge runs through "Meeting 4A" in 2D, and in 3D a desk standing on a name hides part of it. So every Zone name and category icon gets a **halo**, a band about 2.5 px wide on screen around each letter, in both views:

- **Its colour is the Zone's fill as drawn at that moment**: the category's colour, the Zone's Style, the host's runtime look (a booth's status), or the pale grey of a Zone out of focus; the floor's colour for a Zone with no fill. On the bare floor it cannot be seen; it only wipes out what crosses the text. It fades with its name. Host logos keep their own colours and get none.
- **It never changes the customer's colours.** A name coloured like its Zone (white on white) stays as they set it; the halo does not switch to a contrasting colour, and the Editor shows no warning.
- **In 3D it is drawn by the same distance field**, a few lines in the shader, so it costs no textures or memory. Names are drawn over furniture, so an Object never hides a word; Walls and Obstacles still hide names by depth as before.
- **Always on**, with no switch on the snippet. Hosts change it through the Theme only: `labelHalo` in the 2D Theme and `Theme3D`, its width in pixels (0 turns it off) and an optional colour to use instead of the Zone's.

Considered and rejected: a background box behind each name (readable, but thirty boxes look like an app's interface laid over the plan and cover more furniture than a halo); a dark outline round the letters (heavy and cartoonish); a halo that turns dark or light by contrast (it would override colours a customer chose on purpose); furniture going see-through under a name (costly, and it looks like a fault).

## Update 2026-12-14: names show through Walls, lighter Walls

In a small room seen at a tilt, its own Walls hide its name, and a full-height Obstacle (a shaft, a column) hides the name behind it: the owner's first plan made by an assistant lost "1 Corridor" behind a vent shaft and "7 Accounting" behind its walls. The cutaway lowers only Walls nearer than the camera's target, so it cannot help there.

- **A name a Wall or an Obstacle stands in front of shows through it at 45 %**, halo included; in open view it is as before. It is the same quads drawn a second time where something nearer is drawn (`depthFunc` Greater), leaving no stencil, so furniture in front of a Wall keeps its shape. Icons follow their names.
- **On by default**, in the Editor always. A site turns it off with `data-names-through="off"` (`namesThrough: false` on the Renderer, the View and `<Areaform3DView>`), for a plain architectural look.
- **Obstacles keep standing full height**: a shaft or a column is a landmark, and with names showing through, nothing needs it lowered.

The same day, from the owner's renders of the same office, the 3D look gets lighter and the cutaway steadier:

- **Walls' sides are white** (`#fbfaf7`, were `#e4e3dd`) and **shaded more softly** (the hemisphere light's ground colour `#cfcfc9`, was `#8a8a84`, which lights the sides only): a Wall's shaded side stays white and still differs from its sunlit one. **Tops stay dark**, the 2D Wall fill, so from above 3D still reads like the plan; mid-grey tops were tried and rejected.
- **Obstacles' sides are light grey** (`theme3d.obstacle`, `#d2d1cb`, a step darker than the Walls), their tops the 2D Obstacle fill, and they are **5 % see-through**, drawn before the names: a shaft still reads as solid, and a name behind it shows through paler as behind a Wall. 30, 50 and 90 % were rendered: from 30 % a shaft reads as glass, at 90 % the landmark is gone.
- **A Wall goes down up to 2 m past the orbit target** (`CUT_BEYOND`), not only nearer than it: a Wall through the middle of the view went down seen from one side and stood from the other, by which side of the target its middle lay. Lowering each part of a Wall by its own distance was rendered and rejected: long Walls came out sloped. Low Walls everywhere (1.2 m) were rendered and rejected: windows turned the Walls into battlements. See-through Walls were rejected without rendering: Walls behind Walls blur into a haze and flicker as the camera turns.
- **Close up, names fade**: lying on the floor, a name grows as the camera nears it, until it is the biggest thing on screen and runs under the furniture. From letters 20 px tall on screen it fades, to 10 % by 60 px and closer (60 → 120 px at 25 %, then 40 → 80 px at 10 %, were rendered first; the owner wanted it earlier), never out, so it still says which room you are in. Each name by its own size; an icon by its name's, so the two fade together; an icon without a name (a Stop's, or a Zone's shown alone) by its own. With a Wall in front it is 45 % of that. Its halo fades with it, the cut it makes in furniture too: furniture no longer keeps off names by the stencil; a name is drawn again over the furniture standing on it, as strong as the name, so at full strength nothing changes and a faded name lets the desk under it show. Every pass of a name (open view, behind a Wall, over furniture) has the same depth bias, or a copy would find the Zone under its name "in front" at a distance. Everywhere, the Editor too, with no switch. Fading only where a name crosses furniture was rejected: the halo already clears what crosses it.

Considered and rejected: names drawn fully on top (a name at full strength across a Wall reads as the Wall's); names lifted above the Walls' height (every plan's look changes, and the turning and fading built for floor names would be redone); cutting Obstacles down like Walls (a landmark lost, and Walls beyond the target would still hide names).

## Considered Options

- **Information on click only.** No clutter, but a visitor cannot find a name they cannot see, and the 3D view stays coloured blocks.
- **Screen-facing labels for every Zone.** Readable from any angle, but they overlap at low angles and need collision and priorities, and the 3D view stops looking like the plan. Kept for the one Zone in focus.
- **HTML overlay (CSS2D).** Crisp and any script, but thousands of DOM nodes need culling, nothing occludes them, and they live outside the canvas.
- **troika-three-text.** The usual Three.js text, but it needs font files rather than the browser's fonts, fallback fonts for CJK and Arabic, and a new dependency.
- **Labels as plain bitmaps.** Same layout path, but blurry when zoomed in close.

## Consequences

- Zone Category icons (`Theme.categoryIcons`, adapted from Lucide) sit above the name at twice its height, at most `zoneIconSize`; the pair shrinks together, and when it cannot fit the name is dropped and the icon kept, since an icon reads smaller and needs no language. They are symbols, so any SVG, a host's own included, is drawn as a one-colour silhouette in the name's colour; brand logos keep their colours through a separate colour path, per Zone from the host. Icons come from the category, never from a Document field, so a WC is a Zone with the `wc` category. 2D draws every icon, Connection icons included, as a silhouette bitmap too, so any SVG looks the same in both views rather than depending on Pixi's partial SVG parser.
- Host logos come with runtime names through one `labelResolver(zone) => { text?, logo? }`, on the View, the 3D view and the renderers. The Editor takes it too but shows only the logos: a runtime name would cover the one being edited, while a logo lets the author see the plan as visitors will. A logo takes the icon's place above the name, keeps its proportions up to `zoneLogoSize` wide, and is drawn in its own colours: a colour bitmap (an RGBA atlas in 3D), since a distance field holds shape only. Logos are SVG markup only for now: no download, so no cross-origin rule or loading failure, and no JPEG background box; image URLs can be added later.
- Connection icons on top of their Stops' blocks already use this path: they are one colour, so they go into the SDF atlas beside the names, tinted per Connection kind in `Theme3D`.
- The atlas is built as a general "floor sticker" path (source image → texture → rectangle on the Zone). SDF suits single-colour text only, so SVG icons will need a second, colour atlas beside it, through the same path and the same resolver; they come from the host or the Theme at runtime, not from a Document field.
- 2D changes too: long names wrap and shrink inside their Zone, so its screenshot baselines change.
- Text looks slightly different on each device, as it already does in 2D, because each uses its own `system-ui`.
- Baking costs time: about 0.13 ms a label, 650 ms for the 5,000 booths of the stress Space. It runs a few milliseconds per frame, so a big plan's names fill in over about a second rather than freezing it, and baked names are kept between views. If that is ever too slow, it can move to a worker with `OffscreenCanvas`.
- Labels are hidden below the Theme's `minLabelPx` as in 2D, so at the default framing of a large Level the 3D view shows no names until you zoom in.
