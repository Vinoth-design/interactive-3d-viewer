// Run against an extracted Vanity 3.8 archive. No assets are copied or published.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import { join, relative, isAbsolute } from 'node:path';
import { collectionsFor, resolveSelection, cabinetCandidates } from '../src/showroom/catalog.js';

assert(process.argv[2], 'Usage: node scripts/check-showroom.mjs <extracted-library>');
const root = realpathSync(process.argv[2]);
function read(path) {
  const file = realpathSync(join(root, path));
  const rel = relative(root, file);
  assert(!rel.startsWith('..') && !isAbsolute(rel), 'Asset outside library');
  return readFileSync(file);
}
const { version, models, shared } = JSON.parse(read('manifest38.json'));
assert.equal(version, '3.8');
const sums = new Map(read('SHA256SUMS.txt').toString().trim().split(/\r?\n/).map(line =>
  [line.slice(66), line.slice(0, 64)]));
const files = new Set();
let bytes = 0;
function check(path, hash) {
  assert(/^Studio\/dist\/vanities\/[A-Za-z0-9_.-]+$/.test(path), path);
  const data = read(path);
  assert.equal(createHash('sha256').update(data).digest('hex'), hash, path);
  assert.equal(sums.get(path), hash, path);
  if (path.endsWith('.glb')) {
    assert.equal(data.toString('ascii', 0, 4), 'glTF', path);
    assert.equal(data.readUInt32LE(4), 2, path);
    assert.equal(data.readUInt32LE(8), data.length, path);
  }
  if (!files.has(path)) bytes += data.length;
  files.add(path);
}

const widths = { Hampton: [24,30], Craye: [48,60], Cambridge: [24,30,48],
  Hamlet: [30], Stafford: [24,48], Cottage: [30,48,60] };
assert.equal(models.length, 13);
for (const [name, sizes] of Object.entries(widths)) {
  const group = collectionsFor(models, 'cabinet').find(g => g.collection === name);
  assert.deepEqual(group.variants.map(v => v.width_in), sizes);
}
for (const m of models) {
  assert.equal(m.id, m.collection.toLowerCase() + '-' + m.width_in);
  assert.equal(Boolean(m.files.mobile), m.drawers === 6);
  for (const key of ['primary','fallback','room','top','preview','front', ...(m.files.mobile ? ['mobile'] : [])]) {
    check(m.files[key], m.sha256[key]);
  }
  assert.equal(cabinetCandidates(m, 390)[0], m.files.mobile || m.files.primary);
  assert.equal(cabinetCandidates(m, 760)[0], m.files.primary);
  assert.equal(cabinetCandidates(m, 390, true)[0], m.files.primary);
}
for (const path of shared) check(path, sums.get(path));
assert.equal(files.size, 86);
for (const mode of ['cabinet','combo','complete']) {
  const groups = collectionsFor(models, mode);
  assert.equal(groups.length, mode === 'cabinet' ? 6 : 4);
  assert.equal(groups.flatMap(g => g.variants).length, mode === 'cabinet' ? 13 : 9);
  assert.equal(resolveSelection(models, mode, 'cambridge-36'), null);
  assert.equal(resolveSelection(models, mode, 'everdale-31'), null);
  assert.equal(resolveSelection(models, mode, 'cambridge-30').width_in, 30);
}
assert.equal(resolveSelection(models, 'complete', 'stafford-48'), null);
assert.throws(() => collectionsFor(models, 'invalid'), RangeError);
console.log('3.8 verified', { models: models.length, webFiles: files.size, bytes });
