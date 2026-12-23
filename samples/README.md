# Sample plans

Plans in the Areaform format ([JSON Schema](../packages/core/schema/v1/document.json)), each a whole Space. They are the demo Spaces on areaform.app, and the playground and the tests use them.

- `office.json`: an office building on three Levels, with meeting rooms, a kitchen, a garden, a car park and an Underlay; the playground opens with it.
- `expo.json`: an exhibition hall on three Levels, with booths, aisles, a stage, a café and loading docks.
- `cafe.json`: Juniper Café, one floor with its dining room, tables, bar, kitchen and a terrace.
- `mall.json`: Linden Square, a shopping centre on three Levels with its units; unit G06 shows `volt.json`, Volt's own plan, inside it.
- `storage.json`: Boxwell Storage, a self-storage building on two Levels with 76 units; unit G17 shows `storage-unit.json` inside it, whose Shelf A shows `storage-shelf.json` with its boxes.

Each file is its demo's only source: no code builds them, and nothing changes them but an edit. The same file is what the playground and the example apps show, and what the release puts on areaform.app as the demo Space, so one edit reaches all of them:

| Plan                     | Demo Space                     | Shown by                                                |
| ------------------------ | ------------------------------ | ------------------------------------------------------- |
| `office.json`            | `sp_demo-office`               | the site's examples; the playground opens with it       |
| `expo.json`              | `sp_demo-expo`                 | the site's examples, the playground's e2e tests         |
| `cafe.json`              | `sp_demo-cafe`                 | the café booking app, Juniper Café's example site       |
| `mall.json`, `volt.json` | `sp_demo-mall`, `sp_demo-volt` | the mall leasing app, the kiosk, Linden Square and Volt |
| `storage*.json`          | `sp_demo-storage…`             | the storage leasing app, Boxwell's example site         |

They were furnished once by the Editor's Furnish rules; nothing furnishes them again on its own, so a Zone emptied by hand stays empty. The Expo's booths and sponsors got their stands, and the furniture for them, from the Editor's Stand → On all booths with "With furniture" (2026-12-21), which replaced what they held; furnished again the same way on 2026-12-22, once Furnish made counters to a stand's front (ADR-0044). The shopping centre's shops were furnished again on 2026-12-23 with the shop rows and furniture (ADR-0040); its cafés, plants and empty units stayed as they were.

Every one is in the playground's **Demos** menu (`pnpm dev`), or `?sample=<file name>` opens it; load one in code with `fromJSON` from `@areaform/core`.

## Changing a demo plan by hand

To move a table, add Objects or change a Zone in a demo:

1. `pnpm dev`, switch to **Edit**, and open the demo from **Demos**.
2. Edit it, Furnish included. Keep the ids the apps and sites name (Levels, the units and tables, a Zone that opens an Inner Space): the Editor keeps every id you don't delete.
3. **File → Export plan (JSON)**. A demo downloads under its file's name, `mall.json` for the shopping centre.
4. Put the downloaded file into `samples/`, in place of the old one, and commit.

That is all. On commit, the hook lays the plan out as the other files are (the Export is one line), so `git diff` shows only what you changed; a file that does not load stops the commit. The tests run in the deploy's checks and on CI: each app's `plan.test.ts` checks what it relies on (the mall's units and their statuses, the café's tables, Boxwell's 76 units and the way to a box, Volt inside its unit), and `packages/samples` checks every plan for Diagnostics as the Editor lists them. Run `pnpm test` first to know before then. The next release's `demo:seed` publishes the changed plan on areaform.app; an unchanged one stays as it is.

`pnpm samples:format <file>` lays a plan out by hand, for a file you don't commit yet.
