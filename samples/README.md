# Sample plans

Plans in the Areaform format ([JSON Schema](../packages/core/schema/v1/document.json)), each a whole Space. They are the demo Spaces on areaform.app, and the playground and the tests use them.

- `office.json`: an office building on three Levels, with meeting rooms, a kitchen, a garden, a car park and an Underlay; the playground opens with it.
- `expo.json`: an exhibition hall on three Levels, with booths, aisles, a stage, a café and loading docks.
- `cafe.json`: Juniper Café, one floor with its dining room, tables, bar, kitchen and a terrace.
- `mall.json`: Linden Square, a shopping centre on three Levels with its units; unit G06 shows `volt.json`, Volt's own plan, inside it.
- `storage.json`: Boxwell Storage, a self-storage building on two Levels with 76 units; unit G17 shows `storage-unit.json` inside it, whose Shelf A shows `storage-shelf.json` with its boxes.

The apps that draw them write them again with `pnpm --filter <app> plan`, keeping the ids they have here, so a run changes only what the plans do.

Open one in the playground (`pnpm dev`, then **Import**), or load it in code with `fromJSON` from `@areaform/core`.
