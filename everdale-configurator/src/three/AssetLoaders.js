import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

const DEFAULT_DRACO_PATH = 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/';
const DEFAULT_KTX2_PATH = 'https://unpkg.com/three@0.170.0/examples/jsm/libs/basis/';

/**
 * Shared asset loading hub providing a singleton GLTFLoader configured with
 * DRACOLoader, KTX2Loader, and MeshoptDecoder, plus in-memory asset caching.
 */
export class AssetLoaders {
  constructor(renderer = null, options = {}) {
    this.renderer = renderer;
    this.dracoPath = options.dracoPath || DEFAULT_DRACO_PATH;
    this.ktx2Path = options.ktx2Path || DEFAULT_KTX2_PATH;

    this._gltfCache = new Map();
    this._hdrCache = new Map();
    this._disposed = false;

    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath(this.dracoPath);
    this.dracoLoader.preload();

    this.ktx2Loader = new KTX2Loader();
    this.ktx2Loader.setTranscoderPath(this.ktx2Path);
    if (this.renderer) {
      this.ktx2Loader.detectSupport(this.renderer);
    }

    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);
    this.gltfLoader.setKTX2Loader(this.ktx2Loader);
    this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);

    this.rgbeLoader = new RGBELoader();
  }

  /**
   * Bind or update the WebGLRenderer so KTX2Loader can detect GPU compressed texture support.
   */
  setRenderer(renderer) {
    this.renderer = renderer;
    if (renderer && this.ktx2Loader) {
      this.ktx2Loader.detectSupport(renderer);
    }
  }

  /**
   * Clone a glTF scene graph including per-mesh materials so cached assets remain immutable.
   */
  _cloneGltfResult(gltf) {
    const clonedScene = gltf.scene.clone(true);
    clonedScene.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material = obj.material.map((m) => m.clone());
        } else {
          obj.material = obj.material.clone();
        }
      }
    });
    return {
      ...gltf,
      scene: clonedScene,
    };
  }

  /**
   * Check whether a remote/public asset exists before invoking GLTFLoader (avoids noisy parse errors on 404).
   */
  async assetExists(url) {
    try {
      const response = await fetch(url, { method: 'HEAD' });
      if (!response.ok) return false;
      const contentType = response.headers.get('content-type') || '';
      // Vite SPA fallback returns text/html for missing static files
      if (contentType.includes('text/html')) return false;
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Load a GLB/GLTF file using the shared loader and cache the parsed template.
   * Returns a Promise resolving to a fresh scene clone + shared animations.
   */
  loadGLTF(url, { onProgress, bypassCache = false } = {}) {
    if (!bypassCache && this._gltfCache.has(url)) {
      const cachedPromise = this._gltfCache.get(url);
      if (onProgress) onProgress(100);
      return cachedPromise.then((gltf) => this._cloneGltfResult(gltf));
    }

    const loadPromise = new Promise((resolve, reject) => {
      this.gltfLoader.load(
        url,
        (gltf) => {
          if (this._disposed) {
            reject(new Error('AssetLoaders disposed'));
            return;
          }
          resolve(gltf);
        },
        (progress) => {
          if (onProgress && progress.total > 0) {
            const pct = Math.min(100, Math.round((progress.loaded / progress.total) * 100));
            onProgress(pct);
          }
        },
        (err) => {
          this._gltfCache.delete(url);
          reject(err);
        }
      );
    });

    if (!bypassCache) {
      this._gltfCache.set(url, loadPromise);
    }

    return loadPromise.then((gltf) => this._cloneGltfResult(gltf));
  }

  /**
   * Preload a GLB/GLTF into the cache without adding it to the scene.
   */
  preloadGLTF(url) {
    if (!this._gltfCache.has(url)) {
      return this.loadGLTF(url).catch(() => null);
    }
    return this._gltfCache.get(url);
  }

  /**
   * Load a raw HDR DataTexture with in-memory caching (PMREM conversion stays per-renderer).
   */
  loadHDR(url) {
    if (this._hdrCache.has(url)) {
      return this._hdrCache.get(url);
    }

    const promise = new Promise((resolve, reject) => {
      this.rgbeLoader.load(
        url,
        (texture) => {
          if (this._disposed) {
            texture.dispose();
            reject(new Error('AssetLoaders disposed'));
            return;
          }
          resolve(texture);
        },
        undefined,
        (err) => {
          this._hdrCache.delete(url);
          reject(err);
        }
      );
    });

    this._hdrCache.set(url, promise);
    return promise;
  }

  clearCache(url = null) {
    if (url) {
      this._gltfCache.delete(url);
      this._hdrCache.delete(url);
    } else {
      this._gltfCache.clear();
      this._hdrCache.clear();
    }
  }

  dispose() {
    this._disposed = true;
    this.dracoLoader?.dispose();
    this.ktx2Loader?.dispose();
    this._hdrCache.forEach((promise) => {
      promise.then((tex) => tex?.dispose?.()).catch(() => {});
    });
    this._gltfCache.clear();
    this._hdrCache.clear();
  }
}

let sharedInstance = null;

export function getSharedAssetLoaders(renderer = null) {
  if (!sharedInstance || sharedInstance._disposed) {
    sharedInstance = new AssetLoaders(renderer);
  } else if (renderer) {
    sharedInstance.setRenderer(renderer);
  }
  return sharedInstance;
}
