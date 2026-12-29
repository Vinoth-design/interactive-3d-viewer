import { describe, it, expect } from 'vitest';
import { MeshStandardMaterial, Texture } from 'three';
import { coatingPixels, applySurface, detailBox } from './surfaces';

describe('Cabinet material and hardware fidelity', () => {
  it('reuses stable independent relief and roughness channels', () => {
    const { pixels, size } = coatingPixels();
    expect(pixels.length).toBe(size * size * 4);
    expect(pixels.every((v, i) => v === duplicate[i])).toBe(true);
    const gloss = pixels.filter((_, i) => i % 4 === 1);
    expect(Math.min(...gloss)).toBe(213);
    expect(Math.max(...gloss)).toBe(255);
  });
  const duplicate = coatingPixels().pixels;
  it('retains microstructure through painted and wood switches', () => {
    const m = new MeshStandardMaterial({ color: 0x243d50 });
    const grain = new Texture(),
      oak = new Texture();
    m.map = oak;
    applySurface(m, true, grain, 4);
    expect(m.bumpMap).toBe(oak);
    expect(m.map.anisotropy).toBe(4);
    m.map = null;
    applySurface(m, false, grain, 2);
    expect(m.bumpMap).toBe(grain);
    expect(m.roughnessMap).toBe(grain);
    expect(m.color.getHex()).toBe(0x243d50);
  });
  it.each([
    [0.03, 0.03, 0.009],
    [0.005, 0.05, 0.38],
  ])('preserves %s m outer width and centering', (x, y, z) => {
    const g = detailBox(x, y, z, true);
    g.computeBoundingBox();
    for (const [i, d] of [x, y, z].entries()) {
      expect(g.boundingBox.max.getComponent(i)).toBeCloseTo(d / 2, 6);
      expect(g.boundingBox.min.getComponent(i)).toBeCloseTo(-d / 2, 6);
    }
    expect(g.attributes.position.count).toBeLessThan(400);
    g.dispose();
  });
});
