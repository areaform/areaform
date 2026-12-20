# Areaform in plain JavaScript

A small room in 3D, from [`src/plan.json`](src/plan.json): a sofa, two plants, a café table with two chairs and a cabinet. The sofa, the plants and the table each have a button that flies the camera to it and shows its price and size. Clicking one of them on the plan does the same, and clicking the floor goes back to the whole room. **Tour** flies the camera through the plan's saved views on its own.

No framework: [`createView`](https://github.com/areaform/areaform/tree/main/packages/view) from `@areaform/view` draws the plan into a `div`, and about 120 lines of JavaScript make the panel.

## Run it

- **In the browser:** [Open in StackBlitz](https://stackblitz.com/github/areaform/areaform/tree/main/apps/examples/plain-js). Change `src/plan.json` or the code there and the page updates.
- **On your computer:** copy just this folder, then start it:

    ```sh
    npx degit areaform/areaform/apps/examples/plain-js my-plan
    cd my-plan
    npm install
    npm run dev
    ```

## The files

- [`index.html`](index.html) is the page: the plan on the left, the list and the card on the right.
- [`src/main.js`](src/main.js) loads the plan, starts the view and wires up the buttons and the plan's clicks.
- [`src/style.css`](src/style.css) is the page's look. The plan's own look is the `theme` passed to the view.
- [`vite.config.js`](vite.config.js) keeps Vite from pre-bundling `@areaform/objects` in `npm run dev`. The furniture's 3D models sit next to that package's code, and pre-bundling moves the code away from them, so the furniture would show as grey boxes.

## How it works

- **The items are the plan's Zones that have `data`.** Each one gets a button with its `price`. The card shows its `description`, then every other field in `data` as a row, so you can add `"colour": "Grey"` or any other field and it shows up.
- **A button and a click on the plan call the same `show(id)`.** That calls `lookAt(id, { angle: 'perspective' })` to fly the camera there, highlights the Zone and fills the card. The plan's clicks come through `view.on('zoneClick', …)` and `view.on('backgroundClick', …)`.
- **Furniture isn't clickable on its own.** A click in 3D passes through the sofa to the floor, and the Zone under it is what was clicked. That's why each Zone reaches a little past its furniture.
- **Overview is a Viewpoint** in `plan.json` with the id `overview`: a saved camera position. `flyTo('overview')` goes back to it.
- **Tour flies through every Viewpoint** in `plan.json`, in their order there: `setMotion('tour')`. It stops when the visitor touches the plan or picks an item, because `flyTo` and `lookAt` take the camera back. Add a Viewpoint in the Editor and the Tour has one more stop.

## Your own plan

Draw one in the [playground](https://areaform.app/playground/) or in your Areaform account's [Editor](https://app.areaform.app/), or have your [AI assistant](https://areaform.app/docs/mcp/) make it there. Then export it as JSON and save it over `src/plan.json`. Give it a Viewpoint with the id `overview`, and add `data` to the Zones you want as buttons. The [plan format](https://areaform.app/docs/format/) describes every field.

The packages are open source (MIT) and live at [github.com/areaform/areaform](https://github.com/areaform/areaform). The furniture models are CC BY 4.0.
