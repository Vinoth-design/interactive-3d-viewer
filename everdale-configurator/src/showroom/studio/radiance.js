import * as T from 'three';
import probes from './probes.json';
import { url } from './geometry';

// The radiance maps already carry indirect light. Only the live PBR materials
// (e.g. a different finish or an opened drawer) consume this diffuse probe.
export function bounceFor(id, mode) {
  const values = probes[id]?.[mode];
  if (!values) return null;
  const sh = new T.SphericalHarmonics3().fromArray(values);
  return new T.LightProbe(sh, 0.29);
}

// Keep one transcoder pool per viewer. A missing codec or a device without
// block texture support falls back to the existing full-resolution WebPs.
export function roomCodec(renderer, lifetime) {
  const ext = renderer.extensions;
  if (
    window.roomFiles ||
    navigator.connection?.saveData ||
    ![
      'WEBGL_compressed_texture_s3tc',
      'WEBGL_compressed_texture_etc',
      'WEBGL_compressed_texture_astc',
      'EXT_texture_compression_bptc',
    ].some((x) => ext.has(x))
  )
    return null;
  let loader, pool;
  lifetime.addEventListener('abort', () => loader?.dispose(), { once: true });
  return async (name, signal) => {
    pool ??= import('three/addons/loaders/KTX2Loader.js').then(
      ({ KTX2Loader }) => {
        lifetime.throwIfAborted();
        loader = new KTX2Loader()
          .setTranscoderPath(url('gpu/'))
          .setWorkerLimit(2)
          .detectSupport(renderer);
        return loader;
      },
    );
    const [codec, response] = await Promise.all([
      pool,
      fetch(url('gpu/' + name + '.ktx2'), { signal }),
    ]);
    if (!response.ok) throw Error('KTX2 unavailable');
    const buffer = await response.arrayBuffer();
    signal.throwIfAborted();
    const texture = await new Promise((resolve, reject) =>
      codec.parse(buffer, resolve, reject),
    );
    if (signal.aborted || !texture.isCompressedTexture) {
      texture.dispose();
      throw Error('Unsupported compression');
    }
    // Plates are sampled as display RGB by the reprojection shader.
    texture.colorSpace = T.NoColorSpace;
    texture.anisotropy = 2;
    return texture;
  };
}

export async function loadPlate(name, signal, codec) {
  if (codec) {
    try {
      return await codec(name, signal);
    } catch {
      signal.throwIfAborted();
    }
  }
  const res = await fetch(url(name + '.webp'), { signal });
  if (!res.ok) throw Error('Missing room view');
  const img = await createImageBitmap(await res.blob(), {
    imageOrientation: 'flipY',
    colorSpaceConversion: 'none',
  });
  if (signal.aborted) {
    img.close();
    signal.throwIfAborted();
  }
  const map = new T.Texture(img);
  map.flipY = false;
  map.generateMipmaps = true;
  map.anisotropy = 2;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.needsUpdate = true;
  return map;
}
