// One fixed address per model, so every bundler finds each file: a bundler copies a model
// beside its chunks only for a plain `new URL('<file>', import.meta.url)`. A pattern such as
// `new URL(`../models/${id}.glb`, …)` is lost when Vite's dev server pre-bundles this package
// (the furniture showed as grey boxes). A new model gets its line here; a test checks the list
// against `models/` and the catalogue.

/** Each Type's model in this package, as a function so nothing is resolved until it is needed. */
export const MODEL_URLS: Readonly<Record<string, () => URL>> = {
    'basket-eggs': () => new URL('../models/basket-eggs.glb', import.meta.url),
    'brochure-rack': () => new URL('../models/brochure-rack.glb', import.meta.url),
    'cabinet-0.8m': () => new URL('../models/cabinet-0.8m.glb', import.meta.url),
    'chair-cafe': () => new URL('../models/chair-cafe.glb', import.meta.url),
    'chair-office': () => new URL('../models/chair-office.glb', import.meta.url),
    'counter-1.6m': () => new URL('../models/counter-1.6m.glb', import.meta.url),
    'counter-bar-1.6m': () => new URL('../models/counter-bar-1.6m.glb', import.meta.url),
    'desk-1.6m': () => new URL('../models/desk-1.6m.glb', import.meta.url),
    'display-column': () => new URL('../models/display-column.glb', import.meta.url),
    'egg-easter': () => new URL('../models/egg-easter.glb', import.meta.url),
    gifts: () => new URL('../models/gifts.glb', import.meta.url),
    'heart-frame': () => new URL('../models/heart-frame.glb', import.meta.url),
    'heart-stand': () => new URL('../models/heart-stand.glb', import.meta.url),
    'pallet-boxes': () => new URL('../models/pallet-boxes.glb', import.meta.url),
    'plant-pot': () => new URL('../models/plant-pot.glb', import.meta.url),
    'plant-tall': () => new URL('../models/plant-tall.glb', import.meta.url),
    'planter-1.2m': () => new URL('../models/planter-1.2m.glb', import.meta.url),
    'pumpkin-lantern': () => new URL('../models/pumpkin-lantern.glb', import.meta.url),
    pumpkins: () => new URL('../models/pumpkins.glb', import.meta.url),
    'rack-clothes-1.2m': () => new URL('../models/rack-clothes-1.2m.glb', import.meta.url),
    'shelf-0.6m': () => new URL('../models/shelf-0.6m.glb', import.meta.url),
    'shelf-0.9m': () => new URL('../models/shelf-0.9m.glb', import.meta.url),
    'shelf-1.2m': () => new URL('../models/shelf-1.2m.glb', import.meta.url),
    'shelf-end-0.9m': () => new URL('../models/shelf-end-0.9m.glb', import.meta.url),
    'shelf-island-1.2m': () => new URL('../models/shelf-island-1.2m.glb', import.meta.url),
    'shelf-island-alt-1.2m': () => new URL('../models/shelf-island-alt-1.2m.glb', import.meta.url),
    'shelf-tall-0.6m': () => new URL('../models/shelf-tall-0.6m.glb', import.meta.url),
    'shelf-tall-0.9m': () => new URL('../models/shelf-tall-0.9m.glb', import.meta.url),
    'shelf-tall-1.2m': () => new URL('../models/shelf-tall-1.2m.glb', import.meta.url),
    'shelf-tall-alt-1.2m': () => new URL('../models/shelf-tall-alt-1.2m.glb', import.meta.url),
    'sofa-2m': () => new URL('../models/sofa-2m.glb', import.meta.url),
    stool: () => new URL('../models/stool.glb', import.meta.url),
    'stool-bar': () => new URL('../models/stool-bar.glb', import.meta.url),
    'table-cafe-0.7m': () => new URL('../models/table-cafe-0.7m.glb', import.meta.url),
    'table-display-1.2m': () => new URL('../models/table-display-1.2m.glb', import.meta.url),
    'table-meeting-2.4m': () => new URL('../models/table-meeting-2.4m.glb', import.meta.url),
    'table-nesting': () => new URL('../models/table-nesting.glb', import.meta.url),
    'tree-christmas': () => new URL('../models/tree-christmas.glb', import.meta.url),
};
