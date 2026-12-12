/**
 * Everdale Product Platform — URL Serialization & Configuration State Sync
 */

import {
  DEFAULT_CONFIG,
  PURCHASE_MODES,
  CHANNELS,
  ALL_VARIANTS,
  DEPTH_OPTIONS,
  CABINET_FINISHES,
  HARDWARE_FINISHES,
  COUNTERTOP_FINISHES,
  BACKSPLASH_OPTIONS,
  FAUCET_OPTIONS,
  MIRROR_OPTIONS,
  MIRROR_FRAMES_WOOD,
  MIRROR_FRAMES_METAL,
  SCENE_WALL_PRESETS,
  SCENE_FLOOR_PRESETS,
  SCENE_LIGHTING_PRESETS,
  PRODUCTS,
} from '../config/productConfig';
import { validateConfiguration } from '../catalog/compatibility';
import { getPdpTemplate, resolveProductIdFromPathname } from '../config/pdpTemplates';

const VALID_OPTIONS = {
  product: new Set(PRODUCTS.map((p) => p.id).concat(PRODUCTS.map((p) => p.slug))),
  purchaseMode: new Set(PURCHASE_MODES.map((m) => m.id)),
  sceneMode: new Set(['product', 'room']),
  tab: new Set([...CHANNELS.map((c) => c.id), 'semi-custom']),
  width: new Set(ALL_VARIANTS.map((w) => w.id)),
  depth: new Set(DEPTH_OPTIONS.map((d) => d.id)),
  finish: new Set(CABINET_FINISHES.map((f) => f.id)),
  hardware: new Set(HARDWARE_FINISHES.map((h) => h.id)),
  countertop: new Set(COUNTERTOP_FINISHES.map((c) => c.id)),
  backsplash: new Set(BACKSPLASH_OPTIONS.map((b) => b.id)),
  faucet: new Set(FAUCET_OPTIONS.map((f) => f.id)),
  faucetFinish: new Set(HARDWARE_FINISHES.map((h) => h.id)),
  mirror: new Set(MIRROR_OPTIONS.map((m) => m.id)),
  frame: new Set([
    ...MIRROR_FRAMES_WOOD.map((f) => f.id),
    ...MIRROR_FRAMES_METAL.map((f) => f.id),
  ]),
  wall: new Set(SCENE_WALL_PRESETS.map((w) => w.id)),
  floor: new Set(SCENE_FLOOR_PRESETS.map((f) => f.id)),
  lighting: new Set(SCENE_LIGHTING_PRESETS.map((l) => l.id)),
};

const SYNC_KEYS = [
  'product',
  'purchaseMode',
  'sceneMode',
  'tab',
  'width',
  'depth',
  'finish',
  'hardware',
  'countertop',
  'backsplash',
  'faucet',
  'faucetFinish',
  'mirror',
  'frame',
  'wall',
  'floor',
  'lighting',
];

export function readInitialViewFromUrl() {
  if (typeof window === 'undefined') return 'collection';
  const params = new URLSearchParams(window.location.search);
  const explicitView = params.get('view');
  if (explicitView === 'collection') return 'collection';
  const pathProductId = resolveProductIdFromPathname(window.location.pathname);
  if (
    pathProductId ||
    explicitView === 'pdp' ||
    params.get('product') ||
    params.get('sku') ||
    params.get('openAR') === '1' ||
    params.get('width')
  ) {
    return 'pdp';
  }
  return 'collection';
}

export function readConfigFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const pathProductId =
    typeof window !== 'undefined' ? resolveProductIdFromPathname(window.location.pathname) : null;
  const next = { ...DEFAULT_CONFIG, product: pathProductId || 'everdale-vanity' };

  const skuParam = params.get('sku');
  if (skuParam) {
    const matchedVariant = ALL_VARIANTS.find(
      (v) => v.sku.toLowerCase() === skuParam.trim().toLowerCase()
    );
    if (matchedVariant) {
      next.width = matchedVariant.id;
      if (matchedVariant.productId) {
        next.product = matchedVariant.productId;
      }
    }
  }

  for (const key of SYNC_KEYS) {
    const val = params.get(key);
    if (val !== null && val !== '') {
      if (VALID_OPTIONS[key] && !VALID_OPTIONS[key].has(val)) {
        // Ignore unverified or invalid options from URL; retain safe default
        continue;
      }
      next[key] = val;
    }
  }

  // Apply Roslin product-specific showroom defaults if product=roslin-series is launched directly without overrides
  const resolvedProduct = PRODUCTS.find((p) => p.id === next.product || p.slug === next.product);
  if (resolvedProduct?.id === 'roslin-series') {
    next.product = 'roslin-series';
    if (!params.get('width')) next.width = resolvedProduct.defaultVariantId || '30';
    if (!params.get('finish')) next.finish = resolvedProduct.defaultFinish || 'deep-blue';
    if (!params.get('hardware')) next.hardware = resolvedProduct.defaultHardware || 'matte-black';
    if (!params.get('faucetFinish')) next.faucetFinish = resolvedProduct.defaultHardware || 'matte-black';
    if (!params.get('wall')) next.wall = resolvedProduct.defaultWall || 'plaster-white';
    if (!params.get('floor')) next.floor = resolvedProduct.defaultFloor || 'carrara-tile';
    if (!params.get('mirror')) next.mirror = resolvedProduct.defaultMirror || 'round';
    if (!params.get('frame')) next.frame = resolvedProduct.defaultFrame || 'matte-black';
  }

  // Allow ?purchaseMode=series fallback only when explicit product wasn't specified
  if (!params.get('product') && !skuParam && params.get('purchaseMode') === 'series') {
    next.product = 'roslin-series';
  }

  if (params.get('dims') === '1') next.showDimensions = true;
  if (params.get('props') === '0') next.showProps = false;

  // Run through compatibility engine to ensure dependent options are valid
  const validation = validateConfiguration(next);
  return validation.config;
}

export function buildShareUrl(config, view = 'pdp') {
  const url = new URL(window.location.href);
  const params = new URLSearchParams();

  if (view === 'collection') {
    url.pathname = '/';
    url.search = '';
    return url.toString();
  }

  const tpl = getPdpTemplate(config?.product || 'everdale-vanity');
  url.pathname = tpl.routePath;

  for (const key of SYNC_KEYS) {
    if (config[key] !== undefined && config[key] !== null) {
      params.set(key, String(config[key]));
    }
  }
  if (config.showDimensions) params.set('dims', '1');
  if (!config.showProps) params.set('props', '0');

  url.search = params.toString();
  return url.toString();
}

export function syncConfigToUrl(config, view = 'pdp', { push = false } = {}) {
  try {
    const nextUrl = buildShareUrl(config, view);
    if (push) {
      window.history.pushState(null, '', nextUrl);
    } else {
      window.history.replaceState(null, '', nextUrl);
    }
  } catch {
    // Ignore history restrictions in sandboxed/file contexts
  }
}
