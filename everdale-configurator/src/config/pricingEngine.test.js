import { describe, expect, it } from 'vitest';
import {
  BRAND_CONFIG,
  CABINET_FINISHES,
  CHANNELS,
  COUNTERTOP_FINISHES,
  DEFAULT_CONFIG,
  FAUCET_OPTIONS,
  HARDWARE_FINISHES,
  MIRROR_OPTIONS,
  WIDTH_OPTIONS,
  calculatePricing,
} from './productConfig.js';
import {
  ESTIMATED_TAX_RATE,
  FREE_SHIPPING_THRESHOLD,
  STANDARD_FREIGHT_SHIPPING,
  calculateQuote,
  normalizeConfig,
} from './pricingEngine.js';

describe('pricingEngine', () => {
  it('computes exact BOM, subtotal, rebate, shipping, tax, and dimensions for default 31" config', () => {
    const quote = calculateQuote(DEFAULT_CONFIG);
    const legacy = calculatePricing(DEFAULT_CONFIG);

    // 799 + 0 (evergreen-fog) + 0 (antique-brass) + 0 (stone) + 89 (faucet) + 0 (mirror preview) = 888
    expect(quote.subtotal).toBe(888);
    expect(quote.subtotal).toBeCloseTo(legacy.subtotal, 2);

    const lineSum = quote.lineItems.reduce((sum, item) => sum + item.total, 0);
    expect(lineSum).toBeCloseTo(quote.subtotal, 2);

    const expectedRebate = Math.round(quote.subtotal * BRAND_CONFIG.rebateRate * 100) / 100;
    const expectedAfterRebate = Math.round((quote.subtotal - expectedRebate) * 100) / 100;
    expect(quote.rebateAmount).toBe(expectedRebate);
    expect(quote.afterRebate).toBe(expectedAfterRebate);
    // 888 < 900 free shipping threshold -> $79 freight
    expect(quote.estimatedShipping).toBe(STANDARD_FREIGHT_SHIPPING);
    expect(quote.estimatedTax).toBe(Math.round(expectedAfterRebate * ESTIMATED_TAX_RATE * 100) / 100);
    expect(quote.grandTotal).toBe(
      Math.round((quote.afterRebate + quote.estimatedShipping + quote.estimatedTax) * 100) / 100
    );

    // In-stock channel pays 100% today
    expect(quote.depositToday).toBe(quote.grandTotal);
    expect(quote.balanceDue).toBe(0);

    expect(quote.dimensions).toMatchObject({
      widthIn: 31,
      baseWidthIn: 30,
      depthIn: 19,
      heightIn: 34,
      backsplashIn: 4,
      totalHeightIn: 38,
      basinCount: 1,
    });
    expect(quote.skuSummary).toContain('605-9531');
    expect(quote.leadTime).toBe(CHANNELS[0].leadTime);
  });

  it('prices all widths (24"-61") accurately and applies double-basin multipliers on 61"', () => {
    for (const w of WIDTH_OPTIONS) {
      const q = calculateQuote({ ...DEFAULT_CONFIG, width: w.id });
      const legacy = calculatePricing({ ...DEFAULT_CONFIG, width: w.id });
      expect(q.subtotal).toBeCloseTo(legacy.subtotal, 2);
      expect(q.dimensions.widthIn).toBe(w.topWidthIn);
      expect(q.dimensions.basinCount).toBe(w.basinCount);
    }

    // 61" double basin: 1399 + 30 (midnight-blue) + 32 (brushed-gold) + 45 (carrara-marble) + 2*89 (178) = 1684
    const q61 = calculateQuote({
      ...DEFAULT_CONFIG,
      width: '61',
      finish: 'midnight-blue', // +30
      hardware: 'brushed-gold', // +32
      countertop: 'carrara-marble', // +45
    });
    expect(q61.subtotal).toBe(1684);
    expect(q61.estimatedShipping).toBe(0); // >= FREE_SHIPPING_THRESHOLD
    expect(q61.dimensions.basinCount).toBe(2);

    const faucetLine = q61.lineItems.find((i) => i.id === 'faucet');
    expect(faucetLine.qty).toBe(2);
    expect(faucetLine.total).toBe(178);

    const mirrorLine = q61.lineItems.find((i) => i.id === 'mirror');
    expect(mirrorLine.total).toBe(0);
    expect(mirrorLine.included).toBe(true);
  });

  it('applies 50% deposit split for custom-order (quickship) channel', () => {
    const quickship = calculateQuote({ ...DEFAULT_CONFIG, tab: 'quickship', width: '49' });
    expect(quickship.channel.id).toBe('quickship');
    expect(quickship.leadTime).toBe(CHANNELS[1].leadTime);
    expect(quickship.depositToday).toBeCloseTo(quickship.grandTotal * 0.5, 1);
    expect(quickship.depositToday + quickship.balanceDue).toBeCloseTo(quickship.grandTotal, 2);
    expect(quickship.balanceDue).toBeGreaterThan(0);
    expect(quickship.afterRebate).toBeGreaterThanOrEqual(FREE_SHIPPING_THRESHOLD);
    expect(quickship.estimatedShipping).toBe(0);
  });

  it('handles stripped/minimal options (no faucet, no mirror, no backsplash) and invalid fallback values', () => {
    const minimal = calculateQuote({
      width: '24',
      finish: 'matte-white',
      hardware: 'antique-brass',
      countertop: 'white-engineered-stone',
      backsplash: 'none',
      faucet: 'none',
      mirror: 'none',
    });

    expect(minimal.subtotal).toBe(699);
    expect(minimal.dimensions.backsplashIn).toBe(0);
    expect(minimal.dimensions.totalHeightIn).toBe(34);
    expect(minimal.lineItems.some((i) => i.id === 'faucet')).toBe(false);
    expect(minimal.lineItems.some((i) => i.id === 'mirror')).toBe(false);
    expect(minimal.lineItems.some((i) => i.id === 'backsplash')).toBe(false);
    expect(minimal.rebateAmount).toBe(
      Math.round(699 * BRAND_CONFIG.rebateRate * 100) / 100
    );

    const normalized = normalizeConfig({
      width: '999',
      finish: 'neon-pink',
      hardware: 'chrome-invalid',
    });
    expect(WIDTH_OPTIONS.some((w) => w.id === normalized.width)).toBe(true);
    expect(CABINET_FINISHES.some((f) => f.id === normalized.finish)).toBe(true);
    expect(HARDWARE_FINISHES.some((h) => h.id === normalized.hardware)).toBe(true);
  });

  it('keeps catalog option coverage complete across countertops, faucets, and mirrors', () => {
    for (const ct of COUNTERTOP_FINISHES) {
      for (const fau of FAUCET_OPTIONS) {
        for (const mir of MIRROR_OPTIONS) {
          const q = calculateQuote({
            width: '37',
            countertop: ct.id,
            faucet: fau.id,
            mirror: mir.id,
          });
          const sum = q.lineItems.reduce((acc, row) => acc + row.total, 0);
          expect(sum).toBeCloseTo(q.subtotal, 2);
        }
      }
    }
  });

  it('prices Roslin Cabinet-Only SKUs (30/36/48) accurately with preview-only top/faucet/mirror at $0', () => {
    const r30 = calculateQuote({
      product: 'roslin-series',
      width: '30',
      finish: 'deep-blue',
      countertop: 'carrara-marble',
      faucet: 'centerset-4',
      mirror: 'round',
    });
    expect(r30.isSeries).toBe(true);
    expect(r30.isRoslin).toBe(true);
    expect(r30.subtotal).toBe(369);
    expect(r30.skuSummary).toBe('MNW063730P1-DB');
    expect(r30.dimensions.widthIn).toBe(30);
    expect(r30.dimensions.depthIn).toBe(21.73);

    const previewRows = r30.lineItems.filter((item) => item.previewOnly);
    expect(previewRows.length).toBeGreaterThanOrEqual(2);
    expect(previewRows.every((item) => item.total === 0)).toBe(true);

    const r48 = calculateQuote({
      product: 'roslin-series',
      width: '48',
      finish: 'pearl-gray',
    });
    expect(r48.subtotal).toBe(549);
    expect(r48.skuSummary).toBe('MNW063748P1-PG');
    expect(r48.dimensions.doorCount).toBe(2);
    expect(r48.dimensions.drawerCount).toBe(4);
  });
});

