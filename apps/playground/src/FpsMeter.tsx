import { useEffect, useState } from 'react';

/** How many of the last frames the meter reads, milliseconds back from the newest. */
const WINDOW_MS = 1000;
/** How often the numbers on screen change, milliseconds: often enough to follow a turn. */
const SHOWN_EVERY = 500;

export interface FrameStats {
    /** Frames in the last second. */
    fps: number;
    /** The longest gap between two frames in it, milliseconds: a stutter shows here first. */
    worst: number;
}

/**
 * Frames per second and the slowest frame from the times frames began (`requestAnimationFrame`'s
 * timestamps, oldest first), over the last `WINDOW_MS` before the newest.
 */
export function frameStats(times: readonly number[]): FrameStats {
    const newest = times.at(-1);
    if (newest === undefined) return { fps: 0, worst: 0 };
    const recent = times.filter((t) => newest - t <= WINDOW_MS);
    let worst = 0;
    for (let i = 1; i < recent.length; i++) worst = Math.max(worst, recent[i]! - recent[i - 1]!);
    const span = newest - recent[0]!;
    const fps = span > 0 ? ((recent.length - 1) * 1000) / span : 0;
    return { fps: Math.round(fps), worst: Math.round(worst) };
}

/**
 * Frames per second and the slowest frame, over the plan, for measuring a plan on a phone
 * (`?fps=1`): before and after a change, such as stands on the Expo (ADR-0043, ADR-0044). It counts
 * the browser's frames, so it reads the 3D view while the camera moves; at rest the View draws
 * nothing and the browser still offers frames, so read it while turning or flying.
 */
export function FpsMeter() {
    const [stats, setStats] = useState<FrameStats>({ fps: 0, worst: 0 });
    useEffect(() => {
        const times: number[] = [];
        let frame = requestAnimationFrame(function tick(time) {
            times.push(time);
            while (times.length > 0 && time - times[0]! > WINDOW_MS) times.shift();
            frame = requestAnimationFrame(tick);
        });
        const shown = setInterval(() => setStats(frameStats(times)), SHOWN_EVERY);
        return () => {
            cancelAnimationFrame(frame);
            clearInterval(shown);
        };
    }, []);
    return (
        <div className="fps-meter" aria-hidden="true">
            {stats.fps} fps · worst {stats.worst} ms
        </div>
    );
}
