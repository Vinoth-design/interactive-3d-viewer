import data from './curves37.json';
// All exports sample the same 40-frame opening segment. The remaining frames
// contain varying holds and a return, which would otherwise desync drawers.
export function alignClips(gltf, id) {
  const map = data.parts[id];
  if (!map) return;
  for (const clip of gltf.animations) {
    for (const t of clip.tracks) {
      const curve = data.keys[map[t.name]];
      if (!curve || curve.length !== 41 * t.getValueSize())
        throw Error('Incompatible motion track ' + t.name);
      t.times = Float32Array.from({ length: 41 }, (_, i) => i / 40);
      t.values = Float32Array.from(curve);
    }
    // The player maps the first half to open and reverses on close.
    clip.duration = 2;
  }
}
