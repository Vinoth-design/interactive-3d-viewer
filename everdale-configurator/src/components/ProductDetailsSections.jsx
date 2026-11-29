import React, { useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  ChevronDown,
  Download,
  FileText,
  Layers,
  PackageCheck,
  Pencil,
  Ruler,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Wrench,
} from 'lucide-react';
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
  getVariantHighlights,
} from '../catalog/index';
import { formatDimensionFromMm } from '../utils/dimensions';
import { getSwatchBackgroundStyle } from './SwatchPreview';

export default function ProductDetailsSections({
  product,
  activeVariant,
  config,
  pricing,
  eligibility,
  isSaved,
  onPrimaryAction,
  onToggleSave,
  onOpenShare,
  onDownloadSpecSheet,
  onExportSpecJson,
}) {
  const [unit, setUnit] = useState('in'); // 'in' | 'mm'
  const [installOpen, setInstallOpen] = useState(false);

  if (!product || !activeVariant) return null;

  const highlights = getVariantHighlights(product, activeVariant);
  const activeFinish = CABINET_FINISHES.find((f) => f.id === config.finish) || CABINET_FINISHES[0];
  const activeHardware = HARDWARE_FINISHES.find((h) => h.id === config.hardware) || HARDWARE_FINISHES[0];
  const activeCountertop =
    COUNTERTOP_FINISHES.find((c) => c.id === config.countertop) || COUNTERTOP_FINISHES[0];
  const activeFaucet = FAUCET_OPTIONS.find((f) => f.id === config.faucet) || FAUCET_OPTIONS[0];
  const activeMirror = MIRROR_OPTIONS.find((m) => m.id === config.mirror) || MIRROR_OPTIONS[0];
  const activeFaucetFinish =
    HARDWARE_FINISHES.find((h) => h.id === config.faucetFinish) || activeHardware;
  const activeChannel = CHANNELS.find((c) => c.id === config.tab) || CHANNELS[0];

  const isInStock = config.tab === 'in-stock' && !eligibility?.isCustomized;
  const isSeries = (product.sellingCategory || config.purchaseMode) === 'series';
  const isRoslin = product.id === 'roslin-series';
  const hasBacksplash = !isSeries && config.countertop !== 'none' && config.backsplash === 'included';
  const totalHeightMm = hasBacksplash
    ? activeVariant.heightMm + activeVariant.backsplashMm
    : activeVariant.heightMm;

  const specSheet = CatalogService.getSpecSheet(product.id, activeVariant.id);

  const includedItems = isRoslin
    ? [
        {
          name: `${activeVariant.name} (Cabinet only)`,
          detail: `${activeFinish.name} (${activeFinish.code}) · ${activeVariant.doorCount} soft-close ${
            activeVariant.doorCount === 1 ? 'door' : 'doors'
          } · ${activeVariant.drawerCount} maple drawers`,
        },
        {
          name: 'Cabinet hardware & slides',
          detail: 'Matte black 128 mm bar pulls, concealed soft-close Euro hinges, and side-mount ball-bearing glides',
        },
        {
          name: 'Rear plumbing cutout access',
          detail: 'Open rear bay behind sink doors for drain and supply lines',
        },
      ]
    : [
        {
          name: 'Vanity cabinet',
          detail: `${activeVariant.name} (${activeFinish.name}, ${activeFinish.code})`,
        },
        {
          name: 'Selected top and sink',
          detail: `${activeCountertop.name} with ${
            activeVariant.basinCount === 2 ? 'dual undermount porcelain basins' : 'undermount porcelain basin'
          } (4″ centerset drilling)`,
        },
        {
          name: 'Cabinet hardware',
          detail: `${activeHardware.name} pulls (${activeVariant.drawerCount} functional drawer fronts)`,
        },
        {
          name: 'Organizers',
          detail: `${activeVariant.trayCount} removable interior accessory ${
            activeVariant.trayCount === 1 ? 'tray' : 'trays'
          }`,
        },
        hasBacksplash
          ? {
              name: 'Backsplash',
              detail: `Matching 4″ (${activeVariant.backsplashMm} mm) backsplash in ${activeCountertop.name}`,
            }
          : null,
        config.faucet === 'centerset-4'
          ? {
              name: 'Faucet and drain',
              detail: `${activeVariant.basinCount === 2 ? '2× ' : ''}4″ centerset faucet and drain (${activeFaucetFinish.name})`,
            }
          : null,
      ].filter(Boolean);

  return (
    <div className="pdp-editorial-container">
      <nav className="pdp-anchor-bar" aria-label="Product detail sections">
        <a href="#overview">Overview</a>
        <a href="#dimensions-specs">Dimensions</a>
        <a href="#materials-craft">Materials and care</a>
        <a href="#whats-included">Included items</a>
        <a href="#configuration-summary">Review your design</a>
      </nav>

      {/* Overview */}
      <section id="overview" className="pdp-editorial-section">
        <div className="pdp-section-grid">
          <div>
            <span className="section-kicker">Overview</span>
            <h2 className="pdp-section-h2">Designed for everyday use</h2>
            <p className="pdp-editorial-lead">{product.fullDescription}</p>
          </div>
          <div className="pdp-highlights-box">
            <h3 className="pdp-subhead">Product features</h3>
            <ul className="pdp-check-list">
              {highlights.map((item) => (
                <li key={item}>
                  <CheckCircle2 size={16} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Dimensions and specifications */}
      <section id="dimensions-specs" className="pdp-editorial-section">
        <div className="pdp-section-head-row">
          <div>
            <span className="section-kicker">Dimensions and specifications</span>
            <h2 className="pdp-section-h2">
              {activeVariant.name} — Product dimensions
            </h2>
          </div>

          <div className="unit-toggle-group" role="radiogroup" aria-label="Measurement units">
            <button
              type="button"
              role="radio"
              aria-checked={unit === 'in'}
              className={`unit-pill ${unit === 'in' ? 'active' : ''}`}
              onClick={() => setUnit('in')}
            >
              Inches (in)
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={unit === 'mm'}
              className={`unit-pill ${unit === 'mm' ? 'active' : ''}`}
              onClick={() => setUnit('mm')}
            >
              Millimeters (mm)
            </button>
          </div>
        </div>

        <div className="pdp-specs-grid">
          {/* Card 1: Overall (Combo) OR Cabinet Primary (Roslin) */}
          {!isSeries ? (
            <div className="pdp-spec-card">
              <div className="pdp-spec-card-head">
                <Ruler size={17} />
                <h3>Overall dimensions — including top</h3>
              </div>
              <div className="spec-list">
                <div className="spec-row">
                  <span>Overall width</span>
                  <span>{formatDimensionFromMm(activeVariant.topWidthMm, unit)}</span>
                </div>
                <div className="spec-row">
                  <span>Overall depth</span>
                  <span>{formatDimensionFromMm(activeVariant.depthMm, unit)}</span>
                </div>
                <div className="spec-row">
                  <span>Height without backsplash</span>
                  <span>{formatDimensionFromMm(activeVariant.heightMm, unit)}</span>
                </div>
                <div className="spec-row">
                  <span>Backsplash height</span>
                  <span>
                    {hasBacksplash
                      ? formatDimensionFromMm(activeVariant.backsplashMm, unit)
                      : 'Without backsplash (0)'}
                  </span>
                </div>
                <div className="spec-row">
                  <span>Height with backsplash</span>
                  <span>{formatDimensionFromMm(totalHeightMm, unit)}</span>
                </div>
                <div className="spec-row">
                  <span>Top thickness</span>
                  <span>{formatDimensionFromMm(activeVariant.countertopThicknessMm, unit)}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="pdp-spec-card">
              <div className="pdp-spec-card-head">
                <Layers size={17} />
                <h3>Cabinet dimensions</h3>
              </div>
              <div className="spec-list">
                <div className="spec-row">
                  <span>Cabinet width</span>
                  <span>{formatDimensionFromMm(activeVariant.baseWidthMm, unit)}</span>
                </div>
                <div className="spec-row">
                  <span>Cabinet depth</span>
                  <span>{formatDimensionFromMm(activeVariant.bodyDepthMm, unit)}</span>
                </div>
                <div className="spec-row">
                  <span>Cabinet box height</span>
                  <span>{formatDimensionFromMm(activeVariant.carcassHeightMm, unit)}</span>
                </div>
                <div className="spec-row">
                  <span>Plinth cutout height</span>
                  <span>{formatDimensionFromMm(activeVariant.legHeightMm, unit)}</span>
                </div>
                <div className="spec-row">
                  <span>Storage configuration</span>
                  <span>
                    {activeVariant.doorCount} {activeVariant.doorCount === 1 ? 'door' : 'doors'} ·{' '}
                    {activeVariant.falseDrawerCount} false · {activeVariant.drawerCount} drawers
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Card 2: Companion Cabinet Dimensions (Everdale) OR Compatible Top Guidance (Roslin) */}
          {!isSeries ? (
            <div className="pdp-spec-card">
              <div className="pdp-spec-card-head">
                <Layers size={17} />
                <h3>Cabinet dimensions</h3>
              </div>
              <div className="spec-list">
                <div className="spec-row">
                  <span>Cabinet width</span>
                  <span>{formatDimensionFromMm(activeVariant.baseWidthMm, unit)}</span>
                </div>
                <div className="spec-row">
                  <span>Cabinet depth</span>
                  <span>{formatDimensionFromMm(activeVariant.bodyDepthMm, unit)}</span>
                </div>
                <div className="spec-row">
                  <span>Cabinet box height</span>
                  <span>{formatDimensionFromMm(activeVariant.carcassHeightMm, unit)}</span>
                </div>
                <div className="spec-row">
                  <span>Leg height</span>
                  <span>{formatDimensionFromMm(activeVariant.legHeightMm, unit)}</span>
                </div>
                <div className="spec-row">
                  <span>Faucet-hole spacing</span>
                  <span>{unit === 'mm' ? '101.6 mm (3-hole)' : '4″ centerset (3-hole)'}</span>
                </div>
                <div className="spec-row">
                  <span>Storage configuration</span>
                  <span>
                    {activeVariant.falseDrawerCount} false · {activeVariant.drawerCount} drawers
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="pdp-spec-card">
              <div className="pdp-spec-card-head">
                <Ruler size={17} />
                <h3>Compatible top guidance (not included)</h3>
              </div>
              <div className="spec-list">
                <div className="spec-row">
                  <span>Suggested vanity top size</span>
                  <span>
                    {formatDimensionFromMm(activeVariant.topWidthMm, unit)} W ×{' '}
                    {formatDimensionFromMm(activeVariant.depthMm, unit)} D
                  </span>
                </div>
                <div className="spec-row">
                  <span>Typical combined height (w/ 1″ top)</span>
                  <span>{formatDimensionFromMm(activeVariant.heightMm + 25.0, unit)}</span>
                </div>
                <div className="spec-row">
                  <span>Maximum cabinet load</span>
                  <span>200 lbs (90.7 kg)</span>
                </div>
              </div>
              <p className="pdp-cad-note" style={{ marginTop: 12 }}>
                Cabinet dimensions only. Check the dimensions of your chosen vanity top separately before installation.
              </p>
            </div>
          )}

          {/* Card 3: SKU-specific Specification Drawing */}
          <div className="pdp-spec-card pdp-cad-card">
            <div className="pdp-spec-card-head">
              <FileText size={17} />
              <h3>
                Specification drawing — {product.name}, {activeVariant.shortWidthLabel || activeVariant.label}, SKU {activeVariant.sku}
              </h3>
            </div>

            {specSheet ? (
              <>
                <img
                  src={specSheet.imagePath}
                  alt={specSheet.alt}
                  className="pdp-cad-img"
                  loading="lazy"
                />
                <p className="pdp-cad-note">
                  {specSheet.note} Check the drawing for your selected size before planning installation.
                </p>
                <div className="spec-download-row">
                  <a
                    href={specSheet.downloadUrl}
                    download={specSheet.downloadFilename}
                    className="btn-secondary-cta spec-download-btn"
                  >
                    <Download size={14} />
                    <span>Download specification sheet</span>
                  </a>
                </div>
              </>
            ) : (
              <div className="spec-unavailable-box">
                <p className="spec-unavailable-title">
                  The specification drawing for this size is not available yet.
                </p>
                <p className="pdp-cad-note">
                  Approved dimensional sheets are currently published for Everdale 31″ (SKU 605-9531) and St. Paul® Roslin 30″ (SKU MNW063730P1). Use the table beside this notice or download a specification summary for SKU {activeVariant.sku} below.
                </p>
                <button
                  type="button"
                  className="btn-secondary-cta spec-download-btn"
                  onClick={() => onDownloadSpecSheet?.()}
                >
                  <Download size={14} />
                  <span>Download specification sheet</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Collapsible Plumbing & Installation Details */}
        <div className="pdp-collapsible-bar">
          <button
            type="button"
            className="accordion-trigger"
            aria-expanded={installOpen}
            onClick={() => setInstallOpen((v) => !v)}
          >
            <div className="accordion-title-wrap">
              <Wrench size={16} />
              <span className="section-title">Installation and plumbing details</span>
            </div>
            <ChevronDown size={17} className={`accordion-chevron ${installOpen ? 'rotated' : ''}`} />
          </button>
          {installOpen && (
            <div className="pdp-collapsible-content">
              <ul className="pdp-check-list">
                {product.installationDetails.map((detail) => (
                  <li key={detail}>
                    <CheckCircle2 size={15} />
                    <span>{detail}</span>
                  </li>
                ))}
              </ul>
              {isRoslin && (
                <div style={{ marginTop: 12 }}>
                  <a
                    href="/assets/specs/StPaul_552309_UseAndCareGuide.pdf"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-spec-jump"
                  >
                    Open St. Paul® Installation, Use &amp; Care Guide (PDF)
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Materials and care */}
      <section id="materials-craft" className="pdp-editorial-section">
        <span className="section-kicker">Materials and care</span>
        <h2 className="pdp-section-h2">Materials and care</h2>
        <p className="pdp-editorial-lead" style={{ marginBottom: 20 }}>
          Explore the materials used in your selected vanity and follow the care instructions for its finish{isSeries ? '.' : ' and top.'}
        </p>

        <div className="pdp-materials-grid">
          {product.materials.map((mat) => (
            <div key={mat.part} className="pdp-material-card">
              <h3>{mat.part}</h3>
              <p>{mat.spec}</p>
            </div>
          ))}
        </div>

        <div className="pdp-care-strip">
          <div className="pdp-care-head">
            <ShieldCheck size={17} />
            <strong>Care guidelines</strong>
          </div>
          <ul>
            {product.careInstructions.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* Included items */}
      <section id="whats-included" className="pdp-editorial-section">
        <span className="section-kicker">Included items</span>
        <h2 className="pdp-section-h2">Included with your selection</h2>
        <p className="pdp-editorial-lead" style={{ marginBottom: 20 }}>
          {isRoslin
            ? 'Your selection includes the cabinet and its specified factory-fitted hardware. The top, faucet and mirror shown in the styled preview are not included.'
            : 'Review the items included with your selected vanity and options.'}
        </p>

        <div className="pdp-included-grid">
          {includedItems.map((item) => (
            <div key={item.name} className="pdp-included-item">
              <PackageCheck size={18} className="included-icon" />
              <div>
                <strong>{item.name}</strong>
                <span>{item.detail}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="pdp-exclusion-note" role="note">
          <strong>Shown for inspiration:</strong>{' '}
          <span>
            {isRoslin
              ? 'Preview vanity top, faucet, backsplash, mirror, room finishes, and decor are shown for visualization only and are not part of your order.'
              : 'Mirror preview, wall/floor staging, and room decor are not part of your order.'}
          </span>
        </div>
      </section>

      {/* Review your design */}
      <section id="configuration-summary" className="pdp-editorial-section pdp-summary-section">
        <div className="pdp-summary-card">
          <div className="pdp-summary-left">
            <div className="pdp-summary-preview">
              <div className="summary-swatch-stack" aria-hidden="true">
                <span
                  className="summary-swatch-chip"
                  style={getSwatchBackgroundStyle(
                    activeFinish,
                    activeFinish.finishType === 'wood' ? 'wood' : 'cabinet'
                  )}
                  title={activeFinish.name}
                />
                {!isSeries && (
                  <>
                    <span
                      className="summary-swatch-chip"
                      style={getSwatchBackgroundStyle(activeCountertop, 'countertop')}
                      title={activeCountertop.name}
                    />
                    <span
                      className="summary-swatch-chip"
                      style={getSwatchBackgroundStyle(activeHardware, 'hardware')}
                      title={activeHardware.name}
                    />
                  </>
                )}
              </div>
              <div>
                <span className="section-kicker">Review your design</span>
                <h2 className="pdp-summary-title">{activeVariant.name}</h2>
                <div className="pdp-summary-meta">
                  SKU {activeVariant.sku} ·{' '}
                  {isSeries
                    ? `${activeVariant.baseWidthIn}″ W × ${activeVariant.bodyDepthIn}″ D × ${activeVariant.heightIn}″ H cabinet`
                    : `${activeVariant.topWidthIn}″ W × ${activeVariant.depthIn}″ D × ${formatDimensionFromMm(totalHeightMm, 'in')} H overall`}
                </div>
              </div>
            </div>

            <div className="pdp-summary-chips">
              <span>{isSeries ? 'Cabinet only' : 'Vanity with top'}</span>
              <span>{activeFinish.name}</span>
              {!isSeries && <span>{activeHardware.name}</span>}
              {!isSeries && <span>{activeCountertop.name}</span>}
              {!isSeries && (
                <span>{hasBacksplash ? 'Matching 4″ backsplash' : 'Without backsplash'}</span>
              )}
              {!isSeries && (
                <span>
                  {activeFaucet.id === 'centerset-4'
                    ? `4″ centerset faucet (${activeFaucetFinish.name}${activeVariant.basinCount === 2 ? ' ×2' : ''})`
                    : 'No faucet — drilled top only'}
                </span>
              )}
            </div>

            <div className="pdp-preview-subsection">
              <strong>Room styling — preview only:</strong>{' '}
              <span>
                Mirror: {activeMirror.name}
                {isSeries
                  ? ` · Top preview: ${activeCountertop.name}${activeCountertop.id !== 'none' && config.backsplash === 'included' ? ' (with backsplash)' : ''}`
                  : ''}
              </span>
            </div>
          </div>

          <div className="pdp-summary-right">
            <div className="pdp-summary-price-row">
              <div>
                <div className="price-col-label">
                  {isInStock ? 'Illustrative estimate' : 'Configuration estimate'}
                </div>
                <div className="pdp-summary-price">
                  {PricingService.formatCurrency(pricing.total, BRAND_CONFIG.currencySymbol)}
                </div>
                <div className="pdp-summary-breakdown-line">
                  Vanity {PricingService.formatCurrency(pricing.basePrice, BRAND_CONFIG.currencySymbol)} · Selected options{' '}
                  {PricingService.formatCurrency(pricing.upgradePrice || 0, BRAND_CONFIG.currencySymbol)}
                </div>
              </div>
              <div className="pdp-summary-status">
                <span className="combo-badge">{activeChannel.label}</span>
                <small>
                  {isInStock
                    ? `In stock · ${BRAND_CONFIG.storeStockCount} available`
                    : `Custom order · ${eligibility?.leadTimeWeeks || '3–5 weeks'}`}
                </small>
              </div>
            </div>

            <div className="pdp-summary-actions">
              <button type="button" className="btn-primary-cta" onClick={onPrimaryAction}>
                {isInStock && eligibility?.purchaseEligible ? (
                  <ShoppingBag size={16} />
                ) : (
                  <FileText size={16} />
                )}
                <span>{eligibility?.ctaLabel || activeChannel.ctaLabel}</span>
              </button>
              <a href="#customize-vanity" className="btn-secondary-cta summary-link-btn">
                <Pencil size={15} />
                <span>Edit options</span>
              </a>
              <button type="button" className="btn-secondary-cta" onClick={onToggleSave}>
                <Bookmark size={15} fill={isSaved ? 'currentColor' : 'none'} />
                <span>{isSaved ? 'Design saved' : 'Save design'}</span>
              </button>
              <button type="button" className="btn-secondary-cta" onClick={onOpenShare}>
                <Share2 size={15} />
                <span>Share design</span>
              </button>
              <button
                type="button"
                className="btn-secondary-cta"
                onClick={() => onDownloadSpecSheet?.()}
              >
                <Download size={15} />
                <span>Download specifications</span>
              </button>
            </div>
            <button type="button" className="btn-text-muted" onClick={onExportSpecJson}>
              Download configuration data (JSON)
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
