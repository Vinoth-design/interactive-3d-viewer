import React from 'react';
import {
  ArrowLeft,
  Bookmark,
  HelpCircle,
  QrCode,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { BRAND_CONFIG, CatalogService, formatVariantSku } from '../catalog/index';

export default function Header({
  activeView = 'collection',
  config,
  activeVariant,
  cartCount = 0,
  savedCount = 0,
  onOpenCollection,
  onOpenCart,
  onOpenSaved,
  onOpenAssistant,
  onOpenHelp,
  onOpenScan,
}) {
  const product = CatalogService.getProduct(config?.product || 'everdale-vanity');
  const variant = activeVariant || CatalogService.getVariant(config?.width || '31', product?.id);
  const isSeries = (product?.sellingCategory || config?.purchaseMode) === 'series';

  if (activeView === 'collection') {
    return (
      <header className="app-header is-collection">
        <div className="header-left">
          <button
            type="button"
            className="collection-brand-wordmark"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Bath Vanity Collection"
          >
            Bath Vanity Collection
          </button>

          <button
            type="button"
            className="header-outline-btn collection-header-sku-btn"
            onClick={onOpenScan}
            title="Find a vanity by SKU or width"
            aria-label="Find by SKU"
          >
            <QrCode size={14} />
            <span>Find by SKU</span>
          </button>
        </div>

        <div className="header-right collection-header-actions">
          {savedCount > 0 && (
            <button
              type="button"
              className="header-outline-btn collection-saved-btn"
              onClick={onOpenSaved}
              aria-label={`Saved designs (${savedCount})`}
              title="Saved designs"
            >
              <Bookmark size={14} />
              <span className="header-hide-mobile">Saved</span>
              <span className="cart-badge-pill">{savedCount}</span>
            </button>
          )}

          <button
            type="button"
            className="header-outline-btn collection-cart-btn"
            onClick={onOpenCart}
            aria-label={`My Cart (${cartCount})`}
            title="My Cart"
          >
            <ShoppingBag size={14} />
            <span>My Cart</span>
            {cartCount > 0 && <span className="cart-badge-pill">{cartCount}</span>}
          </button>

          <button
            type="button"
            className="header-link-btn collection-help-btn"
            onClick={onOpenHelp}
            aria-label="Help"
            title="Help"
          >
            <HelpCircle size={15} />
            <span>Help</span>
          </button>
        </div>
      </header>
    );
  }

  const dynamicTitle = variant?.name || product?.name || 'Everdale Vanity with Top';
  const displaySku = formatVariantSku(product, variant, config?.finish);

  return (
    <header className="app-header is-pdp">
      <div className="header-left header-pdp-left">
        <button
          type="button"
          className="header-nav-pill"
          onClick={onOpenCollection}
          title="Back to all collections"
          aria-label="All Collections"
        >
          <ArrowLeft size={14} />
          <span>
            <span className="pdp-back-prefix">All </span>Collections
          </span>
        </button>

        <div className="header-pdp-meta">
          <span className="header-title header-pdp-title">{dynamicTitle}</span>
          {displaySku && <span className="header-sku-pill">SKU {displaySku}</span>}
        </div>
      </div>

      <div className="header-right header-pdp-right">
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

        {savedCount > 0 && (
          <button
            type="button"
            className="header-outline-btn header-pdp-saved-btn"
            onClick={onOpenSaved}
            aria-label={`Saved designs (${savedCount})`}
            title="Saved designs"
          >
            <Bookmark size={14} />
            <span className="cart-badge-pill">{savedCount}</span>
          </button>
        )}

        {onOpenAssistant && (
          <button
            type="button"
            className="header-ai-btn"
            onClick={onOpenAssistant}
            aria-label="Open AI Design Concierge"
          >
            <Sparkles size={14} />
            <span>AI Concierge</span>
          </button>
        )}

        <button
          type="button"
          className="header-outline-btn header-pdp-cart-btn"
          onClick={onOpenCart}
          aria-label={`View Cart (${cartCount})`}
          title="View Cart"
        >
          <ShoppingBag size={14} />
          <span className="header-cart-label">
            <span className="header-cart-prefix">View </span>Cart
          </span>
          {cartCount > 0 && <span className="cart-badge-pill">{cartCount}</span>}
        </button>

        <button
          type="button"
          className="header-link-btn"
          onClick={onOpenHelp}
          aria-label="Help"
          title="Help"
        >
          <HelpCircle size={15} />
          <span className="header-hide-mobile">Help</span>
        </button>
      </div>
    </header>
  );
}
