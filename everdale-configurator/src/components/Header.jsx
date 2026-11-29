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
  cartCount = 0,
  savedCount = 0,
  onOpenCollection,
  onOpenCart,
  onOpenSaved,
  onOpenHelp,
  onOpenScan,
}) {
  const product = CatalogService.getProduct(config?.product || 'everdale-vanity');
  const variant = activeVariant || CatalogService.getVariant(config?.width || '31', product?.id);
  const isSeries = (product?.sellingCategory || config?.purchaseMode) === 'series';

  const dynamicTitle =
    activeView === 'collection'
      ? 'Bathroom vanities'
      : variant?.name || product?.name || 'Everdale Vanity with Top';

  return (
    <header className="app-header">
      <div className="header-left">
        <button
          type="button"
          className={`header-nav-pill ${activeView === 'collection' ? 'active' : ''}`}
          onClick={onOpenCollection}
          title="Browse bathroom vanities"
          aria-label="Vanities collection"
        >
          {activeView === 'pdp' ? <ArrowLeft size={14} /> : <LayoutGrid size={14} />}
          <span>Vanities</span>
        </button>

        <div className="header-brand-lockup header-hide-mobile">
          <span className="header-brand-mark">{BRAND_CONFIG.brandName}</span>
          {activeView === 'pdp' && (
            <>
              <span className="header-series-divider">·</span>
              <span className="header-series-label">
                {isSeries ? 'Cabinet only' : 'Vanity with top'}
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          className="header-outline-btn header-sku-trigger"
          onClick={onOpenScan}
          title="Find a vanity by SKU or width"
          aria-label="Find by SKU"
        >
          <QrCode size={14} />
          <span className="sku-btn-desktop">Find by SKU</span>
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
        <button
          type="button"
          className="header-outline-btn"
          onClick={onOpenSaved}
          aria-label={`Saved designs (${savedCount})`}
          title="Saved designs"
        >
          <Bookmark size={15} />
          <span className="header-hide-mobile">Saved designs</span>
          {savedCount > 0 && <span className="cart-badge-pill">{savedCount}</span>}
        </button>

        <button
          type="button"
          className="header-outline-btn"
          onClick={onOpenCart}
          aria-label={`Your project (${cartCount})`}
          title="Your project"
        >
          <ShoppingBag size={15} />
          <span className="header-hide-mobile">Project bag</span>
          {cartCount > 0 && <span className="cart-badge-pill">{cartCount}</span>}
        </button>

        <button
          type="button"
          className="header-link-btn"
          onClick={onOpenHelp}
          aria-label="Help"
          title="Help"
        >
          <HelpCircle size={16} />
          <span className="header-hide-mobile">Help</span>
        </button>
      </div>
    </header>
  );
}
