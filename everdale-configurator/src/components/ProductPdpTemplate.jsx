import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { FileText, ShoppingBag } from 'lucide-react';
import { BRAND_CONFIG, PricingService } from '../catalog/index';
import ShowroomStage from './ShowroomStage';
import ConfigPanel from './ConfigPanel';
import ProductDetailsSections from './ProductDetailsSections';
import PartOptionsEditor from './PartOptionsEditor';
import Footer from './Footer';

/**
 * Reusable PDP Page Template shared by Everdale (Vanity with Top) and
 * St. Paul® Roslin (Cabinet Only Series), preserving the full Showroom 3D,
 * ConfigPanel, Specs/Manuals, BOM Quote, and AI Concierge experience.
 */
export default function ProductPdpTemplate({
  showroomRef,
  product,
  activeVariant,
  config,
  pricing,
  eligibility,
  activeChannel,
  isInStock,
  isSeriesMode,
  isSaved,
  hasUnsavedChanges,
  dayNightMode,
  activeHotspot,
  activeHotspotMeta,
  mobileSheetOptionSummary,
  onSelectHotspot,
  onChangeDayNight,
  onUpdateConfig,
  onResetStandard,
  onPrimaryAction,
  onOpenQuote,
  onToggleSave,
  onOpenShare,
  onOpenAR,
  onOpenSceneSettings,
  onOpenAssistant,
  onOpenSupport,
  onDownloadSpecSheet,
  onDownloadInstallationManual,
  onExportSpecJson,
  onShowToast,
}) {
  return (
    <>
      <main className="pdp-hero-layout" data-product-template={product?.id || 'everdale-vanity'}>
        <ShowroomStage
          ref={showroomRef}
          config={config}
          activeVariant={activeVariant}
          isInStock={isInStock}
          activeHotspot={activeHotspot}
          dayNightMode={dayNightMode}
          onChangeDayNight={onChangeDayNight}
          onSelectHotspot={onSelectHotspot}
          onUpdateConfig={onUpdateConfig}
          onToggleDimensions={() => onUpdateConfig({ showDimensions: !config.showDimensions })}
          onOpenSceneSettings={onOpenSceneSettings}
          onOpenShare={onOpenShare}
          onOpenAR={onOpenAR}
          onOpenAssistant={onOpenAssistant}
          onShowToast={onShowToast}
        />

        <ConfigPanel
          product={product}
          activeVariant={activeVariant}
          config={config}
          pricing={pricing}
          eligibility={eligibility}
          isSaved={isSaved}
          hasUnsavedChanges={hasUnsavedChanges}
          activeHotspot={activeHotspot}
          onSelectHotspot={onSelectHotspot}
          onUpdateConfig={onUpdateConfig}
          onResetStandard={onResetStandard}
          onPrimaryAction={onPrimaryAction}
          onOpenQuote={onOpenQuote}
          onToggleSave={onToggleSave}
          onOpenShare={onOpenShare}
          onOpenSceneSettings={onOpenSceneSettings}
        />
      </main>

      <ProductDetailsSections
        product={product}
        activeVariant={activeVariant}
        config={config}
        pricing={pricing}
        eligibility={eligibility}
        isSaved={isSaved}
        onPrimaryAction={onPrimaryAction}
        onToggleSave={onToggleSave}
        onOpenShare={onOpenShare}
        onDownloadSpecSheet={onDownloadSpecSheet}
        onDownloadInstallationManual={onDownloadInstallationManual}
        onExportSpecJson={onExportSpecJson}
      />

      <Footer activeView="pdp" onOpenSupport={onOpenSupport} />

      {/* Mobile & Tablet Sticky Bottom Action Bar (hidden while bottom sheet is open so Done stays clear) */}
      {!activeHotspot && (
        <div className="mobile-sticky-bar">
          <div>
            <div className="mobile-sticky-meta">
              {isSeriesMode
                ? `${activeVariant.baseWidthIn}″ cabinet only`
                : activeVariant.shortWidthLabel || activeVariant.label}{' '}
              · {isInStock ? 'In Stock' : `Custom · ${eligibility?.leadTimeWeeks || '3–5 wks'}`}
            </div>
            <div className="mobile-sticky-price">
              {PricingService.formatCurrency(pricing.total, BRAND_CONFIG.currencySymbol)}
            </div>
          </div>
          <button
            type="button"
            className="btn-primary-cta"
            style={{ padding: '11px 18px', fontSize: 13.5 }}
            onClick={onPrimaryAction}
          >
            {isInStock && eligibility?.purchaseEligible ? (
              <ShoppingBag size={15} />
            ) : (
              <FileText size={15} />
            )}
            <span>
              {isInStock && eligibility?.purchaseEligible
                ? 'Add to Cart'
                : eligibility?.ctaLabel || activeChannel.ctaLabel}
            </span>
          </button>
        </div>
      )}

      {/* Mobile Bottom Slide-In Option Drawer (<= 1023px) */}
      <AnimatePresence>
        {activeHotspot && activeHotspotMeta && (
          <>
            <motion.div
              key="mobile-sheet-backdrop"
              className="mobile-sheet-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => onSelectHotspot(null)}
            />
            <motion.div
              key={activeHotspot}
              className="hotspot-popover"
              role="dialog"
              aria-modal="true"
              aria-label={activeHotspotMeta.title}
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 330 }}
            >
              <div className="mobile-sheet-handle" aria-hidden="true" />
              <div className="hotspot-popover-head">
                <div style={{ minWidth: 0 }}>
                  <div className="hotspot-popover-title">{activeHotspotMeta.title}</div>
                  <div className="hotspot-popover-sub">
                    {mobileSheetOptionSummary}
                    {eligibility?.isCustomized && activeHotspotMeta.showPricing
                      ? ` · Custom order (${eligibility.leadTimeWeeks})`
                      : ''}
                  </div>
                </div>
                <button
                  type="button"
                  className="sheet-done-btn"
                  onClick={() => onSelectHotspot(null)}
                >
                  Done
                </button>
              </div>
              <div className="hotspot-popover-body">
                <PartOptionsEditor
                  activeHotspot={activeHotspot}
                  config={config}
                  isDouble={activeVariant?.basinCount === 2}
                  isSeries={isSeriesMode}
                  onUpdateConfig={onUpdateConfig}
                />
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
