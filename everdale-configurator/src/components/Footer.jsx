import React from 'react';
import { BRAND_CONFIG } from '../catalog/index';

export default function Footer({ activeView = 'collection', onOpenSupport }) {
  const isCollection = activeView === 'collection';

  return (
    <footer
      className={`site-footer ${isCollection ? 'is-collection' : ''}`}
      aria-label="Site support and product information"
    >
      <div className="site-footer-inner">
        <div className="site-footer-brand">
          <strong>{isCollection ? 'Bath vanity collection' : BRAND_CONFIG.brandName}</strong>
          <span>
            Interactive 3D planning showroom. View and experience the product in your browser.
          </span>
        </div>

        <nav className="site-footer-links" aria-label="Support and policy links">
          <button type="button" className="footer-link-btn" onClick={() => onOpenSupport?.('support')}>
            Contact &amp; care
          </button>
          <button type="button" className="footer-link-btn" onClick={() => onOpenSupport?.('delivery')}>
            Delivery &amp; returns
          </button>
          <button type="button" className="footer-link-btn" onClick={() => onOpenSupport?.('warranty')}>
            Warranty
          </button>
          <button type="button" className="footer-link-btn" onClick={() => onOpenSupport?.('privacy')}>
            Privacy &amp; credits
          </button>
        </nav>
      </div>
    </footer>
  );
}
