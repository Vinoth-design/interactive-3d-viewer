import { expect, it } from 'vitest';
import { app } from './index.js';
import { schema } from '../src/showroom/studio/options.js';
import showroom from '../src/showroom/studio/data.json';

function send(input) {
  return app.request('/api/showroom/estimate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
}

it.each(['complete', 'combo', 'cabinet'])('returns server pricing for %s', async mode => {
  const set = ['complete', 'combo', 'cabinet'].indexOf(mode);
  const options = Object.keys(schema).map(k => k === 'set' ? set : 0);
  const code = ['V35', 'cottage-48', ...options].join('.');
  const base = showroom.demo.find(item => item.model === 'cottage-48').price;
  const response = await send({
    mode, code, market: 'US', order: 'special', revision: 1, quantity: 2, total: 1,
  });
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(await response.json()).toMatchObject({
    mode, code, simulation: true, total: 2 * (base + [28000, 16500, 0][set]),
  });
});

it('rejects malformed and oversized estimates', async () => {
  expect((await send({})).status).toBe(400);
  expect((await send({ code: 'x'.repeat(4100) })).status).toBe(413);
});
