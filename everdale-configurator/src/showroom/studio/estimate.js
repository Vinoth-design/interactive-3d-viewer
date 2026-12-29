import { schema } from './options.js';
const keys = Object.keys(schema);
export function estimate(input, db) {
  const { code, mode, order, quantity, revision, market } = input;
  if (
    revision !== 1 ||
    market !== 'US' ||
    !['stock', 'special'].includes(order) ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > 99 ||
    typeof code !== 'string' ||
    code.length > 200
  )
    throw Error('Invalid market, quantity or revision');
  const [version, id, ...raw] = code.split('.');
  const row = db.rows.find((x) => x.id === id);
  const listing = db.demo.find((x) => x.model === id && x.active);
  const values = Object.fromEntries(keys.map((k, i) => [k, Number(raw[i])]));
  if (
    !row ||
    !listing ||
    version !== 'V35' ||
    raw.length !== keys.length ||
    raw.some((v, i) => !/^\d$/.test(v) || +v >= schema[keys[i]].length - 1) ||
    values.set !== ['complete', 'combo', 'cabinet'].indexOf(mode) ||
    values.set === -1 ||
    (values.finish === 6 && !row.finish.startsWith('Lacquer'))
  )
    throw Error('Invalid product or package');
  const active = (k) =>
    ['storage', 'pull'].includes(k)
      ? !!row.drawers
      : ['topType', 'stone', 'bowl', 'splash'].includes(k)
        ? mode !== 'cabinet' && (k !== 'bowl' || values.topType !== 1)
        : ['faucet', 'tap', 'mirror', 'frameFinish'].includes(k)
          ? mode === 'complete'
          : true;
  const parts = [];
  for (const k of keys) {
    const i = values[k];
    if (
      i &&
      (!active(k) || (order === 'stock' && !['set', 'finish'].includes(k)))
    )
      throw Error('Incompatible option');
    if (!active(k)) continue;
    const [option, delta] = schema[k][i + 1];
    const name = k === 'pull' && i === 0 ? 'Short bar' : option;
    parts.push({
      sku: k.toUpperCase() + '-' + i,
      description:
        schema[k][0] + ' · ' + (k === 'finish' && i === 6 ? row.finish : name),
      cents: delta * 100,
    });
  }
  if (
    order === 'stock' &&
    (!Number.isInteger(listing.stock) || listing.stock < quantity)
  )
    throw Error('Quantity exceeds preview stock');
  const unit = listing.price + parts.reduce((sum, x) => sum + x.cents, 0);
  return {
    code,
    mode,
    order,
    revision,
    quantity,
    market,
    currency: 'USD',
    sku: listing.sku,
    base: listing.price,
    parts,
    unit,
    total: quantity * unit,
    estimated: new Date().toISOString(),
    simulation: true,
  };
}
