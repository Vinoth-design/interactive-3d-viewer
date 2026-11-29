import React from 'react';
import { Check } from 'lucide-react';
import {
  BACKSPLASH_OPTIONS,
  BRAND_CONFIG,
  CABINET_FINISHES,
  COUNTERTOP_FINISHES,
  DEFAULT_CONFIG,
  FAUCET_OPTIONS,
  HARDWARE_FINISHES,
  MIRROR_FRAMES_METAL,
  MIRROR_FRAMES_WOOD,
  MIRROR_OPTIONS,
  PricingService,
} from '../catalog/index';
import { getSwatchBackgroundStyle } from './SwatchPreview';

function formatMoney(value) {
  return PricingService.formatCurrency(value, BRAND_CONFIG.currencySymbol);
}

export function getHotspotMeta(activeHotspot, isSeries) {
  const map = {
    finish: {
      title: 'Cabinet finish',
      badge: isSeries ? 'Included or upgrade' : 'Selected finish',
      showPricing: true,
    },
    hardware: {
      title: isSeries ? 'Preview hardware' : 'Hardware finish',
      badge: isSeries ? 'Preview only · Not included' : 'Included or upgrade',
      showPricing: !isSeries,
    },
    countertop: {
      title: isSeries ? 'Preview top and backsplash' : 'Top and backsplash',
      badge: isSeries ? 'Preview only · Not included' : 'Selected top',
      showPricing: !isSeries,
    },
    faucet: {
      title: isSeries ? 'Preview faucet' : 'Faucet and drain',
      badge: isSeries ? 'Preview only · Not included' : 'Selected faucet option',
      showPricing: !isSeries,
    },
    mirror: {
      title: 'Mirror preview',
      badge: 'Preview only · Not included',
      showPricing: false,
    },
  };
  return activeHotspot ? map[activeHotspot] || null : null;
}

/**
 * Shared option editor used in the desktop configuration column and mobile/AR sheets.
 * Enforces radiogroup/radio semantics and surfaces custom-order lead times before selection.
 */
export default function PartOptionsEditor({
  activeHotspot,
  config,
  isDouble = false,
  isSeries = false,
  onUpdateConfig,
}) {
  const meta = getHotspotMeta(activeHotspot, isSeries);
  if (!activeHotspot || !meta) return null;

  const isRoslin = config?.product === 'roslin-series';
  const leadTimeLabel = isSeries ? 'Custom option · 2–4 weeks' : 'Custom option · 3–5 weeks';

  const activeMirror = MIRROR_OPTIONS.find((m) => m.id === config.mirror) || MIRROR_OPTIONS[0];
  const frameList =
    activeMirror.frameType === 'wood'
      ? MIRROR_FRAMES_WOOD
      : activeMirror.frameType === 'metal'
        ? MIRROR_FRAMES_METAL
        : [];
  const activeFrame = frameList.find((f) => f.id === config.frame) || frameList[0];
  const activeFinish = CABINET_FINISHES.find((f) => f.id === config.finish) || CABINET_FINISHES[0];

  const handleMirrorSelect = (mirrorObj) => {
    const patch = { mirror: mirrorObj.id };
    if (mirrorObj.frameType === 'wood') {
      const valid = MIRROR_FRAMES_WOOD.some((f) => f.id === config.frame);
      if (!valid) patch.frame = MIRROR_FRAMES_WOOD[0].id;
    } else if (mirrorObj.frameType === 'metal') {
      const valid = MIRROR_FRAMES_METAL.some((f) => f.id === config.frame);
      if (!valid) patch.frame = config.hardware;
    }
    onUpdateConfig?.(patch);
  };

  if (activeHotspot === 'finish') {
    const availableFinishes = CABINET_FINISHES.filter((fin) =>
      isRoslin
        ? fin.id === 'deep-blue' || fin.id === 'matte-white' || fin.id === 'pearl-gray'
        : fin.id !== 'deep-blue' && fin.id !== 'pearl-gray'
    );
    return (
      <div className="hotspot-swatch-grid" role="radiogroup" aria-label="Cabinet finish">
        {availableFinishes.map((fin) => {
          const selected = config.finish === fin.id;
          const isDark =
            fin.id === 'midnight-blue' ||
            fin.id === 'deep-blue' ||
            fin.id === 'charcoal' ||
            fin.id === 'walnut';
          const isCustomForProduct = !isRoslin && fin.id !== DEFAULT_CONFIG.finish;
          return (
            <button
              key={fin.id}
              type="button"
              role="radio"
              aria-checked={selected}
              className={`hotspot-swatch-btn ${selected ? 'active' : ''}`}
              onClick={() => onUpdateConfig?.({ finish: fin.id })}
            >
              <span
                className="hotspot-swatch-circle"
                style={getSwatchBackgroundStyle(fin, fin.finishType === 'wood' ? 'wood' : 'cabinet')}
              >
                {selected && <Check size={13} color={isDark ? '#fff' : '#171d1a'} strokeWidth={2.8} />}
              </span>
              <span className="hotspot-swatch-name">{fin.name}</span>
              <span className="hotspot-swatch-price">
                {fin.priceDelta === 0 ? 'Included' : `Add ${formatMoney(fin.priceDelta)}`}
              </span>
              {isCustomForProduct && (
                <span className="option-lead-tag">{leadTimeLabel}</span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  if (activeHotspot === 'hardware') {
    return (
      <div className="hotspot-card-grid" role="radiogroup" aria-label={meta.title}>
        {HARDWARE_FINISHES.map((hw) => {
          const selected = config.hardware === hw.id;
          const isCustomOption = !isSeries && hw.id !== DEFAULT_CONFIG.hardware;
          return (
            <button
              key={hw.id}
              type="button"
              role="radio"
              aria-checked={selected}
              className={`hotspot-option-card ${selected ? 'active' : ''}`}
              onClick={() => onUpdateConfig?.({ hardware: hw.id, faucetFinish: hw.id })}
            >
              <div className="hotspot-card-row">
                <span className="mini-dot" style={getSwatchBackgroundStyle(hw, 'hardware')} />
                <span className="hotspot-card-name">{hw.name}</span>
              </div>
              {meta.showPricing && (
                <span className="hotspot-card-price">
                  {hw.priceDelta === 0 ? 'Included' : `Add ${formatMoney(hw.priceDelta)}`}
                </span>
              )}
              {isCustomOption && (
                <span className="option-lead-tag">{leadTimeLabel}</span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  if (activeHotspot === 'countertop') {
    const visibleCountertops = COUNTERTOP_FINISHES.filter((ct) => !ct.seriesOnly || isSeries);
    const hasTop = config.countertop !== 'none';
    return (
      <>
        <div className="hotspot-card-grid cols-1" role="radiogroup" aria-label={meta.title}>
          {visibleCountertops.map((ct) => {
            const selected = config.countertop === ct.id;
            const isCustomOption = !isSeries && ct.id !== DEFAULT_CONFIG.countertop;
            return (
              <button
                key={ct.id}
                type="button"
                role="radio"
                aria-checked={selected}
                className={`hotspot-option-card ${selected ? 'active' : ''}`}
                onClick={() =>
                  onUpdateConfig?.(
                    ct.id === 'none'
                      ? { countertop: ct.id, backsplash: 'none' }
                      : { countertop: ct.id }
                  )
                }
              >
                <div className="hotspot-card-row">
                  <span className="stone-swatch-tile" style={getSwatchBackgroundStyle(ct, 'countertop')} />
                  <span className="hotspot-card-name">{ct.name}</span>
                </div>
                {meta.showPricing && (
                  <span className="hotspot-card-price">
                    {ct.priceDelta === 0 ? 'Included' : `Add ${formatMoney(ct.priceDelta)}`}
                  </span>
                )}
                {isCustomOption && (
                  <span className="option-lead-tag">{leadTimeLabel}</span>
                )}
              </button>
            );
          })}
        </div>

        {hasTop && (
          <div className="hotspot-sub-row">
            <span>{isSeries ? 'Preview backsplash' : 'Matching 4″ backsplash'}</span>
            <div className="hotspot-mini-pills" role="radiogroup" aria-label="Backsplash option">
              {BACKSPLASH_OPTIONS.map((bs) => {
                const selected = config.backsplash === bs.id;
                const label = isSeries
                  ? bs.id === 'included'
                    ? 'Show backsplash'
                    : 'Hide backsplash'
                  : bs.id === 'included'
                    ? 'Matching 4″ backsplash'
                    : 'Without backsplash';
                return (
                  <button
                    key={bs.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`hotspot-mini-pill ${selected ? 'active' : ''}`}
                    onClick={() => onUpdateConfig?.({ backsplash: bs.id })}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </>
    );
  }

  if (activeHotspot === 'faucet') {
    const showFaucetFinish = config.faucet === 'centerset-4' && (!isSeries || config.countertop !== 'none');
    return (
      <>
        <div className="hotspot-card-grid cols-1" role="radiogroup" aria-label={meta.title}>
          {FAUCET_OPTIONS.map((f) => {
            const selected = config.faucet === f.id;
            const effectiveDelta = f.priceDelta * (isDouble ? 2 : 1);
            const isCustomOption = !isSeries && f.id !== DEFAULT_CONFIG.faucet;
            return (
              <button
                key={f.id}
                type="button"
                role="radio"
                aria-checked={selected}
                className={`hotspot-option-card ${selected ? 'active' : ''}`}
                onClick={() => onUpdateConfig?.({ faucet: f.id })}
              >
                <div className="hotspot-card-row">
                  <span className="hotspot-card-name">{f.name}</span>
                </div>
                {meta.showPricing && (
                  <span className="hotspot-card-price">
                    {effectiveDelta === 0
                      ? 'Included'
                      : `Add ${formatMoney(effectiveDelta)}${isDouble ? ' (×2)' : ''}`}
                  </span>
                )}
                {isCustomOption && (
                  <span className="option-lead-tag">{leadTimeLabel}</span>
                )}
              </button>
            );
          })}
        </div>
        {showFaucetFinish && (
          <div className="hotspot-sub-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
            <span style={{ fontSize: 13, fontWeight: 700 }}>Faucet finish</span>
            <div className="hotspot-swatch-grid" role="radiogroup" aria-label="Faucet finish">
              {HARDWARE_FINISHES.map((hw) => {
                const selected = config.faucetFinish === hw.id;
                const isCustomOption = !isSeries && hw.id !== DEFAULT_CONFIG.faucetFinish;
                return (
                  <button
                    key={hw.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`hotspot-swatch-btn ${selected ? 'active' : ''}`}
                    onClick={() => onUpdateConfig?.({ faucetFinish: hw.id })}
                  >
                    <span
                      className="hotspot-swatch-circle"
                      style={getSwatchBackgroundStyle(hw, 'hardware')}
                    >
                      {selected && (
                        <Check size={13} color={hw.id === 'matte-black' ? '#fff' : '#171d1a'} strokeWidth={2.8} />
                      )}
                    </span>
                    <span className="hotspot-swatch-name">{hw.name}</span>
                    {isCustomOption && (
                      <span className="option-lead-tag">{leadTimeLabel}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </>
    );
  }

  if (activeHotspot === 'mirror') {
    return (
      <>
        <div className="hotspot-card-grid" role="radiogroup" aria-label="Mirror preview">
          {MIRROR_OPTIONS.map((m) => {
            const selected = config.mirror === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={selected}
                className={`hotspot-option-card ${selected ? 'active' : ''}`}
                onClick={() => handleMirrorSelect(m)}
              >
                <div className="hotspot-card-row">
                  <span className="hotspot-card-name">{m.name}</span>
                </div>
                <span className="hotspot-card-sub">{m.subtitle}</span>
              </button>
            );
          })}
        </div>
        {frameList.length > 0 && (
          <div className="hotspot-sub-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
            <span style={{ fontSize: 13, fontWeight: 700 }}>Mirror frame finish</span>
            <div className="hotspot-swatch-grid" role="radiogroup" aria-label="Mirror frame finish">
              {frameList.map((fr) => {
                const selected = (activeFrame?.id || '') === fr.id;
                const eff = fr.dynamicMatch ? activeFinish : fr;
                const cat =
                  activeMirror.frameType === 'wood'
                    ? eff.finishType === 'wood' || fr.woodKey
                      ? 'wood'
                      : 'cabinet'
                    : 'hardware';
                return (
                  <button
                    key={fr.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`hotspot-swatch-btn ${selected ? 'active' : ''}`}
                    onClick={() => onUpdateConfig?.({ frame: fr.id })}
                  >
                    <span className="hotspot-swatch-circle" style={getSwatchBackgroundStyle(eff, cat)}>
                      {selected && (
                        <Check
                          size={13}
                          color={
                            eff?.id === 'matte-black' ||
                            eff?.id === 'midnight-blue' ||
                            eff?.id === 'deep-blue' ||
                            eff?.id === 'charcoal' ||
                            eff?.id === 'walnut'
                              ? '#fff'
                              : '#171d1a'
                          }
                          strokeWidth={2.8}
                        />
                      )}
                    </span>
                    <span className="hotspot-swatch-name">{fr.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
