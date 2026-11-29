/**
 * Customer-readable specification summary & JSON configuration exporter
 * separating purchased items cleanly from preview-only room styling.
 */

import {
  BRAND_CONFIG,
  CABINET_FINISHES,
  CHANNELS,
  COUNTERTOP_FINISHES,
  FAUCET_OPTIONS,
  HARDWARE_FINISHES,
  MIRROR_FRAMES_METAL,
  MIRROR_FRAMES_WOOD,
  MIRROR_OPTIONS,
  PricingService,
  SCENE_FLOOR_PRESETS,
  SCENE_LIGHTING_PRESETS,
  SCENE_WALL_PRESETS,
} from '../catalog/index.js';
import { formatDimensionFromMm } from './dimensions.js';

export function buildPurchasedBreakdownText({ product, variant, config, pricing, eligibility }) {
  if (!product || !variant) return '';
  const isSeries = (product.sellingCategory || config.purchaseMode) === 'series';
  const isRoslin = product.id === 'roslin-series';
  const fin = CABINET_FINISHES.find((f) => f.id === config.finish) || CABINET_FINISHES[0];
  const hw = HARDWARE_FINISHES.find((h) => h.id === config.hardware) || HARDWARE_FINISHES[0];
  const ct = COUNTERTOP_FINISHES.find((c) => c.id === config.countertop) || COUNTERTOP_FINISHES[0];
  const fau = FAUCET_OPTIONS.find((f) => f.id === config.faucet) || FAUCET_OPTIONS[0];
  const fauFin = HARDWARE_FINISHES.find((h) => h.id === config.faucetFinish) || hw;
  const mir = MIRROR_OPTIONS.find((m) => m.id === config.mirror) || MIRROR_OPTIONS[0];
  const channel = CHANNELS.find((c) => c.id === (eligibility?.channel || config.tab)) || CHANNELS[0];
  const wallPreset = SCENE_WALL_PRESETS.find((w) => w.id === config.wall);
  const floorPreset = SCENE_FLOOR_PRESETS.find((f) => f.id === config.floor);
  const lightPreset = SCENE_LIGHTING_PRESETS.find((l) => l.id === config.lighting);

  const hasBacksplash = !isSeries && config.countertop !== 'none' && config.backsplash === 'included';
  const totalHeightMm = hasBacksplash ? variant.heightMm + variant.backsplashMm : variant.heightMm;

  const lines = [
    `Product: ${variant.name} (SKU ${variant.sku})`,
    `Product type: ${isSeries ? 'Cabinet only' : 'Vanity with top'}`,
    isSeries
      ? `Cabinet dimensions: ${formatDimensionFromMm(variant.baseWidthMm, 'in')} W × ${formatDimensionFromMm(variant.bodyDepthMm, 'in')} D × ${formatDimensionFromMm(variant.carcassHeightMm, 'in')} H (${variant.baseWidthMm} × ${variant.bodyDepthMm} × ${variant.carcassHeightMm} mm)`
      : `Overall dimensions: ${formatDimensionFromMm(variant.topWidthMm, 'in')} W × ${formatDimensionFromMm(variant.depthMm, 'in')} D × ${formatDimensionFromMm(totalHeightMm, 'in')} H (Cabinet: ${formatDimensionFromMm(variant.baseWidthMm, 'in')} W × ${formatDimensionFromMm(variant.bodyDepthMm, 'in')} D)`,
    `Cabinet finish: ${fin.name} (${fin.code})`,
  ];

  if (isRoslin) {
    lines.push('Included items: Factory cabinet, pre-fitted matte black 128 mm bar pulls, concealed soft-close Euro hinges, maple drawers on side-mount glides.');
    lines.push(`Exclusions: Vanity top, faucet, backsplash, and mirror are not included (compatible top guidance: ${variant.topWidthIn}″ × 22″D).`);
  } else if (isSeries) {
    lines.push('Included items: Vanity cabinet box only.');
  } else {
    lines.push(`Hardware finish: ${hw.name}`);
    lines.push(
      `Top and backsplash: ${ct.name}${hasBacksplash ? ' with matching 4″ backsplash' : ' (without backsplash)'}`
    );
    lines.push(
      `Faucet and drain: ${
        config.faucet === 'centerset-4'
          ? `${fau.name}${variant.basinCount === 2 ? ' (Qty 2)' : ''} — ${fauFin.name}`
          : fau.name
      }`
    );
  }

  lines.push('');
  lines.push('Price breakdown (Illustrative estimate):');
  lines.push(`  Vanity base: ${PricingService.formatCurrency(pricing.basePrice, BRAND_CONFIG.currencySymbol)}`);
  lines.push(`  Selected options: ${PricingService.formatCurrency(pricing.upgradePrice || 0, BRAND_CONFIG.currencySymbol)}`);
  lines.push(`  Subtotal: ${PricingService.formatCurrency(pricing.subtotal, BRAND_CONFIG.currencySymbol)}`);
  if (pricing.verifiedDiscount > 0) {
    lines.push(`  Discount: -${PricingService.formatCurrency(pricing.verifiedDiscount, BRAND_CONFIG.currencySymbol)}`);
  }
  lines.push(`  Total: ${PricingService.formatCurrency(pricing.total, BRAND_CONFIG.currencySymbol)}`);
  lines.push(
    `Availability: ${
      eligibility?.isCustomized
        ? `Custom order — Estimated lead time: ${eligibility.leadTimeWeeks}`
        : `${channel.label}${channel.subtitle ? ` (${channel.subtitle})` : ''}`
    }`
  );
  lines.push('');
  lines.push('Room styling (preview only — not included in selection or price):');
  if (isSeries) {
    lines.push(`  Preview hardware: ${hw.name}`);
    lines.push(
      `  Preview top: ${ct.id === 'none' ? 'Hidden (Cabinet only view)' : `${ct.name}${config.backsplash === 'included' ? ' with preview backsplash' : ' without backsplash'}`}`
    );
    lines.push(`  Preview faucet: ${ct.id === 'none' ? 'Hidden' : fau.name}`);
  }
  lines.push(`  Mirror preview: ${mir.name}`);
  lines.push(`  Wall / Floor / Lighting: ${wallPreset?.name || config.wall} / ${floorPreset?.name || config.floor} / ${lightPreset?.name || config.lighting}`);

  return lines.join('\n');
}

export function buildCustomerSpecDocument({ product, variant, config, pricing, eligibility, shareUrl, contact = null }) {
  const breakdown = buildPurchasedBreakdownText({ product, variant, config, pricing, eligibility });
  const header = [
    `${BRAND_CONFIG.brandName} — Specification & Design Brief`,
    `Generated: ${new Date().toLocaleString()}`,
    `Notice: Estimates and browser configurations are for project planning and review. Confirm final pricing, lead times, and site measurements prior to installation.`,
    '='.repeat(72),
    '',
  ];

  if (contact?.name || contact?.email || contact?.notes) {
    header.push('Project contact details:');
    if (contact.name) header.push(`  Name: ${contact.name}`);
    if (contact.email) header.push(`  Email: ${contact.email}`);
    if (contact.notes) header.push(`  Notes: ${contact.notes}`);
    header.push('');
  }

  return [
    ...header,
    breakdown,
    '',
    `Design link: ${shareUrl}`,
  ].join('\n');
}

export function triggerTextDownload(filename, content, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
