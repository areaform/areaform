import type { Style } from '@areaform/render-2d';

export const previewLine: Style = { stroke: '#2f6fdb', strokeWidth: 2 };
/** A side of a Zone picked or about to be: thick, so it reads against the Zone's own outline. */
export const pickedSide: Style = { ...previewLine, strokeWidth: 4 };
export const previewFill: Style = {
    fill: '#2f6fdb',
    opacity: 0.15,
    stroke: '#2f6fdb',
    strokeWidth: 1.5,
};
export const snapMarker: Style = { stroke: '#ff6a00', fill: '#ffffff', strokeWidth: 1.5 };
