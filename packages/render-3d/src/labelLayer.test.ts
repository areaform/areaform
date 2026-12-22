import { EqualStencilFunc, GreaterDepth, type Mesh, type ShaderMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { LABEL_LIFT, type FloorLabel } from './floorLabels.ts';
import { createLabelLayer, NAMES_BEHIND } from './labelLayer.ts';

const label: FloorLabel = {
    id: 'z',
    lines: ['B12'],
    position: [2, LABEL_LIFT, -3],
    size: 0.5,
    width: 1.5,
    height: 1,
    color: 'ink',
};

const passes = (behind?: number) => {
    const layer = createLabelLayer({
        maxTextureSize: 2048,
        minLabelPx: 6,
        color: () => [0, 0, 0],
        haloPx: 2,
        ...(behind !== undefined && { behind }),
    });
    return layer.build([label]).children as Mesh<never, ShaderMaterial>[];
};

describe('createLabelLayer', () => {
    it('draws names in open view, paler behind Walls, and again over furniture', () => {
        const [names, through, over] = passes();

        expect(passes()).toHaveLength(3);
        expect(names!.material.uniforms.dim!.value).toBe(1);
        expect(through!.material.uniforms.dim!.value).toBe(NAMES_BEHIND);
        expect(through!.material.depthFunc).toBe(GreaterDepth);
        expect(through!.material.stencilWrite).toBe(false);
        expect(over!.material.depthFunc).toBe(GreaterDepth);
        expect(over!.material.stencilFunc).toBe(EqualStencilFunc);
        // After the furniture (Objects at 3), before the window panes (3.5).
        expect(over!.renderOrder).toBeGreaterThan(3);
        expect(over!.renderOrder).toBeLessThan(3.5);
    });

    it('gives every pass the same depth bias, so no copy finds the Zone in front', () => {
        const offsets = passes().map((m) => [
            m.material.polygonOffset,
            m.material.polygonOffsetFactor,
            m.material.polygonOffsetUnits,
        ]);

        expect(new Set(offsets.map(String)).size).toBe(1);
        expect(offsets[0]![0]).toBe(true);
    });

    it('leaves out the pass behind Walls when names do not show through', () => {
        const meshes = passes(0);

        expect(meshes).toHaveLength(2);
        expect(meshes.map((m) => m.material.uniforms.dim!.value)).toEqual([1, 1]);
    });

    it('fades names close up, from letters 20 px tall to 10 % at 60 px', () => {
        expect(passes()[0]!.material.vertexShader).toContain(
            '1.0 - 0.90 * smoothstep(20.0, 60.0, near)',
        );
    });

    it('stands names on fasciae up, front only, in the names’ own pass, down with their side', () => {
        const meshes = passes();
        const shader = meshes[0]!.material.vertexShader;
        expect(shader).toContain('front > 0.0 && fasciae > 0.5');
        expect(shader).toContain('* (1.0 - cut)');
        expect(shader).toContain('corner.y = mix(corner.y, min(corner.y, 0.30), cut);');
        expect(meshes.map((m) => m.material.uniforms.fasciae!.value)).toEqual([1, 0, 0]);
    });
});
