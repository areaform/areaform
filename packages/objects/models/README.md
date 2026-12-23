# Object models

The catalogue's models ([ADR-0040](../../../docs/adr/0040-objects-from-a-built-in-catalogue.md)), one `<id>.glb` each, built by its `<id>.py` to the [model standard](../../../docs/notes/object-models.md). `_lib.py` holds what every script shares: the material slots, one mesh with its pivot at the centre of its base, the export and a preview still; the shapes `box`, `cyl`, `ball`, `gem` (an 8-triangle bead), `lathe` (turned about an upright: an egg, a pumpkin, a tree's tier) and `plate` (an upright flat piece or frame, with `heart` and `inset` for its outline); `goods`, a row of goods on a shelf; `repeat()`, after which the parts are a stretching model's repeated part (ADR-0044); and the preview colours of a Type the catalogue gives fixed colours.

Rebuild one with Blender in the background (no window is touched); `blender` is your Blender binary (on a Mac, inside `Blender.app/Contents/MacOS/`):

```sh
cd packages/objects/models
cat > /tmp/build.py <<'PY'
import sys; sys.path.insert(0, '.')
import _lib
ns = {}; exec(open('desk-1.6m.py').read(), ns)
_lib.export(ns['model'], 'desk-1.6m.glb'); print(_lib.report(ns['model']))
PY
blender -b --factory-startup --python /tmp/build.py
```

Then `pnpm --filter @areaform/objects footprints` and the package's tests. The models are CC BY 4.0. Who made them:

- Claude, scripted: the first set (2026-12-07, looked over by the owner in Blender), the seasonal set (2026-12-19), `display-column` and `brochure-rack` for stands, and `counter-bar-1.6m` with the counter, meeting table and desk remade to stretch (2026-12-21), the goods on the four shelves, and the shop set (`shelf-tall-*`, `shelf-end-0.9m`, `table-display-1.2m`, `table-nesting`, `pallet-boxes`; 2026-12-23).
