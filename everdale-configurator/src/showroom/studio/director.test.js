import { it, expect } from 'vitest';
import { easeAt, duration, resolution } from './director';
for (const curve of ['softClose', 'focus', 'orbit', 'reveal', 'dolly']) {
  it(
    curve +
      ' reaches its exact endpoints without overshoot at different refresh rates',
    () => {
      for (const fps of [24, 30, 60, 90, 120, 144]) {
        let previous = easeAt(curve, -1);
        expect(previous).toBe(0);
        for (let frame = 1; frame <= fps; frame++) {
          const t = easeAt(curve, frame / fps);
          expect(t).toBeGreaterThanOrEqual(previous);
          expect(t).toBeLessThanOrEqual(1);
          previous = t;
        }
        expect(previous).toBe(1);
        expect(easeAt(curve, 1.5)).toBe(1);
      }
    },
  );
}
it('limits rapid reversals, zoom steps and long orbits', () => {
  expect(duration('front', 0.12)).toBeLessThan(duration('front', 0.55));
  expect(duration('return', 3)).toBeLessThan(900);
  expect(duration('in', 0.8)).toBeLessThan(280);
});
it('limits fill cost in motion and restores the still budget', () => {
  for (const software of [false, true]) {
    const config = {
      pixels: 3840 * 2160,
      software,
      constrained: true,
      narrow: false,
    };
    const moving = resolution({ ...config, active: true });
    expect(moving).toBeLessThan(resolution(config));
    expect(moving * moving * config.pixels).toBeLessThanOrEqual(470001);
  }
});
