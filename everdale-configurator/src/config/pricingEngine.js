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
  DEFAULT_CONFIG,
  FAUCET_OPTIONS,
  HARDWARE_FINISHES,
  MIRROR_FRAMES_METAL,
  MIRROR_FRAMES_WOOD,
  MIRROR_OPTIONS,
  PRODUCT_BASE,
  WIDTH_OPTIONS,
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

/**
 * Normalize a partial or raw configurator object against valid catalog options.
 */
export function normalizeConfig(rawConfig = {}) {
  const merged = { ...DEFAULT_CONFIG, ...(rawConfig || {}) };

  const channel = resolveOption(CHANNELS, merged.tab, 0);
  const widthOpt = resolveOption(WIDTH_OPTIONS, merged.width, 1);
  const finish = resolveOption(CABINET_FINISHES, merged.finish, 0);
  const hardware = resolveOption(HARDWARE_FINISHES, merged.hardware, 0);
  const countertop = resolveOption(COUNTERTOP_FINISHES, merged.countertop, 0);
  const backsplash = resolveOption(BACKSPLASH_OPTIONS, merged.backsplash, 0);
  const faucet = resolveOption(FAUCET_OPTIONS, merged.faucet, 0);
  const faucetFinish =
    HARDWARE_FINISHES.find((h) => h.id === merged.faucetFinish) || hardware;
  const mirror = resolveOption(MIRROR_OPTIONS, merged.mirror, 0);
  const mirrorFrame = resolveMirrorFrame(mirror, merged.frame, hardware);

  return {
    ...merged,
    tab: channel.id,
    width: widthOpt.id,
    depth: '19',
    finish: finish.id,
    hardware: hardware.id,
    countertop: countertop.id,
    backsplash: backsplash.id,
    faucet: faucet.id,
    faucetFinish: faucetFinish.id,
    mirror: mirror.id,
    frame: mirrorFrame ? mirrorFrame.id : merged.frame,
  };
}

/**
 * Compute full deterministic BOM, pricing, shipping, tax, deposit, and dimensions.
 * @param {object} rawConfig
 */
export function calculateQuote(rawConfig = {}) {
  const config = normalizeConfig(rawConfig);

  const channel = resolveOption(CHANNELS, config.tab, 0);
  const widthOpt = resolveOption(WIDTH_OPTIONS, config.width, 1);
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

  const lineItems = [];

  // 1. Base Vanity & Integrated Basin Top
  const baseUnitPrice = roundCurrency(widthOpt.basePrice || PRODUCT_BASE.basePrice);
  lineItems.push({
    id: 'vanity-base',
    category: 'Vanity Cabinet & Basin Top',
    sku: widthOpt.sku,
    name: `Everdale ${widthOpt.label} ${basinCount === 2 ? 'Double' : 'Single'} Vanity`,
    description: `${widthOpt.note} · Pre-drilled 4″ centerset`,
    qty: 1,
    unitPrice: baseUnitPrice,
    total: baseUnitPrice,
    included: false,
  });

  // 2. Cabinet Finish
  const finishDelta = roundCurrency(finish.priceDelta || 0);
  lineItems.push({
    id: 'cabinet-finish',
    category: 'Cabinet Finish',
    sku: `${widthOpt.sku}-${finishCodeClean}`,
    name: `Finish: ${finish.name}`,
    description: `${finish.code}${finishDelta === 0 ? ' (Included)' : ' (Specialty lacquer upgrade)'}`,
    qty: 1,
    unitPrice: finishDelta,
    total: finishDelta,
    included: finishDelta === 0,
  });

  // 3. Countertop Surface
  const countertopDelta = roundCurrency(countertop.priceDelta || 0);
  const countertopCode =
    countertop.id === 'white-engineered-stone'
      ? 'ES'
      : countertop.id === 'carrara-marble'
        ? 'CM'
        : 'QZ';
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
  });

  // 4. Backsplash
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
    });
  }

  // 5. Cabinet Hardware
  const hardwareDelta = roundCurrency(hardware.priceDelta || 0);
  const hwCode = hardware.id.replace(/[^a-z0-9]/gi, '').slice(0, 4).toUpperCase();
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
  });

  // 6. Faucet & Pop-Up Drain (if selected)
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
    });
  }

  // 7. Mirror (if selected)
  if (mirror.id !== 'none') {
    const mirrorBase = roundCurrency(mirror.priceDelta || 0);
    const mirrorUnit = roundCurrency(
      basinCount === 2 ? mirrorBase * DOUBLE_BASIN_MIRROR_MULTIPLIER : mirrorBase
    );
    const mirCode = mirror.id.replace(/[^a-z0-9]/gi, '').slice(0, 4).toUpperCase();
    const frameDesc = mirrorFrame ? ` · Frame: ${mirrorFrame.name}` : '';
    const dualDesc = basinCount === 2 ? ' · Paired 61″ dual-basin mirror set' : '';
    lineItems.push({
      id: 'mirror',
      category: 'Mirror',
      sku: `MIR-${mirCode}-${widthOpt.id}`,
      name: `${mirror.name} Mirror`,
      description: `${mirror.subtitle}${frameDesc}${dualDesc}`,
      qty: 1,
      unitPrice: mirrorUnit,
      total: mirrorUnit,
      included: mirrorUnit === 0,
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

  const backsplashIn =
    backsplash.id === 'included' ? PRODUCT_BASE.dimensions.backsplashIn : 0;
  const backsplashMm =
    backsplash.id === 'included' ? PRODUCT_BASE.dimensions.backsplashMm : 0;

  const dimensions = {
    widthIn: widthOpt.topWidthIn,
    baseWidthIn: widthOpt.baseWidthIn,
    depthIn: PRODUCT_BASE.dimensions.depthIn,
    heightIn: PRODUCT_BASE.dimensions.heightIn,
    backsplashIn,
    totalHeightIn: PRODUCT_BASE.dimensions.heightIn + backsplashIn,
    widthMm: widthOpt.topWidthMm,
    baseWidthMm: widthOpt.baseWidthMm,
    depthMm: PRODUCT_BASE.dimensions.depthMm,
    heightMm: PRODUCT_BASE.dimensions.heightMm,
    backsplashMm,
    basinCount,
    formattedImperial: `${widthOpt.topWidthIn}″W × ${PRODUCT_BASE.dimensions.depthIn}″D × ${PRODUCT_BASE.dimensions.heightIn}″H${backsplashIn > 0 ? ' (+4″ backsplash)' : ''}`,
    formattedMetric: `${Math.round(widthOpt.topWidthMm)} × ${Math.round(PRODUCT_BASE.dimensions.depthMm)} × ${Math.round(PRODUCT_BASE.dimensions.heightMm)} mm`,
  };

  const skuSummary = `${widthOpt.sku}-${finishCodeClean}-${hwCode}-${countertopCode}`;

  return {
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
      hardware: hardware.name,
      countertop: countertop.name,
      backsplash: backsplash.name,
      faucet: faucet.id === 'none' ? faucet.name : `${faucet.name} (${faucetFinish.name})`,
      mirror:
        mirror.id === 'none'
          ? mirror.name
          : `${mirror.name}${mirrorFrame ? ` (${mirrorFrame.name})` : ''}`,
    },
  };
}
