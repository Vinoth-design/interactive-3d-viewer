import { describe, it, expect } from 'vitest';
import { Vector3 } from 'three';
import { framing, capturePose, facingFront } from './camera.js';
describe('Continuous showroom camera', () => {
  for (const mode of ['cabinet', 'combo', 'complete']) {
    it.each([
      [1280, 800, 371],
      [1920, 1080, 430],
      [390, 844, 0],
      [768, 1024, 0],
    ])('frames ' + mode + ' at %ix%i', (w, h, rail) => {
      const plan = framing(w, h, 1.562, mode, rail);
      const span = mode === 'complete' ? 2.05 : mode === 'combo' ? 1.11 : 0.9;
      const ppu = h / ((plan.radius - 0.21) * 0.5736);
      expect(plan.cx * w - ppu * 0.781).toBeGreaterThan(0);
      expect(plan.cx * w + ppu * 0.781).toBeLessThan(w - rail);
      expect(plan.cy * h - (ppu * span) / 2).toBeGreaterThan(rail ? 70 : 90);
      expect(plan.cy * h + (ppu * span) / 2).toBeLessThan(
        rail ? h - 100 : h * 0.48 - 58,
      );
      expect(Math.abs(plan.azimuth)).toBeGreaterThan(0.1);
    });
  }
  it('aligns a manually zoomed camera without changing distance or orbit center', () => {
    const controls = {
      target: new Vector3(0, 0.56, 0),
      getDistance: () => 2.89,
      getPolarAngle: () => 1.27,
      getAzimuthalAngle: () => -0.81,
    };
    const start = capturePose(controls);
    const end = facingFront(start);
    controls.target.set(1, 1, 1);
    expect(end).toEqual({
      angle: 0,
      polar: Math.PI / 2,
      distance: 2.89,
      target: new Vector3(0, 0.56, 0),
    });
    expect(start.angle).toBe(-0.81);
    expect(start.polar).toBe(1.27);
    expect(start.target).toEqual(end.target);
  });
});
