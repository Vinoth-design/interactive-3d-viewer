import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Box,
  CheckCircle2,
  Layers,
  QrCode,
  Ruler,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {
  BRAND_CONFIG,
  CABINET_FINISHES,
  CatalogService,
  PricingService,
} from '../catalog/index';
import { getSwatchBackgroundStyle } from './SwatchPreview';

const FILTER_TABS = [
  { id: 'all', label: 'All Vanities' },
  { id: 'combo', label: 'Complete Combo Sets' },
  { id: 'series', label: 'Cabinet-Only Series' },
];

export default function CollectionPage({ onSelectProduct, onOpenScan }) {
  const [filterMode, setFilterMode] = useState('all');
  const [selectedVariantByProduct, setSelectedVariantByProduct] = useState({});
  const [selectedFinishByProduct, setSelectedFinishByProduct] = useState({});

  const products = useMemo(() => CatalogService.getProducts('published'), []);

  const visibleProducts = useMemo(() => {
    if (filterMode === 'all') return products;
    return products.filter((p) => p.sellingCategory === filterMode);
  }, [products, filterMode]);

  return (
    <main className="collection-page" aria-label="Vanity Product Collection">
      {/* Hero Banner */}
      <section className="collection-hero">
        <div className="collection-hero-inner">
          <div className="collection-hero-text">
            <span className="section-kicker">3D Interactive Showroom &amp; True-Scale AR</span>
            <h1 className="collection-hero-h1">
              Architectural Bathroom Vanities
            </h1>
            <p className="collection-hero-lead">
              Explore complete stone-top vanity combos and cabinet-only series engineered for real-world bathroom renovations. Inspect swinging doors, soft-close maple drawers, finishes, and Poly Haven room staging in live 3D &amp; mobile AR.
            </p>
            <div className="collection-hero-actions">
              <button
                type="button"
                className="btn-primary-cta"
                onClick={() => onSelectProduct('everdale-vanity', '31', 'evergreen-fog')}
              >
                <Box size={16} />
                <span>Launch Everdale 31″</span>
              </button>
              <button
                type="button"
                className="btn-secondary-cta collection-hero-secondary"
                onClick={() => onSelectProduct('roslin-series', '30', 'deep-blue')}
              >
                <Sparkles size={16} />
                <span>Explore St. Paul® Roslin</span>
                <ArrowRight size={15} />
              </button>
              <button
                type="button"
                className="header-outline-btn"
                onClick={onOpenScan}
              >
                <QrCode size={15} />
                <span>Lookup by SKU</span>
              </button>
            </div>
          </div>

          <div className="collection-hero-metrics">
            <div className="collection-metric-card">
              <Box size={18} />
              <strong>8 CAD-Exact 3D Models</strong>
              <span>24″ to 61″ Everdale + 30″/36″/48″ Roslin</span>
            </div>
            <div className="collection-metric-card">
              <SlidersHorizontal size={18} />
              <strong>Live Hinges &amp; Drawers</strong>
              <span>Interactive 3D animation &amp; AR tap control</span>
            </div>
            <div className="collection-metric-card">
              <Ruler size={18} />
              <strong>True Millimeter Specs</strong>
              <span>Switch between inches &amp; mm guides anytime</span>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="collection-catalog-wrap">
        <div className="collection-toolbar">
          <div className="collection-filter-pills" role="tablist" aria-label="Filter collection by configuration type">
            {FILTER_TABS.map((tab) => {
              const count =
                tab.id === 'all'
                  ? products.length
                  : products.filter((p) => p.sellingCategory === tab.id).length;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={filterMode === tab.id}
                  className={`collection-filter-btn ${filterMode === tab.id ? 'active' : ''}`}
                  onClick={() => setFilterMode(tab.id)}
                >
                  <span>{tab.label}</span>
                  <span className="collection-count-pill">{count}</span>
                </button>
              );
            })}
          </div>
          <div className="collection-toolbar-hint">
            <Layers size={14} />
            <span>Select size &amp; finish right on any card to open its live 3D configurator</span>
          </div>
        </div>

        {/* Product Grid */}
        <div className="collection-grid">
          {visibleProducts.map((product) => {
            const variants = CatalogService.getVariants(product.id);
            const activeVarId = selectedVariantByProduct[product.id] || product.defaultVariantId || variants[0]?.id;
            const activeVar = variants.find((v) => v.id === activeVarId) || variants[0];
            const standardFinishIds = product.standardFinishes || [product.defaultFinish || 'evergreen-fog'];
            const cardFinishes = standardFinishIds
              .map((fid) => CABINET_FINISHES.find((f) => f.id === fid))
              .filter(Boolean);
            const activeFinishId = selectedFinishByProduct[product.id] || product.defaultFinish || cardFinishes[0]?.id;
            const activeFinish = cardFinishes.find((f) => f.id === activeFinishId) || CABINET_FINISHES[0];

            const isSeries = product.sellingCategory === 'series';
            const displayPrice = isSeries
              ? activeVar?.cabinetOnlyBasePrice || 369
              : activeVar?.basePrice || 799;

            const isRoslin = product.id === 'roslin-series';
            const cardImg =
              activeFinishId === 'deep-blue' && isRoslin
                ? '/assets/gallery/roslin/roslin_lifestyle.jpg'
                : product.cardImage || product.heroImage;

            return (
              <article key={product.id} className="collection-card" data-product-id={product.id}>
                <div
                  className="collection-card-media"
                  onClick={() => onSelectProduct(product.id, activeVar?.id, activeFinishId)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectProduct(product.id, activeVar?.id, activeFinishId);
                    }
                  }}
                  aria-label={`Configure ${product.name} in 3D`}
                >
                  <img
                    src={cardImg}
                    alt={`${product.name} showroom preview`}
                    className="collection-card-img"
                    loading="eager"
                  />
                  <div className="collection-card-badges">
                    <span className={`combo-badge category-tag-pill ${isSeries ? 'is-series' : 'is-combo'}`}>
                      {product.badge || (isSeries ? 'Series · Cabinet Only' : 'Combo')}
                    </span>
                    <span className="collection-3d-pill">
                      <Box size={12} />
                      <span>3D + AR</span>
                    </span>
                  </div>
                </div>

                <div className="collection-card-body">
                  <div className="collection-card-meta-top">
                    <span className="collection-card-brand">{product.brand}</span>
                    {activeVar && (
                      <span className="collection-card-sku">SKU {activeVar.sku}</span>
                    )}
                  </div>

                  <h2 className="collection-card-title">{product.name}</h2>
                  <p className="collection-card-desc">{product.shortDescription}</p>

                  {/* Interactive Size Selector Pills */}
                  <div className="collection-card-control-group">
                    <div className="collection-control-label">
                      <span>Available Widths</span>
                      <strong>
                        {activeVar
                          ? isSeries
                            ? `${activeVar.baseWidthIn}″W × ${activeVar.bodyDepthIn}″D × ${activeVar.heightIn}″H`
                            : `${activeVar.topWidthIn}″W × ${activeVar.depthIn}″D × ${activeVar.heightIn}″H`
                          : ''}
                      </strong>
                    </div>
                    <div className="collection-size-chips">
                      {variants.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          className={`collection-size-btn ${v.id === activeVar?.id ? 'active' : ''}`}
                          onClick={() =>
                            setSelectedVariantByProduct((prev) => ({
                              ...prev,
                              [product.id]: v.id,
                            }))
                          }
                        >
                          {isSeries ? `${v.baseWidthIn}″` : v.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Finish Swatches Preview */}
                  <div className="collection-card-control-group">
                    <div className="collection-control-label">
                      <span>Standard Finishes</span>
                      <strong>{activeFinish?.name}</strong>
                    </div>
                    <div className="collection-swatch-row">
                      {cardFinishes.map((fin) => (
                        <button
                          key={fin.id}
                          type="button"
                          title={fin.name}
                          aria-label={`Select ${fin.name}`}
                          className={`collection-swatch-btn ${fin.id === activeFinishId ? 'active' : ''}`}
                          style={getSwatchBackgroundStyle(fin, fin.finishType === 'wood' ? 'wood' : 'cabinet')}
                          onClick={() =>
                            setSelectedFinishByProduct((prev) => ({
                              ...prev,
                              [product.id]: fin.id,
                            }))
                          }
                        />
                      ))}
                    </div>
                  </div>

                  {/* Key Feature Callout */}
                  {activeVar && (
                    <div className="collection-card-note">
                      <CheckCircle2 size={14} />
                      <span>{activeVar.note}</span>
                    </div>
                  )}

                  {/* Footer Price + Primary Launch CTA */}
                  <div className="collection-card-footer">
                    <div>
                      <div className="collection-price-label">
                        {isSeries ? 'Cabinet Price' : 'Starting Combo'}
                      </div>
                      <div className="collection-price-value">
                        {PricingService.formatCurrency(displayPrice, BRAND_CONFIG.currencySymbol)}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn-primary-cta collection-configure-btn"
                      onClick={() => onSelectProduct(product.id, activeVar?.id, activeFinishId)}
                    >
                      <span>Configure in 3D</span>
                      <ArrowRight size={15} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
