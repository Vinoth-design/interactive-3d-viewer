import { describe, it, expect } from 'vitest';
import { Vector3 } from 'three';
import { cameraAt } from './atelier';
import { collectionsFor } from '../catalog';
import { models, plate } from '../design';
import { easeAt } from './director';
import paths from './paths.json';
describe('Room coverage and Blender camera paths', () => {
  for (const mode of ['cabinet', 'combo', 'complete']) {
    it('includes all 13 exact width identifiers in ' + mode, () => {
      const items = collectionsFor(models, mode).flatMap((g) => g.variants);
      expect(new Set(items.map((m) => m.id))).toEqual(
        new Set(models.map((m) => m.id)),
      );
      expect(new Set(items.map((m) => plate(m.id, mode))).size).toBe(13);
    });
    it('keeps lens, target and radius through the ' + mode + ' orbit', () => {
      const offset = new Vector3(0, -0.432, 0.246);
      expect(paths[mode]).toHaveLength(61);
      for (let i = 0; i <= 60; i++) {
        const pose = paths[mode][i];
        const original = paths[mode][0];
        const aim = new Vector3(0, original[3], -0.246).add(offset);
        const cam = cameraAt(mode, i, offset);
        expect(cam.fov).toBe(32);
        expect(cam.position.distanceTo(aim)).toBeCloseTo(original[2], 6);
        expect(aim.project(cam).x).toBeCloseTo(0, 6);
        expect(pose[0]).toBeCloseTo(
          original[0] * (1 - easeAt('orbit', i / 60)),
          6,
        );
      }
    });
  }
});
