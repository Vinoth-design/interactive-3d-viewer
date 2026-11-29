/**
 * Canonical measurement conversions (derived from millimeters as single physical truth).
 */

export const MM_PER_INCH = 25.4;

export function mmToInches(mm, decimals = 2) {
  if (!Number.isFinite(Number(mm))) return 0;
  const factor = 10 ** decimals;
  return Math.round((Number(mm) / MM_PER_INCH) * factor) / factor;
}

export function formatMm(mm, decimals = 1) {
  if (!Number.isFinite(Number(mm))) return '0 mm';
  const rounded = Math.round(Number(mm) * 10 ** decimals) / 10 ** decimals;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(decimals).replace(/\.0$/, '')} mm`;
}

export function formatInchesFromMm(mm, decimals = 2) {
  const val = mmToInches(mm, decimals);
  if (Math.abs(val - Math.round(val)) < 0.005) {
    return `${Math.round(val)}″`;
  }
  return `${Number(val.toFixed(decimals))}″`;
}

export function formatDimensionFromMm(mm, unit = 'in', decimals = 2) {
  if (unit === 'mm') return formatMm(mm, 1);
  return formatInchesFromMm(mm, decimals);
}
