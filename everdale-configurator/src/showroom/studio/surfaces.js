import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// One shared, mipmapped texture. Red holds relief and green modulates gloss.
// Stable seeds keep the same coating through finish switches and AR re-entry.
export function coatingPixels() {
  const size = 128;
  const pixels = new Uint8Array(size * size * 4);
  let seed = 853;
  for (let i = 0; i < pixels.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const height = seed >>> 24;
    pixels[i] = height;
    pixels[i + 1] = 213 + Math.round((height * 42) / 255);
    pixels[i + 2] = pixels[i + 3] = 255;
  }
  return { pixels, size };
}

export function coatingTexture() {
  // The USDZ exporter requires a browser image source, including for gloss.
  const { pixels, size } = coatingPixels();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.putImageData(
    new ImageData(new Uint8ClampedArray(pixels.buffer), size, size),
    0,
    0,
  );
  const texture = new T.CanvasTexture(canvas);
  texture.flipY = false;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(5, 5);
  texture.generateMipmaps = true;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function applySurface(material, wood, grain, anisotropy) {
  const map = material.map;
  if (map) map.anisotropy = anisotropy;
  material.bumpMap = wood && map ? map : grain;
  material.bumpScale = wood ? 0.00024 : 0.000025;
  material.roughnessMap = grain;
  material.roughness = wood ? 0.51 : 0.435;
  material.needsUpdate = true;
}

// In metres. Retain the outer dimensions and centres of the hardware.
export function detailBox(w, h, d, hardware) {
  const radius = Math.min(hardware ? 0.0012 : 0.00065, 0.2 * Math.min(w, h, d));
  return new RoundedBoxGeometry(w, h, d, 1, radius);
}
