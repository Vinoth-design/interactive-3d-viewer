import { describe, expect, it } from 'vitest';
import {
  cabinetCandidates,
  collectionsFor,
  resolveSelection,
} from './catalog.js';

const models = [
  {
    id: 'cambridge-48',
    collection: 'Cambridge',
    width_in: 48,
    files: { mobile: 'lite', primary: 'full', fallback: 'raw' },
  },
  {
    id: 'hampton-24',
    collection: 'Hampton',
    width_in: 24,
    files: { primary: 'small', fallback: 'raw' },
  },
  { id: 'cambridge-30', collection: 'Cambridge', width_in: 30 },
];

describe('Phase 3.8 showroom selection', () => {
  it('orders the navigator and sizes without changing the source', () => {
    const groups = collectionsFor(models, 'cabinet');
    expect(groups.map((g) => g.collection)).toEqual(['Hampton', 'Cambridge']);
    expect(groups[1].variants.map((v) => v.width_in)).toEqual([30, 48]);
    expect(models[0].width_in).toBe(48);
  });
  it.each(['combo', 'complete'])('respects the %s collection list', (mode) => {
    expect(resolveSelection(models, mode, 'hampton-24')).toBe(models[1]);
    expect(resolveSelection(models, mode, 'cambridge-36')).toBeNull();
    expect(resolveSelection(models, mode, 'cambridge-48')).toBe(models[0]);
  });
  it('rejects unsupported packages and legacy models', () => {
    expect(() => collectionsFor(models, 'series')).toThrow(RangeError);
    expect(resolveSelection(models, 'cabinet', 'everdale-31')).toBeNull();
  });
  it('respects the exact stage boundary and full quality override', () => {
    expect(cabinetCandidates(models[0], 759)).toEqual(['lite', 'full', 'raw']);
    expect(cabinetCandidates(models[0], 760)).toEqual(['full', 'raw']);
    expect(cabinetCandidates(models[0], 390, true)).toEqual(['full', 'raw']);
    expect(cabinetCandidates(models[1], 390)).toEqual(['small', 'raw']);
  });
});
