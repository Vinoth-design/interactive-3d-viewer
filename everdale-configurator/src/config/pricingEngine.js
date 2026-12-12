/**
 * Deterministic Bill of Materials (BOM) & Quoting Engine
 * Pure functions built directly on productConfig.js catalog definitions.
 */

import {
  BACKSPLASH_OPTIONS,
  BRAND_CONFIG,
  CABINET_FINISHES,
  CHANNELS,
  COUNTERTOP_FINISHES,
  CatalogService,
  DEFAULT_CONFIG,
  FAUCET_OPTIONS,
  HARDWARE_FINISHES,
  MIRROR_FRAMES_METAL,
  MIRROR_FRAMES_WOOD,
  MIRROR_OPTIONS,
  PRODUCT_BASE,
  ROSLIN_VARIANTS,
  WIDTH_OPTIONS,
  getVariantById,
} from './productConfig.js';

export const ESTIMATED_TAX_RATE = 0.0825;
export const FREE_SHIPPING_THRESHOLD = 900;
export const STANDARD_FREIGHT_SHIPPING = 79;
export const CUSTOM_DEPOSIT_RATE = 0.5;
export const DOUBLE_BASIN_MIRROR_MULTIPLIER = 1.7;

export function roundCurrency(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function resolveOption(list, id, fallbackIndex = 0) {
  return list.find((item) => item.id === id) || list[fallbackIndex];
}

function resolveMirrorFrame(mirror, frameId, hardware) {
  if (!mirror.frameType) return null;
  if (mirror.frameType === 'wood') {
    return resolveOption(MIRROR_FRAMES_WOOD, frameId, 0);
  }
  return (
    MIRROR_FRAMES_METAL.find((item) => item.id === frameId) ||
    MIRROR_FRAMES_METAL.find((item) => item.id === hardware.id) ||
    MIRROR_FRAMES_METAL[0]
  );
}

const ROSLIN_FINISH_SUFFIX = {
  'deep-blue': 'DB',
  'matte-white': 'WH',
  'pearl-gray': 'PG',
};

/**
 * Normalize a partial or raw configurator object against valid catalog options.
 */
export function normalizeConfig(rawConfig = {}) {
  const merged = { ...DEFAULT_CONFIG, ...(rawConfig || {}) };
  const product =
    CatalogService.getProduct(merged.product || 'everdale-vanity') ||
    CatalogService.getProduct('everdale-vanity');
  const isSeries = product?.sellingCategory === 'series' || merged.purchaseMode === 'series';
  const isRoslin = product?.id === 'roslin-series';

  const channel = resolveOption(CHANNELS, merged.tab, 0);
  const widthOpt =
    getVariantById(merged.width, product?.id) ||
    (isRoslin ? ROSLIN_VARIANTS[0] : resolveOption(WIDTH_OPTIONS, merged.width, 1));
  const defaultFinishId = product?.defaultFinish || DEFAULT_CONFIG.finish;
  const finish =
    CABINET_FINISHES.find((f) => f.id === merged.finish) ||
    CABINET_FINISHES.find((f) => f.id === defaultFinishId) ||
    CABINET_FINISHES[0];
  const defaultHwId = product?.defaultHardware || DEFAULT_CONFIG.hardware;
  const hardware =
    HARDWARE_FINISHES.find((h) => h.id === merged.hardware) ||
    HARDWARE_FINISHES.find((h) => h.id === defaultHwId) ||
    HARDWARE_FINISHES[0];
  const countertop =
    COUNTERTOP_FINISHES.find((c) => c.id === merged.countertop) || COUNTERTOP_FINISHES[0];
  const resolvedCountertop =
    !isSeries && countertop.id === 'none' ? COUNTERTOP_FINISHES[0] : countertop;
  const backsplash =
    resolvedCountertop.id === 'none'
      ? resolveOption(BACKSPLASH_OPTIONS, 'none', 1)
      : resolveOption(BACKSPLASH_OPTIONS, merged.backsplash, 0);
  const faucet = resolveOption(FAUCET_OPTIONS, merged.faucet, 0);
  const faucetFinish =
    HARDWARE_FINISHES.find((h) => h.id === merged.faucetFinish) || hardware;
  const mirror = resolveOption(MIRROR_OPTIONS, merged.mirror, 0);
  const mirrorFrame = resolveMirrorFrame(mirror, merged.frame, hardware);

  return {
    ...merged,
    product: product?.id || 'everdale-vanity',
    purchaseMode: isSeries ? 'series' : 'combo',
    tab: channel.id,
    width: widthOpt.id,
    depth: product?.defaultDepth || (isRoslin ? '22' : '19'),
    finish: finish.id,
    hardware: hardware.id,
    countertop: resolvedCountertop.id,
    backsplash: backsplash.id,
    faucet: faucet.id,
    faucetFinish: faucetFinish.id,
    mirror: mirror.id,
    frame: mirrorFrame ? mirrorFrame.id : merged.frame,
  };
}

/**
 * Compute full deterministic BOM, pricing, shipping, tax, deposit, and dimensions.
 * Supports both Everdale (Vanity with Top) and St. Paul® Roslin (Cabinet Only Series).
 * @param {object} rawConfig
 */
export function calculateQuote(rawConfig = {}) {
  const config = normalizeConfig(rawConfig);
  const product =
    CatalogService.getProduct(config.product || 'everdale-vanity') ||
    CatalogService.getProduct('everdale-vanity');
  const isSeries = product?.sellingCategory === 'series' || config.purchaseMode === 'series';
  const isRoslin = product?.id === 'roslin-series';

  const channel = resolveOption(CHANNELS, config.tab, 0);
  const widthOpt =
    getVariantById(config.width, product?.id) ||
    (isRoslin ? ROSLIN_VARIANTS[0] : resolveOption(WIDTH_OPTIONS, config.width, 1));
  const finish = resolveOption(CABINET_FINISHES, config.finish, 0);
  const hardware = resolveOption(HARDWARE_FINISHES, config.hardware, 0);
  const countertop = resolveOption(COUNTERTOP_FINISHES, config.countertop, 0);
  const backsplash = resolveOption(BACKSPLASH_OPTIONS, config.backsplash, 0);
  const faucet = resolveOption(FAUCET_OPTIONS, config.faucet, 0);
  const faucetFinish =
    HARDWARE_FINISHES.find((h) => h.id === config.faucetFinish) || hardware;
  const mirror = resolveOption(MIRROR_OPTIONS, config.mirror, 0);
  const mirrorFrame = resolveMirrorFrame(mirror, config.frame, hardware);

  const basinCount = widthOpt.basinCount || 1;
  const basinMultiplier = basinCount === 2 ? 2 : 1;
  const finishCodeClean = finish.code.replace(/\s+/g, '');
  const roslinSuffix = isRoslin ? ROSLIN_FINISH_SUFFIX[finish.id] : null;
  const variantSku =
    isRoslin && roslinSuffix ? `${widthOpt.sku}-${roslinSuffix}` : widthOpt.sku;

  const lineItems = [];

  // 1. Base Vanity / Cabinet
  const baseUnitPrice = roundCurrency(
    isSeries
      ? widthOpt.cabinetOnlyBasePrice ?? widthOpt.basePrice ?? 369.0
      : widthOpt.basePrice ?? PRODUCT_BASE.basePrice
  );
  lineItems.push({
    id: 'vanity-base',
    category: isSeries ? 'Vanity Cabinet Only' : 'Vanity Cabinet & Basin Top',
    sku: variantSku,
    name: widthOpt.name || `Everdale ${widthOpt.label} ${basinCount === 2 ? 'Double' : 'Single'} Vanity`,
    description: isSeries
      ? `${widthOpt.note} · Top & faucet sold separately`
      : `${widthOpt.note} · Pre-drilled 4″ centerset`,
    qty: 1,
    unitPrice: baseUnitPrice,
    total: baseUnitPrice,
    included: false,
    previewOnly: false,
  });

  // 2. Cabinet Finish
  const isStandardProductFinish =
    isRoslin && Array.isArray(product?.standardFinishes) && product.standardFinishes.includes(finish.id);
  const finishDelta = isStandardProductFinish ? 0 : roundCurrency(finish.priceDelta || 0);
  lineItems.push({
    id: 'cabinet-finish',
    category: 'Cabinet Finish',
    sku: isRoslin ? variantSku : `${widthOpt.sku}-${finishCodeClean}`,
    name: `Finish: ${finish.name}`,
    description: `${finish.code}${finishDelta === 0 ? ' (Included)' : ' (Specialty lacquer/veneer upgrade)'}`,
    qty: 1,
    unitPrice: finishDelta,
    total: finishDelta,
    included: finishDelta === 0,
    previewOnly: false,
  });

  const hwCode = hardware.id.replace(/[^a-z0-9]/gi, '').slice(0, 4).toUpperCase();
  const countertopCode =
    countertop.id === 'white-engineered-stone'
      ? 'ES'
      : countertop.id === 'carrara-marble'
        ? 'CM'
        : countertop.id === 'light-gray-quartz'
          ? 'QZ'
          : countertop.id === 'black-granite'
            ? 'BG'
            : 'NONE';

  if (isSeries) {
    // Roslin Cabinet-Only Hardware & Slides Included
    lineItems.push({
      id: 'hardware',
      category: 'Hardware & Slides',
      sku: `${variantSku}-HW`,
      name: isRoslin ? '128 mm Matte Black Bar Pulls & Euro Hinges' : 'Factory Cabinet Hardware Set',
      description: 'Included factory-fitted pulls, soft-close door hinges & ball-bearing drawer glides',
      qty: 1,
      unitPrice: 0,
      total: 0,
      included: true,
      previewOnly: false,
    });

    if (countertop.id !== 'none') {
      lineItems.push({
        id: 'countertop',
        category: '3D Preview Only',
        sku: `PREVIEW-TOP-${widthOpt.id}`,
        name: `Preview Top: ${countertop.name}`,
        description: `Visual preview only (Not included · Fits ${widthOpt.compatibleTopLabel || `${widthOpt.topWidthIn}″ × 22″`})`,
        qty: 1,
        unitPrice: 0,
        total: 0,
        included: true,
        previewOnly: true,
      });
    }

    if (faucet.id !== 'none' && countertop.id !== 'none') {
      lineItems.push({
        id: 'faucet',
        category: '3D Preview Only',
        sku: `PREVIEW-FAU`,
        name: `Preview Faucet: ${faucet.name}`,
        description: `Visual preview only (${faucetFinish.name} trim — Not included in cabinet price)`,
        qty: basinMultiplier,
        unitPrice: 0,
        total: 0,
        included: true,
        previewOnly: true,
      });
    }
  } else {
    // 3. Countertop Surface (Combo)
    const countertopDelta = roundCurrency(countertop.priceDelta || 0);
    lineItems.push({
      id: 'countertop',
      category: 'Countertop',
      sku: `TOP-${widthOpt.id}-${countertopCode}`,
      name: countertop.name,
      description: countertop.subtitle,
      qty: 1,
      unitPrice: countertopDelta,
      total: countertopDelta,
      included: countertopDelta === 0,
      previewOnly: false,
    });

    // 4. Backsplash (Combo)
    if (backsplash.id === 'included') {
      const backsplashDelta = roundCurrency(backsplash.priceDelta || 0);
      lineItems.push({
        id: 'backsplash',
        category: 'Backsplash',
        sku: `BS-${widthOpt.id}-${countertopCode}`,
        name: backsplash.name,
        description: `4″ matching ${countertop.name} rear splash`,
        qty: 1,
        unitPrice: backsplashDelta,
        total: backsplashDelta,
        included: backsplashDelta === 0,
        previewOnly: false,
      });
    }

    // 5. Cabinet Hardware (Combo)
    const hardwareDelta = roundCurrency(hardware.priceDelta || 0);
    lineItems.push({
      id: 'hardware',
      category: 'Hardware Pulls',
      sku: `HW-${hwCode}-${widthOpt.id}`,
      name: `${hardware.name} Hardware Set`,
      description: hardwareDelta === 0 ? 'Included brushed solid pulls' : 'Upgraded architectural pulls',
      qty: 1,
      unitPrice: hardwareDelta,
      total: hardwareDelta,
      included: hardwareDelta === 0,
      previewOnly: false,
    });

    // 6. Faucet & Pop-Up Drain (Combo)
    if (faucet.id !== 'none') {
      const faucetUnit = roundCurrency(faucet.priceDelta || 0);
      const faucetTotal = roundCurrency(faucetUnit * basinMultiplier);
      const fauFinishCode = faucetFinish.id.replace(/[^a-z0-9]/gi, '').slice(0, 4).toUpperCase();
      lineItems.push({
        id: 'faucet',
        category: 'Faucet & Drain',
        sku: `FAU-CS4-${fauFinishCode}`,
        name: `${faucet.name}`,
        description: `${faucetFinish.name} trim${basinCount === 2 ? ' (Dual basin pair)' : ''}`,
        qty: basinMultiplier,
        unitPrice: faucetUnit,
        total: faucetTotal,
        included: faucetTotal === 0,
        previewOnly: false,
      });
    }
  }

  // 7. Mirror (3D Preview Only — $0 in catalog)
  if (mirror.id !== 'none') {
    const mirCode = mirror.id.replace(/[^a-z0-9]/gi, '').slice(0, 4).toUpperCase();
    const frameDesc = mirrorFrame ? ` · Frame: ${mirrorFrame.name}` : '';
    const dualDesc = basinCount === 2 ? ' · Paired dual-basin mirror set' : '';
    lineItems.push({
      id: 'mirror',
      category: '3D Preview Only',
      sku: `MIR-${mirCode}-${widthOpt.id}`,
      name: /mirror/i.test(mirror.name) ? mirror.name : `${mirror.name} Mirror`,
      description: `Preview only (${mirror.subtitle}${frameDesc}${dualDesc} — Not included)`,
      qty: 1,
      unitPrice: 0,
      total: 0,
      included: true,
      previewOnly: true,
    });
  }

  const subtotal = roundCurrency(
    lineItems.reduce((sum, item) => sum + item.total, 0)
  );
  const rebateAmount = roundCurrency(subtotal * BRAND_CONFIG.rebateRate);
  const afterRebate = roundCurrency(subtotal - rebateAmount);

  const estimatedShipping =
    afterRebate >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_FREIGHT_SHIPPING;
  const estimatedTax = roundCurrency(afterRebate * ESTIMATED_TAX_RATE);
  const grandTotal = roundCurrency(afterRebate + estimatedShipping + estimatedTax);

  const isInStock = channel.id === 'in-stock';
  const depositToday = isInStock
    ? grandTotal
    : roundCurrency(grandTotal * CUSTOM_DEPOSIT_RATE);
  const balanceDue = roundCurrency(grandTotal - depositToday);

  const hasBacksplash = !isSeries && countertop.id !== 'none' && backsplash.id === 'included';
  const backsplashIn = hasBacksplash ? (widthOpt.backsplashIn ?? PRODUCT_BASE.dimensions.backsplashIn) : 0;
  const backsplashMm = hasBacksplash ? (widthOpt.backsplashMm ?? PRODUCT_BASE.dimensions.backsplashMm) : 0;

  const actualWidthIn = isSeries ? widthOpt.baseWidthIn : widthOpt.topWidthIn;
  const actualDepthIn = isSeries ? (widthOpt.bodyDepthIn ?? widthOpt.depthIn) : widthOpt.depthIn;
  const actualHeightIn = widthOpt.heightIn ?? PRODUCT_BASE.dimensions.heightIn;
  const actualWidthMm = isSeries ? widthOpt.baseWidthMm : widthOpt.topWidthMm;
  const actualDepthMm = isSeries ? (widthOpt.bodyDepthMm ?? widthOpt.depthMm) : widthOpt.depthMm;
  const actualHeightMm = isSeries ? (widthOpt.carcassHeightMm ?? widthOpt.heightMm) : widthOpt.heightMm;

  const dimensions = {
    widthIn: actualWidthIn,
    baseWidthIn: widthOpt.baseWidthIn,
    depthIn: actualDepthIn,
    heightIn: actualHeightIn,
    backsplashIn,
    totalHeightIn: roundCurrency(actualHeightIn + backsplashIn),
    widthMm: actualWidthMm,
    baseWidthMm: widthOpt.baseWidthMm,
    depthMm: actualDepthMm,
    heightMm: actualHeightMm,
    backsplashMm,
    basinCount,
    doorCount: widthOpt.doorCount || 0,
    drawerCount: widthOpt.drawerCount || 2,
    compatibleTopLabel: widthOpt.compatibleTopLabel || null,
    formattedImperial: isSeries
      ? `${widthOpt.baseWidthIn}″W × ${actualDepthIn}″D × ${actualHeightIn}″H (Cabinet Only)`
      : `${actualWidthIn}″W × ${actualDepthIn}″D × ${actualHeightIn}″H${backsplashIn > 0 ? ' (+4″ backsplash)' : ''}`,
    formattedMetric: `${Math.round(actualWidthMm)} × ${Math.round(actualDepthMm)} × ${Math.round(actualHeightMm)} mm`,
  };

  const skuSummary = isRoslin
    ? variantSku
    : `${widthOpt.sku}-${finishCodeClean}-${hwCode}-${countertopCode}`;

  return {
    productId: product?.id || 'everdale-vanity',
    productName: product?.name || 'Everdale Vanity with Top',
    brandName: product?.brand || BRAND_CONFIG.brandName,
    isSeries,
    isRoslin,
    lineItems,
    subtotal,
    rebateAmount,
    afterRebate,
    depositToday,
    balanceDue,
    estimatedShipping,
    estimatedTax,
    grandTotal,
    leadTime: channel.leadTime,
    skuSummary,
    dimensions,
    channel: {
      id: channel.id,
      label: channel.label,
      depositNote: channel.depositNote,
    },
    selections: {
      width: widthOpt.label,
      finish: `${finish.name} (${finish.code})`,
      hardware: isSeries ? 'Matte Black 128 mm Bar Pulls (Included)' : hardware.name,
      countertop: isSeries
        ? countertop.id === 'none'
          ? 'None (Cabinet Only)'
          : `${countertop.name} (Preview Only)`
        : countertop.name,
      backsplash: isSeries ? 'Not included (Cabinet Only)' : backsplash.name,
      faucet:
        faucet.id === 'none'
          ? faucet.name
          : isSeries
            ? `${faucet.name} (Preview Only)`
            : `${faucet.name} (${faucetFinish.name})`,
      mirror:
        mirror.id === 'none'
          ? mirror.name
          : `${mirror.name}${mirrorFrame ? ` (${mirrorFrame.name})` : ''} (Preview Only)`,
    },
  };
}
