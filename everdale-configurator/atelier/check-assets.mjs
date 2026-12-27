import fs from 'node:fs';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { models, packages } from '../src/showroom/design.js';
const folder = 'public/models/studio38/';
function get(name) {
  const file = fs.readFileSync(folder + name);
  assert(file.length > 1000, name);
  return file;
}
let bytes = 0;
for (const family of new Set(models.map((m) => m.collection.toLowerCase()))) {
  const compressed = get(family + '-decor.bin');
  bytes += compressed.length;
  const buf = gunzipSync(compressed);
  const n = buf.readUInt32LE(0);
  const table = JSON.parse(buf.subarray(4, 4 + n));
  let cursor = n + 4 + (n % 2);
  for (const [name, , , , , nv, nt] of table) {
    cursor += nv * 6;
    for (let i = 0; i < nt * 3; i++)
      assert(buf.readUInt16LE(cursor + 2 * i) < nv, name);
    cursor += nt * 6;
  }
  assert.equal(buf.length, cursor);
}
const views = new Set();
for (const { id } of models)
  for (const [, , mode] of packages) {
    const key = id + '-' + mode;
    for (const f of ['00', '60', 'mini']) {
      const file = get(key + '-' + f + '.webp');
      assert.equal(file.toString('ascii', 8, 12), 'WEBP');
      if (f !== 'mini') {
        assert(!views.has(file.toString('base64')), key + ' duplicate angle');
        views.add(file.toString('base64'));
      }
      bytes += file.length;
    }
    const clip = get(key + '.webm');
    assert.equal(clip.readUInt32BE(0), 0x1a45dfa3);
    bytes += clip.length;
  }
assert.equal(views.size, 78);
console.log(
  '39 room films, 78 different Cycles views, 39 thumbnails, six room sets.',
  bytes,
  'bytes',
);
const bays = gunzipSync(get('bays.bin'));
const size = bays.readUInt32LE(0);
const displays = JSON.parse(bays.subarray(4, 4 + size));
assert.deepEqual(Object.keys(displays).sort(), models.map((m) => m.id).sort());
let cursor = 4 + size + (size % 2);
for (const [id, parts] of Object.entries(displays)) {
  assert.equal(parts.length, 2, id);
  for (const [v, n] of parts) {
    assert(v > 0 && n > 0 && n % 3 === 0, id);
    cursor += 8 * v;
    for (let i = 0; i < n; i++)
      assert(bays.readUInt16LE(cursor + i * 2) < v, id);
    cursor += 2 * n;
  }
}
assert.equal(cursor, bays.length);
for (const kind of ['cabinet', 'combo']) {
  assert.equal(get(kind + '-aisle.webp').toString('ascii', 8, 12), 'WEBP');
  assert.equal(get(kind + '-aisle.webm').readUInt32BE(0), 0x1a45dfa3);
}
console.log('Store displays checked for 13 widths in both packages.');
