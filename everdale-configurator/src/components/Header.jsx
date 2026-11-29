import React from 'react';
import {
  ArrowLeft,
  Bookmark,
  HelpCircle,
  LayoutGrid,
  QrCode,
  ShoppingBag,
} from 'lucide-react';
import { BRAND_CONFIG, CatalogService } from '../catalog/index';

export default function Header({
  activeView = 'collection',
  config,
  activeVariant,
  cartCount,
  isSaved,
  onOpenCollection,
  onOpenCart,
  onOpenHelp,
  onOpenScan,
  onToggleSave,
}) {
  const product = CatalogService.getProduct(config?.product || 'everdale-vanity');
  const variant = activeVariant || CatalogService.getVariant(config?.width || '31', product?.id);
  const isSeries = (product?.sellingCategory || config?.purchaseMode) === 'series';
  const isRoslin = product?.id === 'roslin-series';
  const shortBrand = isRoslin ? 'St. Paul® Roslin' : 'Everdale';

  const dynamicTitle =
    activeView === 'collection'
      ? 'Vanity Collection'
      : variant
        ? isSeries
          ? `${shortBrand} ${variant.baseWidthIn}″ Cabinet Series`
          : `${shortBrand} ${variant.label} ${variant.basinCount === 2 ? 'Double' : 'Single'} Vanity`
        : product?.name || 'Everdale Bathroom Vanity';

  return (
    <header className="app-header">
      <div className="header-left">
        <button
          type="button"
          className={`header-nav-pill ${activeView === 'collection' ? 'active' : ''}`}
          onClick={onOpenCollection}
          title="Browse all vanity collections"
          aria-label="Browse all vanity collections"
        >
          {activeView === 'pdp' ? <ArrowLeft size={14} /> : <LayoutGrid size={14} />}
          <span>Collection</span>
        </button>

        <div className="header-brand-lockup header-hide-mobile">
          <span className="header-brand-mark">{BRAND_CONFIG.brandName}</span>
          {activeView === 'pdp' && (
            <>
              <span className="header-series-divider">·</span>
              <span className="header-series-label">
                {isSeries ? 'Series' : 'Combo'}
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          className="header-outline-btn header-sku-trigger"
          onClick={onOpenScan}
          title="Load variant configuration by showroom SKU"
          aria-label="Lookup showroom SKU"
        >
          <QrCode size={14} />
          <span className="sku-btn-desktop">SKU Lookup</span>
          <span className="sku-btn-mobile">SKU</span>
        </button>
      </div>

      <div className="header-center">
        <span className="header-title">{dynamicTitle}</span>
        {activeView === 'pdp' && variant && (
          <span className="header-sku-pill">SKU {variant.sku}</span>
        )}
      </div>

      <div className="header-right">
        {activeView === 'pdp' && (
          <button
            type="button"
            className={`header-link-btn header-hide-mobile ${isSaved ? 'saved-active' : ''}`}
            onClick={onToggleSave}
            aria-pressed={isSaved}
            title={isSaved ? 'Configuration saved' : 'Save configuration'}
          >
            <Bookmark size={15} fill={isSaved ? 'currentColor' : 'none'} />
            <span>{isSaved ? 'Saved' : 'Save'}</span>
          </button>
        )}

        <button
          type="button"
          className="header-outline-btn"
          onClick={onOpenCart}
          aria-label="Open project bag and quote summary"
        >
          <ShoppingBag size={15} />
          <span className="header-hide-mobile">Bag</span>
          {cartCount > 0 && <span className="cart-badge-pill">{cartCount}</span>}
        </button>

        <button
          type="button"
          className="header-link-btn"
          onClick={onOpenHelp}
          aria-label="Viewer guide and controls"
        >
          <HelpCircle size={16} />
          <span className="header-hide-mobile">Guide</span>
        </button>
      </div>
    </header>
  );
}
