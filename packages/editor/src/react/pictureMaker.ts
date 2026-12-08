// Loaded only when the first Object picture is asked for (objectPictures.ts), so Three.js comes in
// its own chunk then, as it does for the 3D view, and never with the Editor itself.
export { createObjectPictures } from '@areaform/render-3d';
