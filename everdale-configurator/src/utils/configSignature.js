/**
 * Canonical configuration fingerprint so "Saved" state tracks the exact
 * product, size, and purchased options rather than leaking across products.
 */

export function buildConfigSignature(config = {}) {
  const isSeries = config.purchaseMode === 'series';
  const parts = [
    config.product || 'everdale-vanity',
    config.purchaseMode || 'combo',
    config.width || '31',
    config.depth || '19',
    config.finish || 'evergreen-fog',
  ];

  if (!isSeries) {
    parts.push(
      config.hardware || 'antique-brass',
      config.countertop || 'white-engineered-stone',
      config.countertop === 'none' ? 'none' : config.backsplash || 'included',
      config.faucet || 'centerset-4',
      config.faucet === 'centerset-4' ? config.faucetFinish || config.hardware || 'antique-brass' : 'none'
    );
  }

  return parts.join('|');
}
