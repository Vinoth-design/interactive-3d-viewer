import { describe, expect, it } from 'vitest';
import { plan, aislePose } from './aisle';
import { collectionsFor } from '../catalog';
import { models } from '../design';
describe('shared retail displays', () => {
  for (const [mode, count] of [
    ['cabinet', 6],
    ['combo', 4],
  ]) {
    const groups = collectionsFor(models, mode);
    it(mode + ' keeps all selectable sizes in a valid bay', () => {
      expect(groups.flatMap((g) => g.variants)).toHaveLength(13);
      groups.forEach((g, i) => {
        const a = plan(groups, i, mode);
        expect(a.count).toBe(count);
        expect(groups.slice(a.start, a.start + count)).toContain(g);
        expect(a.start + count).toBeLessThanOrEqual(groups.length);
        expect(i + a.facing * -1).toBeGreaterThanOrEqual(a.start);
        expect(i + a.facing * -1).toBeLessThan(a.start + count);
      });
    });
    it(mode + ' faces into the display run at both ends', () => {
      for (const [w, h] of [
        [390, 844],
        [768, 1024],
        [1280, 800],
        [1440, 900],
      ]) {
        const first = aislePose(w, h, { radius: 4.32 }, plan(groups, 0, mode));
        const last = aislePose(w, h, { radius: 4.32 }, plan(groups, 5, mode));
        expect(first.azimuth).toBeLessThan(0);
        expect(last.azimuth).toBe(-first.azimuth);
        expect(first.radius).toBeGreaterThanOrEqual(4.32);
      }
    });
  }
});
