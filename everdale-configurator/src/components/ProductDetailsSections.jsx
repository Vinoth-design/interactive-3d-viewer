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
  FAUCET_OPTIONS,
  HARDWARE_FINISHES,
  MIRROR_OPTIONS,
  PricingService,
  getVariantHighlights,
} from '../catalog/index';
import { formatDimensionFromMm } from '../utils/dimensions';
import { getSwatchBackgroundStyle } from './SwatchPreview';

const IN_STOCK_EVERDALE_MATERIALS = [
  {
    part: 'Cabinet Carcass & Drawer Fronts',
    spec: '18 mm moisture-cured painted MDF cabinet panels & 19 mm shaker fronts',
  },
  {
    part: 'Legs & Structural Support',
    spec: 'Solid hardwood tapered legs (104.8 mm height) finished to match body',
  },
  {
    part: 'Drawer Boxes & Organizers',
    spec: '12 mm natural wood-finished drawer walls with 9 mm recessed bottom and removable caddies',
  },
  {
    part: 'Countertop & Integrated Sink',
    spec: '25 mm engineered stone / natural marble slab with undermount porcelain basin',
  },
  {
    part: 'Hardware & Undermount Slides',
    spec: '140 mm machined metal pulls paired with concealed soft-close undermount glides',
  },
];

const IN_STOCK_ROSLIN_MATERIALS = [
  {
    part: 'Cabinet Carcass & Shaker Fronts',
    spec: 'Slim-shaker thermofoil (RTF) full-overlay door and drawer fronts paired with rigid side panels',
  },
  {
    part: 'Plinth Base & Leveling Support',
    spec: 'Contoured apron plinth base (159 mm height) with factory floor levelers',
  },
  {
    part: 'Drawer Boxes & Ball-Bearing Glides',
    spec: 'Maple 5-piece drawer boxes mounted on full-extension side-mount steel ball-bearing glides',
  },
  {
    part: 'Concealed Hinges & Pull Hardware',
    spec: '6-way adjustable 110° soft-close European cup hinges paired with 128 mm matte black bar pulls',
  },
];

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
  onDownloadInstallationManual,
  onExportSpecJson,
}) {
  const [unit, setUnit] = useState('in'); // 'in' | 'mm'
  const [installOpen, setInstallOpen] = useState(false);

  if (!product || !activeVariant) return null;

  const isInStock = config.tab === 'in-stock' && !eligibility?.isCustomized;
  const isSeries = (product.sellingCategory || config.purchaseMode) === 'series';
  const isRoslin = product.id === 'roslin-series';
  const hasBacksplash = !isSeries && config.countertop !== 'none' && config.backsplash === 'included';
  const totalHeightMm = hasBacksplash
    ? activeVariant.heightMm + activeVariant.backsplashMm
    : activeVariant.heightMm;

  const activeFinish = CABINET_FINISHES.find((f) => f.id === config.finish) || CABINET_FINISHES[0];
  const activeHardware = HARDWARE_FINISHES.find((h) => h.id === config.hardware) || HARDWARE_FINISHES[0];
  const activeCountertop =
    COUNTERTOP_FINISHES.find((c) => c.id === config.countertop) || COUNTERTOP_FINISHES[0];
  const activeFaucet = FAUCET_OPTIONS.find((f) => f.id === config.faucet) || FAUCET_OPTIONS[0];
  const activeMirror = MIRROR_OPTIONS.find((m) => m.id === config.mirror) || MIRROR_OPTIONS[0];
  const activeFaucetFinish =
    HARDWARE_FINISHES.find((h) => h.id === config.faucetFinish) || activeHardware;
  const activeChannel = CHANNELS.find((c) => c.id === config.tab) || CHANNELS[0];

  const baseHighlights = getVariantHighlights(product, activeVariant);
  const inStockHighlights = isRoslin
    ? baseHighlights
    : [
        `Solid wood tapered legs (${activeVariant.legHeightMm || 104.8} mm) with furniture-grade cabinet construction`,
        '25 mm stone countertop with integrated rectangular porcelain basin',
        activeVariant.basinCount === 2
          ? 'Dual pre-drilled 4″ centerset faucet holes (two 101.6 mm 3-hole spreads)'
          : 'Pre-drilled 4″ centerset faucet holes (101.6 mm 3-hole spread)',
        activeVariant.basinCount === 2
          ? '2 top false drawers + 4 full-extension soft-close undermount drawers'
          : '1 top false drawer + 2 full-extension soft-close undermount drawers',
        `Supports ${activeVariant.trayCount} modular removable interior accessory trays in lower drawer(s)`,
        'Matching 4″ (101.6 mm) tall removable stone backsplash included',
      ];

  const highlights = isInStock ? inStockHighlights : baseHighlights;

  const customIncludedItems = isRoslin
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

  const inStockIncludedItems = isRoslin
    ? [
        {
          name: `St. Paul® Roslin ${activeVariant.baseWidthIn}″ Vanity Cabinet Body`,
          detail: `${activeFinish.name} (${activeFinish.code}) · ${activeVariant.doorCount} soft-close ${
            activeVariant.doorCount === 1 ? 'door' : 'doors'
          } · ${activeVariant.drawerCount} drawers`,
        },
        {
          name: '128 mm Matte Black Bar Hardware & Euro Cup Hinges',
          detail: 'Concealed 110° 6-way adjustable soft-close hinges pre-installed',
        },
        {
          name: 'Maple 5-Piece Drawers with Ball-Bearing Glides',
          detail: 'Full-extension side-mount slides with quick-release clips',
        },
        {
          name: 'Open Rear Plumbing Access Bay',
          detail: 'Engineered wall mounting rail and open rear trap access',
        },
      ]
    : [
        {
          name: `Everdale ${activeVariant.topWidthIn}″ ${activeVariant.basinCount === 2 ? 'Double' : 'Single'} Vanity Cabinet Body & 4 Solid Wood Tapered Legs`,
          detail: `${activeFinish.name} (${activeFinish.code}) · ${activeVariant.drawerCount} soft-close drawers`,
        },
        {
          name: '25 mm Stone Countertop & Integrated Porcelain Basin',
          detail: `${activeCountertop.name} · Pre-drilled 4″ centerset (3-hole)`,
        },
        {
          name: `${activeVariant.trayCount} Modular Removable Interior Accessory ${activeVariant.trayCount === 1 ? 'Tray' : 'Trays'}`,
          detail: 'Seated inside lower drawer box(es) for vanity organization',
        },
        {
          name: `Machined Drawer Hardware Pulls (${activeHardware.name})`,
          detail: `${activeVariant.drawerCount} pulls pre-fitted to functional drawer fronts`,
        },
        hasBacksplash
          ? {
              name: `4″ (${activeVariant.backsplashMm} mm) Matching Stone Backsplash`,
              detail: `${activeCountertop.name} · ${activeVariant.backsplashThicknessMm} mm slab thickness`,
            }
          : null,
        config.faucet === 'centerset-4'
          ? {
              name: `${activeVariant.basinCount === 2 ? '2× ' : ''}4″ Centerset High-Arc Faucet & Pop-up Drain`,
              detail: `${activeFaucetFinish.name} finish`,
            }
          : null,
      ].filter(Boolean);

  const includedItems = isInStock ? inStockIncludedItems : customIncludedItems;

  const materialCards = isInStock
    ? isRoslin
      ? IN_STOCK_ROSLIN_MATERIALS
      : IN_STOCK_EVERDALE_MATERIALS
    : product.materials;

  const overviewTitle = isInStock
    ? isRoslin
      ? 'St. Paul® Roslin Bathroom Vanity Cabinet'
      : 'Everdale Bathroom Vanity Combo'
    : 'Designed for everyday use';

  const overviewLead = isInStock
    ? isRoslin
      ? 'The St. Paul® Roslin Vanity brings slim-shaker full-overlay thermofoil styling together with maple 5-piece drawer boxes, concealed 110° soft-close European cup hinges, side-mount ball-bearing glides, and an open rear plumbing bay ready for your choice of vanity top.'
      : 'The Everdale Vanity pairs restrained architectural shaker joinery with moisture-resistant painted MDF cabinetry and tapered solid wood legs. Each configuration is built around a 25 mm stone countertop with rectangular undermount basin, pre-drilled 4″ centerset faucet spread, full-extension undermount drawer glides, and removable interior accessory trays.'
    : product.fullDescription;

  const summaryTitle = activeVariant.name;

  return (
    <div className="pdp-editorial-container">
      <nav className="pdp-anchor-bar" aria-label="Product detail sections">
        <a href="#overview">Overview</a>
        <a href="#dimensions-specs">
          {isInStock ? 'Dimensions & Specifications' : 'Dimensions'}
        </a>
        <a href="#materials-craft">
          {isInStock ? 'Materials & Care' : 'Materials and care'}
        </a>
        <a href="#whats-included">
          {isInStock ? "What's Included" : 'Included items'}
        </a>
        <a href="#configuration-summary">
          {isInStock ? 'Configuration Summary' : 'Review your design'}
        </a>
      </nav>

      {/* Overview */}
      <section id="overview" className="pdp-editorial-section">
        <div className="pdp-section-grid">
          <div>
            <span className="section-kicker">
              {isInStock ? 'Product overview' : 'Overview'}
            </span>
            <h2 className="pdp-section-h2">{overviewTitle}</h2>
            <p className="pdp-editorial-lead">{overviewLead}</p>
          </div>
          <div className="pdp-highlights-box">
            <h3 className="pdp-subhead">
              {isInStock ? 'Key Architecture & Functional Features' : 'Product features'}
            </h3>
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

        <div className="pdp-spec-download-bar">
          <button
            type="button"
            className="btn-secondary-cta spec-download-btn"
            onClick={() => onDownloadSpecSheet?.()}
          >
            <Download size={14} />
            <span>Download specification sheet</span>
          </button>
          <button
            type="button"
            className="btn-secondary-cta spec-download-btn"
            onClick={() => onDownloadInstallationManual?.()}
          >
            <Download size={14} />
            <span>Download installation manual</span>
          </button>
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
        <span className="section-kicker">
          {isInStock ? 'Materials & craftsmanship' : 'Materials and care'}
        </span>
        <h2 className="pdp-section-h2">
          {isInStock ? 'Engineered for High-Moisture Bath Environments' : 'Materials and care'}
        </h2>
        {!isInStock && (
          <p className="pdp-editorial-lead" style={{ marginBottom: 20 }}>
            Explore the materials used in your selected vanity and follow the care instructions for its finish{isSeries ? '.' : ' and top.'}
          </p>
        )}

        <div className="pdp-materials-grid" style={isInStock ? { marginTop: 18 } : undefined}>
          {materialCards.map((mat) => (
            <div key={mat.part} className="pdp-material-card">
              <h3>{mat.part}</h3>
              <p>{mat.spec}</p>
            </div>
          ))}
        </div>

        <div className="pdp-care-strip">
          <div className="pdp-care-head">
            <ShieldCheck size={17} />
            <strong>
              {isInStock ? 'Care & Maintenance Guidelines' : 'Care guidelines'}
            </strong>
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
        <span className="section-kicker">
          {isInStock ? 'Configured box contents' : 'Included items'}
        </span>
        <h2 className="pdp-section-h2">
          {isInStock
            ? `What’s Included With Your ${isSeries ? activeVariant.baseWidthIn : activeVariant.topWidthIn}″ Configuration`
            : 'Included with your selection'}
        </h2>
        {!isInStock && (
          <p className="pdp-editorial-lead" style={{ marginBottom: 20 }}>
            {isRoslin
              ? 'Your selection includes the cabinet and its specified factory-fitted hardware. The top, faucet and mirror shown in the styled preview are not included.'
              : 'Review the items included with your selected vanity and options.'}
          </p>
        )}

        <div className="pdp-included-grid" style={isInStock ? { marginTop: 18 } : undefined}>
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

        {!isInStock && (
          <div className="pdp-exclusion-note" role="note">
            <strong>Shown for inspiration:</strong>{' '}
            <span>
              {isRoslin
                ? 'Preview vanity top, faucet, backsplash, mirror, room finishes, and decor are shown for visualization only and are not part of your order.'
                : 'Mirror preview, wall/floor staging, and room decor are not part of your order.'}
            </span>
          </div>
        )}
      </section>

      {/* Review your design / Configuration Summary */}
      <section id="configuration-summary" className="pdp-editorial-section pdp-summary-section">
        <div className="pdp-summary-card">
          <div className="pdp-summary-left">
            <div className="pdp-summary-preview">
              {!isInStock && (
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
              )}
              <div>
                {!isInStock && <span className="section-kicker">Review your design</span>}
                <h2 className="pdp-summary-title">{summaryTitle}</h2>
                <div className="pdp-summary-meta">
                  SKU {activeVariant.sku} ·{' '}
                  {isSeries
                    ? `${activeVariant.baseWidthIn}″ W × ${activeVariant.bodyDepthIn}″ D × ${activeVariant.heightIn}″ H cabinet`
                    : `${activeVariant.topWidthIn}″W × ${activeVariant.depthIn}″D × ${formatDimensionFromMm(totalHeightMm, 'in')}H overall`}
                </div>
              </div>
            </div>

            <div className="pdp-summary-chips">
              <span>
                {isInStock
                  ? isSeries
                    ? 'Cabinet Only'
                    : 'Combo: Vanity + Top'
                  : isSeries
                    ? 'Cabinet only'
                    : 'Vanity with top'}
              </span>
              <span>{activeFinish.name}</span>
              {!isSeries && (
                <span>
                  {isInStock ? `${activeHardware.name} Hardware` : activeHardware.name}
                </span>
              )}
              {!isSeries && <span>{activeCountertop.name}</span>}
              {!isSeries && (
                <span>
                  {hasBacksplash
                    ? isInStock
                      ? '4″ Backsplash'
                      : 'Matching 4″ backsplash'
                    : 'Without backsplash'}
                </span>
              )}
              {!isSeries && (
                <span>
                  {activeFaucet.id === 'centerset-4'
                    ? isInStock
                      ? '4″ Faucet + Drain'
                      : `4″ centerset faucet (${activeFaucetFinish.name}${activeVariant.basinCount === 2 ? ' ×2' : ''})`
                    : 'No faucet — drilled top only'}
                </span>
              )}
            </div>

            {!isInStock && (
              <div className="pdp-preview-subsection">
                <strong>Room styling — preview only:</strong>{' '}
                <span>
                  Mirror: {activeMirror.name}
                  {isSeries
                    ? ` · Top preview: ${activeCountertop.name}${activeCountertop.id !== 'none' && config.backsplash === 'included' ? ' (with backsplash)' : ''}`
                    : ''}
                </span>
              </div>
            )}
          </div>

          <div className="pdp-summary-right">
            <div className="pdp-summary-price-row">
              <div>
                <div className="price-col-label">
                  {isInStock ? 'ESTIMATED AFTER 11% SAVINGS*' : 'Configuration estimate'}
                </div>
                <div className="pdp-summary-price">
                  {PricingService.formatCurrency(pricing.total, BRAND_CONFIG.currencySymbol)}
                </div>
                {!isInStock && (
                  <div className="pdp-summary-breakdown-line">
                    {isSeries ? 'Cabinet' : 'Vanity'}{' '}
                    {PricingService.formatCurrency(pricing.basePrice, BRAND_CONFIG.currencySymbol)} · Selected options{' '}
                    {PricingService.formatCurrency(pricing.upgradePrice || 0, BRAND_CONFIG.currencySymbol)}
                  </div>
                )}
              </div>
              <div className="pdp-summary-status">
                <span className="combo-badge">
                  {isInStock ? 'IN STOCK' : activeChannel.label}
                </span>
                <small>
                  {isInStock
                    ? 'Ready for bag preview'
                    : `Custom order · ${eligibility?.leadTimeWeeks || '3–5 weeks'}`}
                </small>
              </div>
            </div>

            {isInStock ? (
              <div className="pdp-summary-actions">
                <button type="button" className="btn-primary-cta" onClick={onPrimaryAction}>
                  <ShoppingBag size={16} />
                  <span>ADD TO CART</span>
                </button>
                <button type="button" className="btn-secondary-cta" onClick={onOpenShare}>
                  <Share2 size={15} />
                  <span>Share</span>
                </button>
                <button type="button" className="btn-secondary-cta" onClick={onExportSpecJson}>
                  <Download size={15} />
                  <span>Spec JSON</span>
                </button>
              </div>
            ) : (
              <>
                <div className="pdp-summary-actions">
                  <button type="button" className="btn-primary-cta" onClick={onPrimaryAction}>
                    <FileText size={16} />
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
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
