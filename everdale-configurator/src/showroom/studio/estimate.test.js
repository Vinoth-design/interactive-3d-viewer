import { it, expect } from 'vitest';
import { estimate } from './estimate';
import { schema } from './options';
import db from './data.json';
function request(id, mode, values = {}) {
  const selection = {
    set: ['complete', 'combo', 'cabinet'].indexOf(mode),
    ...values,
  };
  return {
    code: [
      'V35',
      id,
      ...Object.keys(schema).map((k) => selection[k] || 0),
    ].join('.'),
    mode,
    quantity: 1,
    order: 'special',
    revision: 1,
    market: 'US',
  };
}
for (const row of db.rows)
  for (const mode of ['cabinet', 'combo', 'complete']) {
    const input = request(row.id, mode);
    it(row.id + ' ' + mode, () => {
      {
        const q = estimate({ ...input, total: 1 }, db);
        expect(q.total).toBe(
          db.demo.find((x) => x.model === row.id).price +
            { cabinet: 0, combo: 16500, complete: 28000 }[mode],
        );
        expect(q.parts.some((p) => p.sku.startsWith('PULL'))).toBe(
          !!row.drawers,
        );
      }
    });
  }
it('rejects invalid options and stock', () => {
  const valid = request('cottage-48', 'combo');
  for (const input of [
    { ...valid, quantity: 12, order: 'stock' },
    { ...valid, revision: 0 },
    { ...valid, quantity: -1 },
    { ...valid, code: valid.code + '.1' },
    request('cottage-30', 'combo', { pull: 1 }),
    request('cottage-48', 'combo', { mirror: 2 }),
    request('cottage-48', 'complete', { topType: 1, bowl: 1 }),
    { ...request('cottage-48', 'combo', { metal: 1 }), order: 'stock' },
  ])
    expect(() => estimate(input, db)).toThrow();
});
