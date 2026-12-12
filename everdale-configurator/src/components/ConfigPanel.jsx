import React from 'react';
import { motion } from 'framer-motion';
import {
  Bookmark,
  CheckCircle2,
  FileText,
  Info,
  RotateCcw,
  Ruler,
  Share2,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import PartOptionsEditor, { getHotspotMeta } from './PartOptionsEditor';
import {
  BRAND_CONFIG,
  CABINET_FINISHES,
  CHANNELS,
  COUNTERTOP_FINISHES,
  CatalogService,
  FAUCET_OPTIONS,
  HARDWARE_FINISHES,
  MIRROR_OPTIONS,
  PricingService,
  VANITY_VARIANTS,
} from '../catalog/index';
import { formatDimensionFromMm } from '../utils/dimensions';

function formatMoney(value) {
  return PricingService.formatCurrency(value, BRAND_CONFIG.currencySymbol);
}

export default function ConfigPanel({
  product,
  activeVariant,
  config,
  pricing,
  eligibility,
  isSaved,
  hasUnsavedChanges,
  activeHotspot,
  onSelectHotspot,
  onUpdateConfig,
  onResetStandard,
  onPrimaryAction,
  onOpenQuote,
  onToggleSave,
  onOpenShare,
  onOpenSceneSettings,
}) {
  const productVariants = CatalogService.getVariants(product?.id) || VANITY_VARIANTS;
  const variant = activeVariant || productVariants[0] || VANITY_VARIANTS[1];
  const isSeries = (product?.sellingCategory || config.purchaseMode) === 'series';
  const isCustomized = Boolean(eligibility?.isCustomized);
  const activeChannel = CHANNELS.find((c) => c.id === config.tab) || CHANNELS[0];

  const activeFinish = CABINET_FINISHES.find((f) => f.id === config.finish) || CABINET_FINISHES[0];
  const activeHardware = HARDWARE_FINISHES.find((h) => h.id === config.hardware) || HARDWARE_FINISHES[0];
  const activeCountertop =
    COUNTERTOP_FINISHES.find((c) => c.id === config.countertop) || COUNTERTOP_FINISHES[0];
  const activeFaucet = FAUCET_OPTIONS.find((f) => f.id === config.faucet) || FAUCET_OPTIONS[0];
  const activeMirror = MIRROR_OPTIONS.find((m) => m.id === config.mirror) || MIRROR_OPTIONS[0];
  const activeFaucetFinish =
    HARDWARE_FINISHES.find((h) => h.id === config.faucetFinish) || activeHardware;

  const isInStockTab = config.tab === 'in-stock' && !isCustomized;
  const hasBacksplash = !isSeries && config.countertop !== 'none' && config.backsplash === 'included';
  const totalHeightMm = hasBacksplash ? variant.heightMm + variant.backsplashMm : variant.heightMm;

  const faucetLabel =
    config.faucet === 'centerset-4'
      ? `${activeFaucetFinish.name}${variant.basinCount === 2 ? ' (×2)' : ''}`
      : isInStockTab
        ? 'Pre-drilled Only'
        : 'No faucet';

  const productOptions = isSeries
    ? [{ id: 'finish', label: 'Cabinet finish', value: activeFinish.name }]
    : isInStockTab
      ? [
          { id: 'finish', label: 'Cabinet finish', value: activeFinish.name },
          { id: 'faucet', label: 'Faucet & Trim', value: activeFaucetFinish.name },
        ]
      : [
          { id: 'finish', label: 'Cabinet finish', value: activeFinish.name },
          { id: 'hardware', label: 'Hardware finish', value: activeHardware.name },
          { id: 'countertop', label: 'Top and backsplash', value: activeCountertop.name },
          { id: 'faucet', label: 'Faucet and drain', value: faucetLabel },
        ];

  const stylingOptions = isSeries
    ? [
        { id: 'hardware', label: 'Preview hardware', value: activeHardware.name },
        { id: 'countertop', label: 'Preview top', value: activeCountertop.name },
        ...(config.countertop !== 'none'
          ? [{ id: 'faucet', label: 'Preview faucet', value: faucetLabel }]
          : []),
        { id: 'mirror', label: 'Mirror preview', value: activeMirror.name },
      ]
    : [{ id: 'mirror', label: 'Mirror preview', value: activeMirror.name }];

  const handleLauncherClick = (hotspotId) => {
    onSelectHotspot?.(activeHotspot === hotspotId ? null : hotspotId);
  };

  const displayTitle = variant.name;

  const displayDesc = isInStockTab
    ? isSeries
      ? 'Slim shaker vanity cabinet with soft-close doors, maple drawers, and matte black bar hardware ready for your own top.'
      : 'Freestanding solid-wood leg vanity with engineered stone top, integrated basin, and soft-close drawer storage.'
    : product?.shortDescription;

  return (
    <aside className="config-column" aria-label="Vanity configuration">
      {/* 1. Product Introduction */}
      <div className="pdp-config-header">
        <div className="pdp-eyebrow-row">
          <span className={`combo-badge category-tag-pill ${isSeries ? 'is-series' : 'is-combo'}`}>
            {isSeries ? 'Cabinet only' : 'Combo'}
          </span>
        </div>
        <h1 className="product-h1">{displayTitle}</h1>
        <p className="pdp-short-desc">{displayDesc}</p>

        {isSeries && (
          <div className="inclusion-callout-banner" role="note">
            <Info size={15} />
            <span>
              Cabinet only. Top, faucet and mirror shown in the preview are not included.
            </span>
          </div>
        )}

        <div className="product-sku-line">
          <span>SKU {variant.sku}</span>
          <span>·</span>
          <span>
            {isInStockTab
              ? isSeries
                ? `${formatDimensionFromMm(variant.baseWidthMm, 'in')}W × ${formatDimensionFromMm(variant.bodyDepthMm, 'in')}D × ${formatDimensionFromMm(variant.carcassHeightMm, 'in')}H`
                : `${formatDimensionFromMm(variant.topWidthMm, 'in')}W × ${formatDimensionFromMm(variant.depthMm, 'in')}D × ${formatDimensionFromMm(variant.heightMm, 'in')}H${hasBacksplash ? ` (+${variant.backsplashIn}″ splash)` : ''}`
              : isSeries
                ? `${formatDimensionFromMm(variant.baseWidthMm, 'in')} W × ${formatDimensionFromMm(variant.bodyDepthMm, 'in')} D × ${formatDimensionFromMm(variant.carcassHeightMm, 'in')} H`
                : `${formatDimensionFromMm(variant.topWidthMm, 'in')} W × ${formatDimensionFromMm(variant.depthMm, 'in')} D × ${formatDimensionFromMm(totalHeightMm, 'in')} H`}
          </span>
          <span>·</span>
          <a href="#dimensions-specs" className="inline-spec-jump">
            {isInStockTab ? 'Full specs' : 'View dimensions and specifications'}
          </a>
        </div>
      </div>

      {/* 2. Availability, Estimate Breakdown & Action */}
      <div className="pricing-card">
        <div className="channel-inline-tabs" role="tablist" aria-label="Availability option">
          {CHANNELS.map((ch) => {
            const effectiveTab = isCustomized ? 'quickship' : config.tab;
            const isActive = effectiveTab === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`channel-inline-tab ${isActive ? 'active' : ''}`}
                onClick={() => {
                  if (ch.id === 'in-stock' && isCustomized) {
                    onResetStandard?.();
                  } else {
                    onUpdateConfig({ tab: ch.id });
                  }
                }}
              >
                {ch.id === 'in-stock' && <span className="channel-dot" />}
                <span>{ch.label}</span>
              </button>
            );
          })}
        </div>

        {isInStockTab ? (
          <>
            <div className="pricing-3col-grid" aria-label="Price summary">
              <div className="pricing-metric-col">
                <span className="price-col-label">
                  {isSeries ? 'CABINET RETAIL' : 'COMBO RETAIL'}
                </span>
                <span className="price-retail-val">{formatMoney(pricing.subtotal)}</span>
              </div>
              <div className="pricing-metric-col">
                <span className="price-col-label">11% SAVINGS*</span>
                <span className="price-savings-val">-{formatMoney(pricing.rebateValue)}</span>
              </div>
              <div className="pricing-metric-col">
                <span className="price-col-label">EST. AFTER SAVINGS*</span>
                <motion.span
                  key={`total-${pricing.total}`}
                  initial={{ opacity: 0.6, y: 2 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.16 }}
                  className="price-final price-final-compact"
                >
                  {formatMoney(pricing.total)}
                </motion.span>
              </div>
            </div>

            <div className="stock-banner">
              <CheckCircle2 size={15} />
              <span>
                {BRAND_CONFIG.storeStockCount} in stock — Ready for pickup or fast dispatch
              </span>
            </div>
            <p className="price-footnote">
              *Illustrative promotional rebate estimate. Final pricing confirmed upon cart review or specification quote.
            </p>
          </>
        ) : (
          <>
            <div className="pricing-summary-block">
              <div>
                <div className="price-col-label">Configuration estimate</div>
                <motion.span
                  key={`total-${pricing.total}`}
                  initial={{ opacity: 0.6, y: 2 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.16 }}
                  className="price-final"
                >
                  {formatMoney(pricing.total)}
                </motion.span>
              </div>

              <div className="price-breakdown-compact" aria-label="Price breakdown">
                <span>
                  {isSeries ? 'Cabinet' : 'Vanity'} {formatMoney(pricing.basePrice)}
                </span>
                <span aria-hidden="true">·</span>
                <span>Selected options {formatMoney(pricing.upgradePrice || 0)}</span>
                <span aria-hidden="true">·</span>
                <span>Subtotal {formatMoney(pricing.subtotal)}</span>
              </div>
            </div>

            <div className="quote-banner">
              <strong>
                Custom order · Estimated lead time {eligibility?.leadTimeWeeks || '3–5 weeks'}
              </strong>
              <span>
                {isCustomized
                  ? 'This option is available by custom order. Next step opens your quote specification brief.'
                  : activeChannel.depositNote}
              </span>
            </div>
            {isCustomized && (
              <button
                type="button"
                className="reset-standard-link"
                onClick={onResetStandard}
              >
                <RotateCcw size={13} />
                <span>Restore standard options</span>
              </button>
            )}
          </>
        )}

        <div className="cta-row">
          <button type="button" className="btn-primary-cta" onClick={onPrimaryAction}>
            {isInStockTab && eligibility?.purchaseEligible ? (
              <ShoppingBag size={16} />
            ) : (
              <FileText size={16} />
            )}
            <span>
              {isInStockTab && eligibility?.purchaseEligible
                ? 'ADD TO CART'
                : eligibility?.ctaLabel || activeChannel.ctaLabel}
            </span>
          </button>

          <button
            type="button"
            className={`btn-secondary-cta cta-icon-btn ${isSaved ? 'saved' : ''}`}
            onClick={onToggleSave}
            aria-pressed={isSaved}
            title={isSaved ? 'Design saved' : 'Save design'}
            aria-label={isSaved ? 'Design saved' : 'Save design'}
          >
            <Bookmark size={16} fill={isSaved ? 'currentColor' : 'none'} />
          </button>

          <button
            type="button"
            className="btn-secondary-cta cta-icon-btn"
            onClick={onOpenShare}
            title="Share your design"
            aria-label="Share your design"
          >
            <Share2 size={16} />
          </button>
        </div>

        {hasUnsavedChanges && !isSaved && (
          <div className="unsaved-note" role="status">
            You have unsaved changes.
          </div>
        )}

        {onOpenQuote && (
          <button
            type="button"
            className="header-outline-btn"
            style={{ width: '100%', justifyContent: 'center', padding: '9px 14px' }}
            onClick={onOpenQuote}
          >
            <FileText size={14} />
            <span>View Itemized BOM Quote &amp; Export PDF</span>
          </button>
        )}
      </div>

      {/* 3. Size Selector */}
      <div className="config-section">
        <div className="section-header">
          <span className="section-title">
            {isInStockTab ? 'Available Sizes' : 'Choose your size'}
          </span>
          <span className="section-value">
            {isSeries ? `${variant.baseWidthIn}″ cabinet` : variant.note}
          </span>
        </div>
        <div
          className={`pill-row ${isSeries ? 'cols-3' : ''}`}
          role="radiogroup"
          aria-label={isInStockTab ? 'Available Sizes' : 'Choose your size'}
        >
          {productVariants.map((w) => {
            const pillPrice = isSeries ? w.cabinetOnlyBasePrice : w.basePrice;
            const displayLabel = w.shortWidthLabel || w.label;
            const selected = config.width === w.id;
            return (
              <button
                key={w.id}
                type="button"
                role="radio"
                aria-checked={selected}
                title={w.note}
                className={`size-pill ${selected ? 'active' : ''}`}
                onClick={() => onUpdateConfig({ width: w.id })}
              >
                <span>{displayLabel}</span>
                <small className="pill-sub">${pillPrice}</small>
              </button>
            );
          })}
        </div>

        <p className="size-helper-note">
          {isSeries
            ? `Cabinet dimensions only (${formatDimensionFromMm(variant.baseWidthMm, 'in')} W × ${formatDimensionFromMm(variant.bodyDepthMm, 'in')} D × ${formatDimensionFromMm(variant.carcassHeightMm, 'in')} H). Check the dimensions of your chosen top separately (${variant.compatibleTopLabel} suggested).`
            : `Overall dimensions include the top. Backsplash adds 4″ (${variant.backsplashMm} mm) to the height when selected.`}
        </p>

        <div className="toggle-row">
          <div className="toggle-text">
            <span className="toggle-title">
              <Ruler size={14} style={{ marginRight: 6, verticalAlign: 'text-bottom' }} />
              Show dimensions
            </span>
            <span className="toggle-desc">
              {isSeries
                ? `${variant.baseWidthIn}″ W × ${variant.bodyDepthIn}″ D × ${variant.heightIn}″ H cabinet`
                : `${variant.topWidthIn}″ W × ${variant.depthIn}″ D × ${formatDimensionFromMm(totalHeightMm, 'in')} H overall`}
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={config.showDimensions}
            aria-label="Show dimensions"
            className={`switch-btn ${config.showDimensions ? 'on' : ''}`}
            onClick={() => onUpdateConfig({ showDimensions: !config.showDimensions })}
          >
            <span className="switch-knob" />
          </button>
        </div>
      </div>

      {/* 4. Options Section */}
      <div id="customize-vanity" className="config-section">
        <div className="section-header">
          <h2 className="section-title">
            {isInStockTab && (
              <Sparkles size={14} style={{ marginRight: 6, verticalAlign: 'text-bottom' }} />
            )}
            {isInStockTab ? 'Available Finishes' : 'Customize your vanity'}
          </h2>
          {!isInStockTab && (
            <span className="section-value">
              {isSeries ? 'Included in cabinet purchase' : 'Included in configuration'}
            </span>
          )}
        </div>

        <div
          className="desktop-inline-options-list"
          aria-label={isInStockTab ? 'Available Finishes' : 'Customize your vanity'}
        >
          {productOptions.map((item) => {
            const meta = getHotspotMeta(item.id, isSeries);
            if (!meta) return null;
            const sectionTitle =
              isInStockTab && item.id === 'faucet' ? 'Faucet & Trim' : meta.title;
            const sectionSub =
              isInStockTab && item.id === 'faucet' ? 'Combo Option' : meta.badge;
            return (
              <div
                key={item.id}
                className="desktop-option-section"
                role="region"
                aria-label={sectionTitle}
              >
                <div className="desktop-option-section-head">
                  <div>
                    <div className="desktop-option-section-title">{sectionTitle}</div>
                    <div className="desktop-option-section-sub">{sectionSub}</div>
                  </div>
                  <div className="desktop-option-active-pill">
                    <span>{item.value}</span>
                  </div>
                </div>
                <div className="desktop-inline-customizer-body">
                  <PartOptionsEditor
                    activeHotspot={item.id}
                    config={config}
                    isDouble={variant.basinCount === 2}
                    isSeries={isSeries}
                    isInStock={isInStockTab}
                    onUpdateConfig={onUpdateConfig}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Mobile category launchers */}
        <div className="hotspot-launcher-grid">
          {productOptions.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`hotspot-launcher-btn ${activeHotspot === item.id ? 'active' : ''}`}
              onClick={() => handleLauncherClick(item.id)}
            >
              <div className="launcher-top">
                <span className="launcher-name">{item.label}</span>
              </div>
              <span className="launcher-val">{item.value}</span>
            </button>
          ))}
        </div>

        {isInStockTab && (
          <button
            type="button"
            className="env-quick-btn"
            style={{ marginTop: 12 }}
            onClick={onOpenSceneSettings}
          >
            <SlidersHorizontal size={14} />
            <span>Room Walls, Floor &amp; Lighting Staging</span>
          </button>
        )}
      </div>

      {/* 5. Style the room (Custom Order mode inline mirror + staging; Preview Only) */}
      {!isInStockTab && (
        <div className="config-section">
          <div className="section-header">
            <h2 className="section-title">Style the room</h2>
            <span className="section-value">Preview only · Not included</span>
          </div>
          <p className="size-helper-note">
            Explore finishes, preview fixtures and room settings. Styling choices never alter your order or price.
          </p>

          <div className="desktop-inline-options-list" aria-label="Style the room preview options">
            {stylingOptions.map((item) => {
              const meta = getHotspotMeta(item.id, isSeries);
              if (!meta) return null;
              return (
                <div
                  key={item.id}
                  className="desktop-option-section is-preview-card"
                  role="region"
                  aria-label={meta.title}
                >
                  <div className="desktop-option-section-head">
                    <div>
                      <div className="desktop-option-section-title">{meta.title}</div>
                      <div className="desktop-option-section-sub">{meta.badge}</div>
                    </div>
                    <div className="desktop-option-active-pill">
                      <span>{item.value}</span>
                    </div>
                  </div>
                  <div className="desktop-inline-customizer-body">
                    <PartOptionsEditor
                      activeHotspot={item.id}
                      config={config}
                      isDouble={variant.basinCount === 2}
                      isSeries={isSeries}
                      isInStock={false}
                      onUpdateConfig={onUpdateConfig}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hotspot-launcher-grid">
            {stylingOptions.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`hotspot-launcher-btn ${activeHotspot === item.id ? 'active' : ''}`}
                onClick={() => handleLauncherClick(item.id)}
              >
                <div className="launcher-top">
                  <span className="launcher-name">{item.label}</span>
                  <span className="launcher-tag">Preview</span>
                </div>
                <span className="launcher-val">{item.value}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            className="env-quick-btn"
            onClick={onOpenSceneSettings}
          >
            <SlidersHorizontal size={14} />
            <span>Style wall finish, floor &amp; lighting</span>
          </button>
        </div>
      )}

      {/* 6. Active Selection Receipt */}
      <div className="config-summary-box">
        <div className="section-header">
          <span className="section-title">
            {isInStockTab ? 'Active Selection' : 'Your selected options'}
          </span>
          <span className="section-value">
            {isInStockTab ? variant.sku : `SKU ${variant.sku}`}
          </span>
        </div>
        <div className="spec-list">
          <div className="spec-row">
            <span>{isInStockTab ? 'Product Category' : 'Product type'}</span>
            <span>
              {isInStockTab
                ? isSeries
                  ? 'Cabinet Only'
                  : 'Combo Set'
                : isSeries
                  ? 'Cabinet only'
                  : 'Vanity with top'}
            </span>
          </div>
          <div className="spec-row">
            <span>{isInStockTab ? 'Cabinet Finish' : 'Cabinet finish'}</span>
            <span>{activeFinish.name}</span>
          </div>
          {!isSeries && (
            <>
              <div className="spec-row">
                <span>{isInStockTab ? 'Handles' : 'Hardware finish'}</span>
                <span>{activeHardware.name}</span>
              </div>
              <div className="spec-row">
                <span>{isInStockTab ? 'Countertop' : 'Top and backsplash'}</span>
                <span>
                  {isInStockTab
                    ? `${activeCountertop.name}${hasBacksplash ? ' + 4″ Splash' : ''}`
                    : `${activeCountertop.name}${hasBacksplash ? ' · Matching 4″ backsplash' : ' · Without backsplash'}`}
                </span>
              </div>
              <div className="spec-row">
                <span>{isInStockTab ? 'Faucet' : 'Faucet and drain'}</span>
                <span>
                  {activeFaucet.id === 'centerset-4'
                    ? isInStockTab
                      ? activeFaucetFinish.name
                      : faucetLabel
                    : isInStockTab
                      ? 'Pre-drilled Only'
                      : 'No faucet — drilled top only'}
                </span>
              </div>
            </>
          )}
          <div className="spec-row">
            <span>
              {isInStockTab ? 'Mirror (View Only · $0)' : 'Mirror preview (not included)'}
            </span>
            <span>{activeMirror.name}</span>
          </div>
          {isSeries && (
            <div className="spec-row">
              <span>{isInStockTab ? 'Top Preview (Not Included)' : 'Top preview (not included)'}</span>
              <span>{activeCountertop.name}</span>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
