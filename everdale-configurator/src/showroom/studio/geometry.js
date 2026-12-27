import geometry from './geometry.json';

const base = '/models/studio38/';
export const url = (file) => window.roomFiles?.[file] || base + file;

// GLBs share immutable blocks. Read only the selected family's buffers and
// evict the cache with the viewer. The offline page already contains the blocks.
export function geometryReader(loader, signal) {
  const cache = new Map();
  function get(file) {
    if (!cache.has(file))
      cache.set(
        file,
        fetch(base + file, { signal })
          .then((r) => {
            if (!r.ok) throw Error('Missing ' + file);
            return r.arrayBuffer();
          })
          .catch((e) => {
            cache.delete(file);
            throw e;
          }),
      );
    return cache.get(file);
  }
  return async (file) => {
    if (file.includes('-fallback-')) return loader.loadAsync(url(file));
    const record = geometry.records[file];
    if (!record) throw Error('Unknown model ' + file);
    const data = new Uint8Array(record.size);
    const offline = window.blocks37;
    if (!offline)
      await Promise.all(
        [...new Set(record.blocks.map((i) => geometry.parts[i][0]))].map(get),
      );
    let cursor = 0;
    for (const i of record.blocks) {
      if (offline) {
        const chunk = atob(offline[i]);
        for (let j = 0; j < chunk.length; j++)
          data[cursor++] = chunk.charCodeAt(j);
      } else {
        const [name, start, size] = geometry.parts[i];
        data.set(new Uint8Array(await get(name), start, size), cursor);
        cursor += size;
      }
    }
    if (cursor !== record.size || signal.aborted)
      throw Error('Incomplete model');
    return loader.parseAsync(data.buffer, '');
  };
}
