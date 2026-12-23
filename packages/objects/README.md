# @areaform/objects

The built-in catalogue of Objects: low-poly furniture and pot plants that fill a plan in 3D, for looks only ([ADR-0040](../../docs/adr/0040-objects-from-a-built-in-catalogue.md)). Each Object Type has a model, `models/<id>.glb`, made to [one standard](../../docs/notes/object-models.md).

```ts
import { objectType, typesFor, modelUrl } from '@areaform/objects';

objectType('desk-1.6m');
// { id, name: { en: 'Desk', … }, footprint: [1.6, 0.8], height: 0.75, kinds: ['office'] }
typesFor('store'); // { suited, others }: the Types for a Space Kind first
modelUrl('desk-1.6m'); // the package's own models/desk-1.6m.glb
modelUrl('desk-1.6m', 'https://cdn.example/objects/'); // or a host's copy
modelUrl('desk-1.6m', '/models/'); // a path on the page's site works too
```

- **Bundlers ship the models by themselves.** Each model has its own fixed `new URL('../models/<id>.glb', import.meta.url)`, which Vite (in its dev server too), webpack and Rollup follow. A builder that doesn't, such as Angular's, needs the `models/` folder copied as assets and its address given as `objectModels` to the View or the 3D renderer.

- **The catalogue:** 38 Types in six groups, as the Editor shows them ([`src/catalogue.ts`](src/catalogue.ts)): tables (`desk-1.6m`, `table-meeting-2.4m`, `table-cafe-0.7m`), seating (`chair-office`, `chair-cafe`, `stool-bar`, `stool`, `sofa-2m`), storage (`cabinet-0.8m`, `shelf-0.6m`, `shelf-0.9m`, `shelf-1.2m`, `shelf-tall-0.6m`, `shelf-tall-0.9m`, `shelf-tall-1.2m`, `shelf-tall-alt-1.2m`), shop (`shelf-island-1.2m`, `shelf-island-alt-1.2m`, `shelf-end-0.9m`, `table-display-1.2m`, `table-nesting`, `pallet-boxes`, `counter-1.6m`, `counter-bar-1.6m`, `display-column`, `brochure-rack`, `rack-clothes-1.2m`), plants (`plant-pot`, `plant-tall`, `planter-1.2m`) and seasonal (`tree-christmas`, `gifts`, `egg-easter`, `basket-eggs`, `pumpkin-lantern`, `pumpkins`, `heart-frame`, `heart-stand`).
- **Footprints and heights are read from the models** (`pnpm --filter @areaform/objects footprints` writes `src/sizes.ts`), never typed in. A footprint is at rotation 0, its front facing south, down the 2D plan.
- **`checkModel(bytes, plant?)`** lists what in a `.glb` breaks the standard, in plain words: one mesh, on the floor and centred, a believable size, the triangle limit, only the standard's material slots (`base`, `dark`, `accent`, the three of `goods` and `cardboard`), no textures, cameras, lights or animations.
- **An unknown Type** (a newer catalogue, a model made for one client) is drawn as a plain box of `UNKNOWN_SIZE`.
- **Types that stretch** ([ADR-0044](../../docs/adr/0044-objects-of-adaptive-length.md)): `STRETCHING_TYPES`, each with `stretch` (its `min` and `max` length, the `ends` that keep their shape, a part that `repeat`s). An Object of one may have its own `length`. `footprintOf(object)` is the one place that length is read, kept within the range and ignored for a Type that does not stretch; `lengthProblem` says why a length will not do, `withinLength` keeps one within range.

## Licence

The code is MIT ([LICENSE](LICENSE)). **The models are CC BY 4.0** ([models/LICENSE](models/LICENSE)): use them anywhere, commercial included, crediting "Object models by Areaform (areaform.app), CC BY 4.0".
