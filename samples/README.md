# Sample plans

Plans in the Areaform format ([JSON Schema](../packages/core/schema/v1/document.json)), each a whole Space. They are the demo Spaces on areaform.app, and the playground and the tests use them.

- `office.json`: an office building on three Levels, with meeting rooms, a kitchen, a garden, a car park and an Underlay; the playground opens with it.
- `expo.json`: an exhibition hall on three Levels, with booths, aisles, a stage, a café and loading docks.
- `cafe.json`: Juniper Café, one floor with its dining room, tables, bar, kitchen and a terrace.
- `mall.json`: Linden Square, a shopping centre on three Levels with its units; unit G06 shows `volt.json`, Volt's own plan, inside it.
- `storage.json`: Boxwell Storage, a self-storage building on two Levels with 76 units; unit G17 shows `storage-unit.json` inside it, whose Shelf A shows `storage-shelf.json` with its boxes.

The apps that draw them write them again with `pnpm --filter <app> plan`, keeping the ids they have here, so a run changes only what the plans do.

They are furnished by the Editor's Furnish rules (`furnishPlan` in `@areaform/objects`): the office, the Expo, the café's tables and bar, Volt and the shopping centre's shops. Units to let, a unit that opens a plan of its own, and the café's dining room and terrace are left as they are. `pnpm --filter @areaform/playground plan` writes the office and the Expo; run the apps' `plan` scripts again after changing the Furnish rules.

Open one in the playground (`pnpm dev`, then **Import**), or load it in code with `fromJSON` from `@areaform/core`.

## Changing a demo plan by hand

To move a table, add Objects or change a Zone in a demo:

1. `pnpm dev`, then in the playground **Import plan…** and pick the file from `samples/`.
2. Edit it in the Editor.
3. **Export plan (JSON)**, and copy the downloaded file over the one in `samples/`. The Editor keeps every id, so links to the plan's Zones keep working; the first diff is noisy only because the Export is laid out differently from the `plan` scripts' files.
4. `pnpm --filter @areaform/objects test` checks the demo files for Problems (its "the demo plans as written" tests). Commit, and the next release's `pnpm --filter @areaform/server demo:seed` puts it on areaform.app.

What lasts, for now:

| Plan                     | Its source                                                 | A hand edit                                                                                                                                          |
| ------------------------ | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `office.json`            | the file                                                   | lasts: its `plan` script only furnishes Zones that hold no Objects, so a room you emptied fills again                                                |
| `expo.json`              | `apps/playground/src/sampleExpo.ts`                        | is lost at the next `pnpm --filter @areaform/playground plan`; the playground's **Load demo: Expo** builds it from the code and never shows the file |
| `cafe.json`              | `apps/cafe-booking/src/cafePlan.ts`                        | is lost at the next `pnpm --filter @areaform/cafe-booking plan`                                                                                      |
| `mall.json`, `volt.json` | `apps/mall-leasing/src/mallPlan.ts`, `voltPlan.ts`         | is lost at the next `pnpm --filter @areaform/mall-leasing plan`                                                                                      |
| `storage*.json`          | `apps/storage-leasing/src/boxwellPlan.ts`, `unitInside.ts` | is lost at the next `pnpm --filter @areaform/storage-leasing plan`                                                                                   |

So until the next step below is built, edit only the office by hand, and change the others in their code.

Planned next (see the [implementation plan](../docs/product/implementation-plan.md), Objects): every demo's file becomes its source, as the office's is, and the code only makes a plan the first time; `pnpm samples:put <file>` finds which demo an Export is, lays it out as the `plan` scripts do, checks it for Problems and writes it here, so `git diff` shows only what changed; and a Zone can be marked to stay empty, so no script fills it.
