import fs from 'node:fs';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { join } from 'node:path';
await MeshoptDecoder.ready;
const dir = process.argv[2];
const table = JSON.parse(fs.readFileSync('src/showroom/studio/geometry.json'));
function decode(name) {
  const data = Buffer.concat(
    table.records[name].blocks.map((i) => {
      const [file, start, n] = table.parts[i];
      return fs
        .readFileSync(join('public/models/studio38', file))
        .subarray(start, start + n);
    }),
  );
  const n = data.readUInt32LE(12);
  const g = JSON.parse(data.subarray(20, 20 + n));
  const bytes = data.subarray(28 + n);
  const out = [];
  let total = 0;
  for (const v of g.bufferViews) {
    const e = v.extensions?.EXT_meshopt_compression;
    let b;
    if (e) {
      b = new Uint8Array(e.count * e.byteStride);
      MeshoptDecoder.decodeGltfBuffer(
        b,
        e.count,
        e.byteStride,
        bytes.subarray(e.byteOffset || 0, (e.byteOffset || 0) + e.byteLength),
        e.mode,
        e.filter,
      );
      delete v.extensions;
    } else
      b = bytes.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
    v.buffer = 0;
    v.byteOffset = total;
    out.push(b, Buffer.alloc((4 - (b.length % 4)) % 4));
    total += Math.ceil(b.length / 4) * 4;
  }
  g.extensionsUsed = g.extensionsUsed.filter(
    (x) => x !== 'EXT_meshopt_compression',
  );
  delete g.extensionsRequired;
  g.buffers = [{ uri: name + '.bin', byteLength: total }];
  fs.writeFileSync(join(dir, name + '.bin'), Buffer.concat(out));
  fs.writeFileSync(join(dir, name + '.gltf'), JSON.stringify(g));
}
fs.mkdirSync(dir, { recursive: true });
for (const name of Object.keys(table.records))
  if (/_(room|top).glb$/.test(name)) decode(name);
