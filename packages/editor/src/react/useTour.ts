// The Level's tour in the Editor (ADR-0025): the sidebar's **Play tour** and the plan's
// Play / Pause share it, so both always say the same.
import type { Level, Viewpoint } from '@areaform/core';
import type { Renderer3D } from '@areaform/render-3d';
import { onInteraction, ORBIT_TURNS_PER_MINUTE, type MotionState } from '@areaform/view';
import { useEffect, useState, type RefObject } from 'react';

export interface Tour {
    /**
     * What the camera does: `playing` the tour, `paused` in it by **Pause**, `flying` to one
     * Viewpoint for **Go to**; `null` when it is the person's.
     */
    state: 'playing' | 'paused' | 'flying' | null;
    /** For the plan's Play / Pause: `null` hides it, on a Level without Viewpoints. */
    motion: MotionState | null;
    /** Starts the tour, or goes on from where **Pause** held it. */
    play(): void;
    /** Holds the camera where it is. */
    pause(): void;
    /** **Pause** while the tour plays, else **Play**. */
    toggle(): void;
    /** Flies to one Viewpoint. */
    goTo(viewpoint: Viewpoint): void;
}

/**
 * The tour of the Level shown, played in place. A touch of the plan ends it, as on a client's
 * page, and so do another Level, another 3D view or a changed list: Play then starts it again.
 */
export function useTour(
    level: Level,
    renderer3d: Renderer3D | null,
    stage: RefObject<HTMLElement | null>,
): Tour {
    const [state, setState] = useState<Tour['state']>(null);
    const stop = () => {
        renderer3d?.stopTour();
        setState(null);
    };
    // The Editor's plan takes every gesture, so any touch gives the camera back to the person.
    useEffect(() => {
        const element = stage.current;
        if (!state || !element) return;
        return onInteraction(element, () => 'greedy', stop);
    }, [state, stage, renderer3d]);
    useEffect(() => stop, [renderer3d, level.id, level.viewpoints]);

    const play = () => {
        if (state === 'paused') renderer3d?.pauseTour(false);
        else renderer3d?.playTour(level.viewpoints ?? [], { orbitAfter: ORBIT_TURNS_PER_MINUTE });
        setState('playing');
    };
    const pause = () => {
        renderer3d?.pauseTour(true);
        setState('paused');
    };
    return {
        state,
        motion: level.viewpoints?.length ? (state === 'playing' ? 'moving' : 'still') : null,
        play,
        pause,
        toggle: () => (state === 'playing' ? pause() : play()),
        goTo(viewpoint) {
            renderer3d?.playTour([{ ...viewpoint, pause: 0 }]);
            setState('flying');
        },
    };
}
