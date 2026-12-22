import { describe, expect, it } from 'vitest';
import { frameStats } from './FpsMeter.tsx';

describe('frameStats', () => {
    it('counts the frames of the last second and the slowest gap among them', () => {
        // 60 a second, then one frame 50 ms late.
        const times = Array.from({ length: 61 }, (_, i) => i * (1000 / 60));
        times.push(times.at(-1)! + 50);
        const stats = frameStats(times);
        expect(stats.worst).toBe(50);
        expect(stats.fps).toBeGreaterThanOrEqual(57);
        expect(stats.fps).toBeLessThanOrEqual(60);
    });

    it('reads only the last second, and nothing from no frames', () => {
        const slow = [0, 500, 1000];
        const fast = Array.from({ length: 31 }, (_, i) => 5000 + i * (1000 / 30));
        expect(frameStats([...slow, ...fast])).toEqual({ fps: 30, worst: 33 });
        expect(frameStats([])).toEqual({ fps: 0, worst: 0 });
    });
});
