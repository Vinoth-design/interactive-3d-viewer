import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Box,
  Check,
  CheckCircle2,
  Info,
  QrCode,
} from 'lucide-react';
import {
  BRAND_CONFIG,
  CABINET_FINISHES,
  CatalogService,
  PricingService,
} from '../catalog/index';
import { getSwatchBackgroundStyle } from './SwatchPreview';

const FILTER_TABS = [
  { id: 'all', label: 'All vanities' },
  { id: 'combo', label: 'Vanity with top' },
  { id: 'series', label: 'Cabinet only' },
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

  const handleExploreClick = () => {
    const el = document.getElementById('collection-catalog');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <main className="collection-page" aria-label="Bathroom vanities">
      {/* Concise Intro Banner */}
      <section className="collection-hero">
        <div className="collection-hero-inner">
          <div className="collection-hero-text">
            <span className="section-kicker">Bathroom vanities</span>
            <h1 className="collection-hero-h1">
              Find the vanity that fits your space.
            </h1>
            <p className="collection-hero-lead">
              Explore sizes, compare finishes and see the details in 3D. Choose a vanity with a top or a cabinet to pair with your own.
            </p>
            <div className="collection-hero-actions">
              <button
                type="button"
                className="btn-primary-cta"
                onClick={handleExploreClick}
              >
                <span>Explore vanities</span>
                <ArrowRight size={15} />
              </button>
              <button
                type="button"
                className="header-outline-btn collection-sku-secondary"
                onClick={onOpenScan}
              >
                <QrCode size={15} />
                <span>Find by SKU</span>
              </button>
            </div>
            <div className="collection-feature-strip" aria-label="Key capabilities">
              <span>Explore in 3D</span>
              <span aria-hidden="true">·</span>
              <span>Compare finishes</span>
              <span aria-hidden="true">·</span>
              <span>Check dimensions</span>
            </div>
          </div>
        </div>
      </section>

      {/* Catalog Grid */}
      <section id="collection-catalog" className="collection-catalog-wrap">
        <div className="collection-toolbar">
          <div className="collection-filter-pills" role="tablist" aria-label="Filter vanities by type">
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
          <p className="collection-toolbar-hint">
            Choose a size and finish, then customize in 3D.
          </p>
        </div>

        <div className="collection-grid">
          {visibleProducts.map((product) => {
            const variants = CatalogService.getVariants(product.id);
            const hasExplicitSize = Boolean(selectedVariantByProduct[product.id]);
            const activeVarId = selectedVariantByProduct[product.id] || product.defaultVariantId || variants[0]?.id;
            const activeVar = variants.find((v) => v.id === activeVarId) || variants[0];
            const standardFinishIds = product.standardFinishes || [product.defaultFinish || 'evergreen-fog'];
            const cardFinishes = standardFinishIds
              .map((fid) => CABINET_FINISHES.find((f) => f.id === fid))
              .filter(Boolean);
            const activeFinishId = selectedFinishByProduct[product.id] || product.defaultFinish || cardFinishes[0]?.id;
            const activeFinish = cardFinishes.find((f) => f.id === activeFinishId) || CABINET_FINISHES[0];

            const isSeries = product.sellingCategory === 'series';
            const isRoslin = product.id === 'roslin-series';
            const lowestPrice = Math.min(
              ...variants.map((v) => (isSeries ? v.cabinetOnlyBasePrice : v.basePrice))
            );
            const selectedPrice = isSeries
              ? activeVar?.cabinetOnlyBasePrice || lowestPrice
              : activeVar?.basePrice || lowestPrice;

            const cardImg =
              activeFinishId === 'deep-blue' && isRoslin
                ? '/assets/gallery/roslin/roslin_lifestyle.jpg'
                : product.cardImage || product.heroImage;

            const inclusionLine = isSeries
              ? 'Cabinet only. Top, faucet and mirror are not included.'
              : 'Vanity and top included. Check your selected options for fixtures and accessories.';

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
                  aria-label={`View ${product.name} in 3D`}
                >
                  <img
                    src={cardImg}
                    alt={`${product.name} preview`}
                    className="collection-card-img"
                    loading="eager"
                  />
                  <div className="collection-card-badges">
                    <span className={`combo-badge category-tag-pill ${isSeries ? 'is-series' : 'is-combo'}`}>
                      {isSeries ? 'Cabinet only' : 'Vanity with top'}
                    </span>
                    <span className="collection-3d-pill">
                      <Box size={12} />
                      <span>View in 3D</span>
                    </span>
                  </div>
                  {isRoslin && (
                    <div className="collection-card-img-caption">
                      Styled with accessories for inspiration.
                    </div>
                  )}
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

                  {/* Size selector */}
                  <div className="collection-card-control-group">
                    <div className="collection-control-label">
                      <span>Choose a width</span>
                      <strong>
                        {activeVar
                          ? isSeries
                            ? `${activeVar.baseWidthIn}″ W × ${activeVar.bodyDepthIn}″ D × ${activeVar.heightIn}″ H cabinet`
                            : `${activeVar.note}`
                          : ''}
                      </strong>
                    </div>
                    <div className="collection-size-chips" role="radiogroup" aria-label={`Choose a width for ${product.name}`}>
                      {variants.map((v) => {
                        const checked = v.id === activeVar?.id;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            role="radio"
                            aria-checked={checked}
                            className={`collection-size-btn ${checked ? 'active' : ''}`}
                            onClick={() =>
                              setSelectedVariantByProduct((prev) => ({
                                ...prev,
                                [product.id]: v.id,
                              }))
                            }
                          >
                            {isSeries ? `${v.baseWidthIn}″` : v.shortWidthLabel || v.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Finish Swatches */}
                  <div className="collection-card-control-group">
                    <div className="collection-control-label">
                      <span>Choose a finish</span>
                      <strong>{activeFinish?.name}</strong>
                    </div>
                    <div className="collection-swatch-row" role="radiogroup" aria-label={`Choose a finish for ${product.name}`}>
                      {cardFinishes.map((fin) => {
                        const checked = fin.id === activeFinishId;
                        const isDark = fin.id === 'midnight-blue' || fin.id === 'deep-blue';
                        return (
                          <button
                            key={fin.id}
                            type="button"
                            role="radio"
                            aria-checked={checked}
                            title={fin.name}
                            aria-label={fin.name}
                            className={`collection-swatch-btn ${checked ? 'active' : ''}`}
                            style={getSwatchBackgroundStyle(fin, fin.finishType === 'wood' ? 'wood' : 'cabinet')}
                            onClick={() =>
                              setSelectedFinishByProduct((prev) => ({
                                ...prev,
                                [product.id]: fin.id,
                              }))
                            }
                          >
                            {checked && <Check size={12} color={isDark ? '#ffffff' : '#171c19'} strokeWidth={3} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Inclusion Callout */}
                  <div className={`collection-card-note ${isSeries ? 'is-cabinet-only' : ''}`}>
                    {isSeries ? <Info size={14} /> : <CheckCircle2 size={14} />}
                    <span>{inclusionLine}</span>
                  </div>

                  {/* Footer Price + Primary Launch CTA */}
                  <div className="collection-card-footer">
                    <div>
                      <div className="collection-price-label">
                        {hasExplicitSize
                          ? `Selected size (${isSeries ? `${activeVar?.baseWidthIn}″ cabinet` : `${activeVar?.topWidthIn}″ overall`})`
                          : isSeries
                            ? `From ${PricingService.formatCurrency(lowestPrice, BRAND_CONFIG.currencySymbol)} — cabinet only`
                            : `From ${PricingService.formatCurrency(lowestPrice, BRAND_CONFIG.currencySymbol)} — vanity and top`}
                      </div>
                      <div className="collection-price-value">
                        {PricingService.formatCurrency(
                          hasExplicitSize ? selectedPrice : lowestPrice,
                          BRAND_CONFIG.currencySymbol
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn-primary-cta collection-configure-btn"
                      onClick={() => onSelectProduct(product.id, activeVar?.id, activeFinishId)}
                    >
                      <span>Customize in 3D</span>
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
