import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { models } from '../design';
import { bounceFor, loadPlate } from './radiance';

for (const mode of ['complete', 'combo', 'cabinet']) {
  it(
    'ships RGB bounce and mipmapped ETC1S plates per ' + mode + ' model',
    () => {
      for (const { id } of models) {
        const coefficients = bounceFor(id, mode).sh.toArray();
        expect(coefficients).toHaveLength(27);
        expect(coefficients.every(Number.isFinite)).toBe(true);
        expect(Math.min(...coefficients.slice(0, 3))).toBeGreaterThan(0);
        for (const view of ['00', '60']) {
          const bytes = readFileSync(
            'public/models/studio38/gpu/' +
              id +
              '-' +
              mode +
              '-' +
              view +
              '.ktx2',
          );
          expect(bytes.subarray(0, 12).toString('hex')).toBe(
            'ab4b5458203230bb0d0a1a0a',
          );
          expect(bytes.readUInt32LE(44)).toBe(1);
          expect(bytes.readUInt32LE(40)).toBe(11);
          for (let level = 0; level < 11; level++) {
            const offset = 80 + level * 24;
            const size = bytes.readBigUInt64LE(offset + 8);
            expect(size).toBeGreaterThan(0n);
            expect(bytes.readBigUInt64LE(offset) + size).toBeLessThanOrEqual(
              BigInt(bytes.length),
            );
          }
        }
      }
    },
  );
}
it('does not retry a cancelled transcode as WebP', async () => {
  const abort = new AbortController();
  abort.abort();
  await expect(
    loadPlate('cancelled', abort.signal, async () => {
      throw Error();
    }),
  ).rejects.toBe(abort.signal.reason);
});
