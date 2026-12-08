import { describe, expect, it } from 'vitest';
import { pictureCamera } from './objectPictures.ts';

describe('the camera for an Object picture', () => {
    it('looks at the middle of the model from the front-left and above', () => {
        const { position, target } = pictureCamera([-0.8, 0, -0.4], [0.8, 0.75, 0.4], 4 / 3);
        expect(target).toEqual([0, 0.375, 0]);
        // In front (+Z), to the left (−X) and above.
        expect(position[2]).toBeGreaterThan(0);
        expect(position[0]).toBeLessThan(0);
        expect(position[1]).toBeGreaterThan(target[1]);
    });

    it('stands back in proportion to the size, so every model fills its picture alike', () => {
        const distance = (p: number[], t: number[]) =>
            Math.hypot(p[0]! - t[0]!, p[1]! - t[1]!, p[2]! - t[2]!);
        const small = pictureCamera([-0.2, 0, -0.2], [0.2, 0.4, 0.2], 4 / 3);
        const large = pictureCamera([-1, 0, -1], [1, 2, 1], 4 / 3);
        expect(
            distance(large.position, large.target) / distance(small.position, small.target),
        ).toBeCloseTo(5);
    });
});
