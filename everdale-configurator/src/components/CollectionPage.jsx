import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Box,
  Check,
  ChevronLeft,
  ChevronRight,
  QrCode,
} from 'lucide-react';
import {
  BRAND_CONFIG,
  CABINET_FINISHES,
  CatalogService,
  PricingService,
} from '../catalog/index';

const HERO_SLIDES = [
  {
    id: 'slide-1',
    src: '/assets/website/hero_bath_01.jpg',
    alt: 'Double slate-blue bathroom vanity with warm round wood mirrors and wall sconces',
  },
  {
    id: 'slide-2',
    src: '/assets/website/hero_bath_02.jpg',
    alt: 'Minimalist warm oak vanity countertop with architectural sink and brushed hardware',
  },
  {
    id: 'slide-3',
    src: '/assets/website/hero_bath_03.jpg',
    alt: 'Floating contemporary white vanity beneath a panoramic illuminated mirror',
  },
  {
    id: 'slide-4',
    src: '/assets/website/hero_bath_04.jpg',
    alt: 'Shaker gray bathroom vanity with Carrara marble top next to a glass walk-in shower',
  },
];

export default function CollectionPage({ onSelectProduct, onOpenScan }) {
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'combo' | 'series'
  const [heroIndex, setHeroIndex] = useState(0);
  const [isCarouselPaused, setIsCarouselPaused] = useState(false);
  const touchStartXRef = useRef(null);

  const products = useMemo(() => CatalogService.getProducts('published'), []);

  // Track user's card-level preview selections (width & finish per product card)
  const [cardSelections, setCardSelections] = useState(() => {
    const initial = {};
    CatalogService.getProducts('published').forEach((p) => {
      initial[p.id] = {
        variantId: p.defaultVariantId || p.variants?.[0]?.id || '31',
        finishId: p.defaultFinish || 'warm-taupe',
      };
    });
    return initial;
  });

  // Auto-advance the hero bath beauty carousel every 5.2s unless hovered, focused, or reduced-motion
  useEffect(() => {
    if (isCarouselPaused || HERO_SLIDES.length <= 1) return undefined;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return undefined;

    const timerId = window.setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5200);

    return () => window.clearInterval(timerId);
  }, [isCarouselPaused, heroIndex]);

  const goToPrevSlide = () => {
    setHeroIndex((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  };

  const goToNextSlide = () => {
    setHeroIndex((prev) => (prev + 1) % HERO_SLIDES.length);
  };

  const handleCarouselKeyDown = (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goToPrevSlide();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      goToNextSlide();
    }
  };

  const handleTouchStart = (event) => {
    touchStartXRef.current = event.touches?.[0]?.clientX ?? null;
  };

  const handleTouchEnd = (event) => {
    if (touchStartXRef.current == null) return;
    const endX = event.changedTouches?.[0]?.clientX;
    if (typeof endX !== 'number') return;
    const deltaX = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(deltaX) < 36) return;
    if (deltaX > 0) {
      goToPrevSlide();
    } else {
      goToNextSlide();
    }
  };

  const filteredProducts = useMemo(() => {
    if (filterMode === 'all') return products;
    return products.filter((p) => (p.sellingCategory || 'combo') === filterMode);
  }, [products, filterMode]);

  const vanityCount = products.filter((p) => (p.sellingCategory || 'combo') === 'combo').length;
  const seriesCount = products.filter((p) => p.sellingCategory === 'series').length;

  const setCardOption = (productId, patch) => {
    setCardSelections((prev) => ({
      ...prev,
      [productId]: {
        ...(prev[productId] || {}),
        ...patch,
      },
    }));
  };

  return (
    <div className="collection-page">
      {/* Split Architectural Hero Banner + Functional Bath Beauty Carousel */}
      <section className="collection-hero" aria-label="Bathroom vanity showroom introduction">
        <div className="collection-hero-split">
          <div className="collection-hero-copy">
            <h1 className="collection-hero-h1">Find the vanity that fits your space.</h1>
            <p className="collection-hero-lead">
              Explore sizes, compare finishes and see the details in 3D. Choose a vanity with a top or a cabinet to pair with your own.
            </p>

            <div className="collection-hero-actions">
              <a href="#collection-catalog" className="btn-primary-cta collection-hero-cta">
                <span>View Collections</span>
                <ArrowRight size={16} />
              </a>
              <button
                type="button"
                className="btn-secondary-pill collection-hero-sku-btn"
                onClick={onOpenScan}
              >
                <QrCode size={15} />
                <span>Find by SKU</span>
              </button>
            </div>

            <div className="collection-feature-strip" aria-label="Showroom highlights">
              <span>Explore in 3D</span>
              <span aria-hidden="true">·</span>
              <span>Compare finishes</span>
              <span aria-hidden="true">·</span>
              <span>Check dimensions</span>
            </div>
          </div>

          <div
            className="collection-hero-carousel"
            role="region"
            aria-roledescription="carousel"
            aria-label="Featured bathroom beauty scenes"
            tabIndex={0}
            onKeyDown={handleCarouselKeyDown}
            onMouseEnter={() => setIsCarouselPaused(true)}
            onMouseLeave={() => setIsCarouselPaused(false)}
            onFocus={() => setIsCarouselPaused(true)}
            onBlur={() => setIsCarouselPaused(false)}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <div className="collection-carousel-track">
              {HERO_SLIDES.map((slide, idx) => {
                const isActive = idx === heroIndex;
                return (
                  <img
                    key={slide.id}
                    src={slide.src}
                    alt={slide.alt}
                    className={`collection-carousel-slide ${isActive ? 'is-active' : ''}`}
                    aria-hidden={!isActive}
                    loading={idx === 0 ? 'eager' : 'lazy'}
                  />
                );
              })}
            </div>

            <div className="collection-carousel-scrim" aria-hidden="true" />

            <div className="collection-carousel-controls" role="group" aria-label="Hero slide controls">
              <button
                type="button"
                className="collection-carousel-arrow"
                onClick={goToPrevSlide}
                aria-label="Previous bath scene"
              >
                <ChevronLeft size={15} />
              </button>

              <div className="collection-carousel-dots" role="tablist" aria-label="Choose a bath scene">
                {HERO_SLIDES.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={idx === heroIndex}
                    aria-label={`Slide ${idx + 1} of ${HERO_SLIDES.length}`}
                    className={`collection-carousel-dot ${idx === heroIndex ? 'is-active' : ''}`}
                    onClick={() => setHeroIndex(idx)}
                  />
                ))}
              </div>

              <button
                type="button"
                className="collection-carousel-arrow"
                onClick={goToNextSlide}
                aria-label="Next bath scene"
              >
                <ChevronRight size={15} />
              </button>
            </div>

            <span className="sr-only" aria-live="polite">
              Slide {heroIndex + 1} of {HERO_SLIDES.length}: {HERO_SLIDES[heroIndex]?.alt}
            </span>
          </div>
        </div>
      </section>

      {/* Product Filter Bar + Collection Grid */}
      <section id="collection-catalog" className="collection-catalog-wrap">
        <div className="collection-toolbar">
          <div className="collection-filter-pills" role="tablist" aria-label="Filter collection by purchase type">
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'all'}
              className={`collection-filter-btn ${filterMode === 'all' ? 'active' : ''}`}
              onClick={() => setFilterMode('all')}
            >
              <span>All vanities</span>
              <span className="collection-count-pill">{products.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'combo'}
              className={`collection-filter-btn ${filterMode === 'combo' ? 'active' : ''}`}
              onClick={() => setFilterMode('combo')}
            >
              <span>Vanity with top</span>
              <span className="collection-count-pill">{vanityCount}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'series'}
              className={`collection-filter-btn ${filterMode === 'series' ? 'active' : ''}`}
              onClick={() => setFilterMode('series')}
            >
              <span>Cabinet only</span>
              <span className="collection-count-pill">{seriesCount}</span>
            </button>
          </div>

          <div className="collection-toolbar-hint">
            <span>Choose a size and finish, then customize in 3D.</span>
          </div>
        </div>

        <div className="collection-grid">
          {filteredProducts.map((product) => {
            const sel = cardSelections[product.id] || {};
            const isSeries = product.sellingCategory === 'series';
            const variants = product.variants || [];
            const activeVar =
              variants.find((v) => v.id === sel.variantId) || variants[0];

            const availableFinishIds =
              activeVar?.availableFinishes ||
              product.standardFinishes ||
              ['warm-taupe', 'matte-white'];

            const activeFinishId = availableFinishIds.includes(sel.finishId)
              ? sel.finishId
              : product.defaultFinish || availableFinishIds[0];
            const activeFinish =
              CABINET_FINISHES.find((f) => f.id === activeFinishId) || CABINET_FINISHES[0];

            const finishSuffixMap = {
              'deep-blue': 'DB',
              'matte-white': 'WH',
              'pearl-gray': 'PG',
            };
            const roslinSuffix = finishSuffixMap[activeFinishId];
            const activeSku =
              isSeries && activeVar?.sku && roslinSuffix
                ? `${activeVar.sku}-${roslinSuffix}`
                : activeVar?.sku || product.masterSku;

            const startingPrice =
              activeVar?.basePrice ?? variants[0]?.basePrice ?? 0;
            const lowestPrice = Math.min(
              ...variants.map((v) => v.basePrice ?? Infinity)
            );
            const isLowestSize = startingPrice <= lowestPrice;

            const cardTypeLabel = isSeries ? 'CABINET ONLY' : 'VANITY WITH TOP';

            return (
              <article key={product.id} className="collection-card">
                <div
                  className={`collection-card-media ${isSeries ? 'is-room' : 'is-studio'}`}
                  onClick={() => onSelectProduct(product.id, activeVar?.id, activeFinishId)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectProduct(product.id, activeVar?.id, activeFinishId);
                    }
                  }}
                  aria-label={`Open ${product.name} in 3D configurator`}
                >
                  <img
                    src={product.cardImage || product.heroImage}
                    alt={product.name}
                    className={`collection-card-img ${isSeries ? 'is-cover' : 'is-contain'}`}
                    loading="lazy"
                  />
                  <div className="collection-card-badges">
                    <span className="collection-type-pill">{cardTypeLabel}</span>
                    <span className="collection-3d-pill">
                      <Box size={12} />
                      <span>View in 3D</span>
                    </span>
                  </div>
                </div>

                <div className="collection-card-body">
                  <div className="collection-card-meta-top">
                    <span className="collection-card-sku">SKU {activeSku}</span>
                  </div>

                  <h2 className="collection-card-title">{product.name}</h2>
                  <p className="collection-card-desc">{product.shortDescription}</p>

                  {/* Size selector */}
                  <div className="collection-card-control-group">
                    <div className="collection-control-label">
                      <span>Choose a width</span>
                      <strong>
                        {isSeries
                          ? `${activeVar?.baseWidthIn}″ W × 21.73″ D × 34.02″ H cabinet`
                          : `${activeVar?.topWidthIn}″ overall width · ${activeVar?.baseWidthIn}″ cabinet`}
                      </strong>
                    </div>
                    <div className="collection-size-chips">
                      {variants.map((v) => {
                        const label = isSeries
                          ? `${v.baseWidthIn}″`
                          : `${v.topWidthIn}″`;
                        const active = v.id === activeVar?.id;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            className={`collection-size-btn ${active ? 'active' : ''}`}
                            onClick={() => setCardOption(product.id, { variantId: v.id })}
                            aria-pressed={active}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Finish swatches */}
                  <div className="collection-card-control-group">
                    <div className="collection-control-label">
                      <span>Choose a finish</span>
                      <strong>{activeFinish?.name}</strong>
                    </div>
                    <div className="collection-swatch-row">
                      {availableFinishIds.map((fId) => {
                        const f = CABINET_FINISHES.find((item) => item.id === fId);
                        if (!f) return null;
                        const active = fId === activeFinishId;
                        const isLightSwatch =
                          fId === 'matte-white' ||
                          fId === 'pearl-gray' ||
                          fId === 'light-gray' ||
                          fId === 'warm-beige';
                        return (
                          <button
                            key={fId}
                            type="button"
                            className={`collection-swatch-btn ${active ? 'active' : ''} ${isLightSwatch ? 'is-light' : ''}`}
                            style={{ backgroundColor: f.hex || f.swatchHex }}
                            onClick={() => setCardOption(product.id, { finishId: fId })}
                            title={f.name}
                            aria-label={`Preview ${f.name} finish`}
                            aria-pressed={active}
                          >
                            {active && (
                              <Check
                                size={13}
                                strokeWidth={3}
                                color={isLightSwatch ? '#1b3b2b' : '#ffffff'}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="collection-card-footer">
                    <div className="collection-price-col">
                      <span className="collection-price-label">
                        {isLowestSize
                          ? `From ${PricingService.formatCurrency(startingPrice, BRAND_CONFIG.currencySymbol)}`
                          : 'Selected width'}
                      </span>
                      <div className="collection-price-value">
                        {PricingService.formatCurrency(startingPrice, BRAND_CONFIG.currencySymbol)}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn-primary-cta collection-configure-btn"
                      onClick={() => onSelectProduct(product.id, activeVar?.id, activeFinishId)}
                    >
                      <span>View Product</span>
                      <ArrowRight size={15} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
