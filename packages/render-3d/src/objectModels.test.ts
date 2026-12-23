import { BoxGeometry, type BufferGeometry } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createObjectModels } from './objectModels.ts';
import { defaultTheme3D } from './theme3d.ts';

const part = (
    slot: 'base' | 'dark' | 'accent' | 'goods',
): { geometry: BufferGeometry; slot: typeof slot; repeat?: boolean } => ({
    geometry: new BoxGeometry(0.5, 0.5, 0.5).toNonIndexed(),
    slot,
});
const accentOf = (geometry: BufferGeometry) => [
    ...new Set(geometry.getAttribute('objectAccent').array),
];

describe('Object models', () => {
    it("loads a Type's model once, painted by slot, its accent parts marked", async () => {
        const load = vi.fn(async () => [part('base'), part('accent')]);
        const loaded = vi.fn();
        const models = createObjectModels(defaultTheme3D, loaded, 'https://cdn.example/m/', load);
        expect(models.get('desk-1.6m')).toBeUndefined();
        expect(models.get('desk-1.6m')).toBeUndefined();
        await vi.waitFor(() => expect(loaded).toHaveBeenCalledWith('desk-1.6m'));
        expect(load).toHaveBeenCalledOnce();
        expect(load).toHaveBeenCalledWith('https://cdn.example/m/desk-1.6m.glb');
        expect(accentOf(models.get('desk-1.6m')!).sort()).toEqual([0, 1]);
    });

    it("marks a shelf's goods apart from its accent", async () => {
        const loaded = vi.fn();
        const models = createObjectModels(defaultTheme3D, loaded, undefined, async () => [
            part('accent'),
            part('goods'),
        ]);
        models.get('shelf-1.2m');
        await vi.waitFor(() => expect(loaded).toHaveBeenCalled());
        const marks = (name: string) => [...models.get('shelf-1.2m')!.getAttribute(name).array];
        const [accent, goods] = [marks('objectAccent'), marks('objectGoods')];
        expect(goods).toContain(1);
        // Every vertex is one or the other here, never both.
        expect(accent.every((a, i) => a + goods[i]! === 1)).toBe(true);
    });

    it('marks no accent on a plant', async () => {
        const loaded = vi.fn();
        const models = createObjectModels(defaultTheme3D, loaded, undefined, async () => [
            part('base'),
            part('accent'),
        ]);
        models.get('plant-pot');
        await vi.waitFor(() => expect(loaded).toHaveBeenCalled());
        expect(accentOf(models.get('plant-pot')!)).toEqual([0]);
    });

    it('draws a plain box for an unknown Type, at once, and for a model that fails to load', async () => {
        const loaded = vi.fn();
        const models = createObjectModels(defaultTheme3D, loaded, undefined, async () => {
            throw new Error('404');
        });
        expect(models.get('throne')).toBeDefined();
        models.get('desk-1.6m');
        await vi.waitFor(() => expect(loaded).toHaveBeenCalledWith('desk-1.6m'));
        models.get('desk-1.6m')!.computeBoundingBox();
        expect(models.get('desk-1.6m')!.boundingBox!.min.y).toBeCloseTo(0);
    });

    it('keeps a model’s repeated part apart from it (ADR-0044)', async () => {
        const loaded = vi.fn();
        const models = createObjectModels(defaultTheme3D, loaded, undefined, async () => [
            part('base'),
            part('dark'),
            { ...part('dark'), repeat: true },
        ]);
        expect(models.repeatOf('table-meeting-2.4m')).toBeUndefined();
        models.get('table-meeting-2.4m');
        await vi.waitFor(() => expect(loaded).toHaveBeenCalled());
        const count = (g: BufferGeometry | undefined) => g?.getAttribute('position').count;
        expect(count(models.get('table-meeting-2.4m'))).toBe(72);
        expect(count(models.repeatOf('table-meeting-2.4m'))).toBe(36);
    });

    it('has no repeated part when the model has none', async () => {
        const loaded = vi.fn();
        const models = createObjectModels(defaultTheme3D, loaded, undefined, async () => [
            part('base'),
        ]);
        models.get('desk-1.6m');
        await vi.waitFor(() => expect(loaded).toHaveBeenCalled());
        expect(models.repeatOf('desk-1.6m')).toBeUndefined();
    });

    it('drops a model that arrives after it was disposed', async () => {
        let arrive!: (parts: ReturnType<typeof part>[]) => void;
        const loaded = vi.fn();
        const models = createObjectModels(
            defaultTheme3D,
            loaded,
            undefined,
            () => new Promise((resolve) => (arrive = resolve)),
        );
        models.get('desk-1.6m');
        models.dispose();
        arrive([part('base')]);
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(loaded).not.toHaveBeenCalled();
    });
});
