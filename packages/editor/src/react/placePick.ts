import { createContext, useContext } from 'react';
import type { PickedPlace } from '../tools/place.ts';

/** `pickPlace` of the Editor this is rendered in, or null before its canvas is ready. */
export const PlacePickContext = createContext<(() => Promise<PickedPlace | null>) | null>(null);

/**
 * For the host's own parts of the sidebar (`sections`, `spaceExtra`): a function that lets the
 * person press where something stands on the plan and drag towards where it faces, such as a
 * Kiosk Screen (ADR-0038). It resolves with the Level, the point and the facing, or null when the
 * person leaves with Esc or another tool. Null until the Editor's canvas is ready.
 */
export function usePlacePick() {
    return useContext(PlacePickContext);
}
