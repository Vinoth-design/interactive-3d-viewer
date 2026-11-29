import React from 'react';
import { BRAND_CONFIG } from '../catalog/index';

export default function Footer({ onOpenSupport }) {
  return (
    <footer className="site-footer" aria-label="Site support and product information">
      <div className="site-footer-inner">
        <div className="site-footer-brand">
          <strong>{BRAND_CONFIG.brandName}</strong>
          <span>
            Interactive 3D planning showroom. Configurations and project lists are saved in this browser.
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
