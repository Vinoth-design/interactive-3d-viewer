/**
 * Everdale Product Platform — Pricing Service & Cost Engine
 * Supports Combo (Cabinet + Top + Handles + Faucet) and Series (Cabinet Only) modes.
 * Mirror selection is strictly for 3D visual preview ($0).
 */

import {
  BRAND_CONFIG,
  CABINET_FINISHES,
  HARDWARE_FINISHES,
  COUNTERTOP_FINISHES,
  FAUCET_OPTIONS,
} from './options.js';
import { getVariantById, VANITY_VARIANTS } from './variants.js';
import { getProductById } from './products.js';

function roundCents(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export class PricingService {
  /**
   * Calculates the deterministic retail price, promotional rebates, and itemized breakdown.
   * @param {Object} config - active product configuration
   * @param {Object} options - calculation overrides (currency, custom discount)
   */
  static calculatePrice(config, options = {}) {
    const product = getProductById(config?.product);
    const isSeries = product?.sellingCategory === 'series' || config?.purchaseMode === 'series';
    const isRoslin = product?.id === 'roslin-series';
    const widthOpt =
      getVariantById(config?.width, config?.product) ||
      VANITY_VARIANTS.find((v) => v.id === config?.width) ||
      VANITY_VARIANTS[1];
    const finish = CABINET_FINISHES.find((f) => f.id === config.finish) || CABINET_FINISHES[0];
    const hardware = HARDWARE_FINISHES.find((h) => h.id === config.hardware) || HARDWARE_FINISHES[0];
    const countertop = COUNTERTOP_FINISHES.find((c) => c.id === config.countertop) || COUNTERTOP_FINISHES[0];
    const faucet = FAUCET_OPTIONS.find((f) => f.id === config.faucet) || FAUCET_OPTIONS[0];

    const effectiveBasePrice = isSeries
      ? widthOpt.cabinetOnlyBasePrice || 599.0
      : widthOpt.basePrice || 799.0;
    const basinMultiplier = widthOpt.basinCount === 2 ? 2 : 1;

    const hardwareCharge = isSeries ? 0 : hardware.priceDelta || 0;
    const countertopCharge = isSeries || countertop.id === 'none' ? 0 : countertop.priceDelta || 0;
    const faucetCharge = isSeries ? 0 : (faucet.priceDelta || 0) * basinMultiplier;

    const finishCharge =
      isRoslin && product?.standardFinishes?.includes(finish.id) ? 0 : finish.priceDelta || 0;

    const upgradePrice = roundCents(
      finishCharge + hardwareCharge + countertopCharge + faucetCharge
    );
    const subtotal = roundCents(effectiveBasePrice + upgradePrice);

    const rebateRate = options.rebateRate !== undefined ? options.rebateRate : BRAND_CONFIG.rebateRate;
    const rebateValue = roundCents(subtotal * rebateRate);
    const afterRebate = roundCents(subtotal - rebateValue);
    const seriesBrand = isRoslin ? 'St. Paul® Roslin' : 'Everdale';

    return {
      currency: options.currency || 'USD',
      currencySymbol: BRAND_CONFIG.currencySymbol,
      purchaseMode: isSeries ? 'series' : 'combo',
      basePrice: effectiveBasePrice,
      upgradePrice,
      subtotal,
      rebateRate,
      rebateValue,
      verifiedDiscount: rebateValue,
      afterRebate,
      total: afterRebate,
      isQuoteOnly: options.isQuoteOnly || false,
      breakdown: [
        {
          id: 'base-carcass',
          label: isSeries
            ? `${seriesBrand} ${widthOpt.baseWidthIn}″ Cabinet (${finish.name})`
            : `${seriesBrand} ${widthOpt.shortWidthLabel || widthOpt.label} Base (${finish.name})`,
          amount: roundCents(effectiveBasePrice + finishCharge),
        },
        !isSeries && hardwareCharge > 0
          ? { id: 'hardware-upgrade', label: `Hardware: ${hardware.name}`, amount: hardwareCharge }
          : null,
        !isSeries && countertopCharge > 0
          ? { id: 'countertop-upgrade', label: `Top: ${countertop.name}`, amount: countertopCharge }
          : null,
        !isSeries && faucetCharge > 0
          ? {
              id: 'faucet-package',
              label: widthOpt.basinCount === 2 ? `${faucet.name} (×2)` : faucet.name,
              amount: faucetCharge,
            }
          : null,
      ].filter(Boolean),
    };
  }

  static formatCurrency(amount, currencySymbol = '$') {
    return `${currencySymbol}${roundCents(amount).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
}
