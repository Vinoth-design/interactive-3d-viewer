import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Loader2,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import {
  BRAND_CONFIG,
  CABINET_FINISHES,
  CHANNELS,
  COUNTERTOP_FINISHES,
  FAUCET_OPTIONS,
  HARDWARE_FINISHES,
  MIRROR_OPTIONS,
  PRODUCT_BASE,
  WIDTH_OPTIONS,
  calculatePricing,
} from '../config/productConfig';

const pricingModules = import.meta.glob('../config/pricingEngine.js', { eager: true });
const pdfModules = import.meta.glob('../utils/quotePdfGenerator.js', { eager: true });

function formatMoney(value) {
  return `${BRAND_CONFIG.currencySymbol}${Number(value || 0).toFixed(2)}`;
}

function buildFallbackQuoteBom(config) {
  const base = calculatePricing(config);
  const widthOpt = WIDTH_OPTIONS.find((w) => w.id === config.width) || WIDTH_OPTIONS[1];
  const finish = CABINET_FINISHES.find((f) => f.id === config.finish) || CABINET_FINISHES[0];
  const hardware = HARDWARE_FINISHES.find((h) => h.id === config.hardware) || HARDWARE_FINISHES[0];
  const countertop =
    COUNTERTOP_FINISHES.find((c) => c.id === config.countertop) || COUNTERTOP_FINISHES[0];
  const faucet = FAUCET_OPTIONS.find((f) => f.id === config.faucet) || FAUCET_OPTIONS[0];
  const mirror = MIRROR_OPTIONS.find((m) => m.id === config.mirror) || MIRROR_OPTIONS[0];
  const channel = CHANNELS.find((c) => c.id === config.tab) || CHANNELS[0];

  const lineItems = (base.breakdown || []).map((item, idx) => ({
    id: `line-${idx}`,
    sku: `${widthOpt.sku}-${idx + 1}`,
    name: item.label,
    description: '',
    qty: 1,
    unitPrice: item.amount,
    total: item.amount,
    included: item.amount === 0,
  }));

  const isInStock = config.tab === 'in-stock';
  const netSubtotal = base.afterRebate;
  const estimatedShipping = netSubtotal >= 900 ? 0 : 79;
  const estimatedTax = +(netSubtotal * 0.0825).toFixed(2);
  const grandTotal = +(netSubtotal + estimatedShipping + estimatedTax).toFixed(2);
  const depositToday = isInStock ? grandTotal : +(grandTotal * 0.5).toFixed(2);
  const balanceDue = +(grandTotal - depositToday).toFixed(2);

  return {
    lineItems,
    subtotal: base.subtotal,
    rebateAmount: base.rebateValue,
    afterRebate: base.afterRebate,
    depositToday,
    balanceDue,
    estimatedShipping,
    estimatedTax,
    grandTotal,
    leadTime: channel.leadTime,
    skuSummary: `${widthOpt.sku}-${finish.code.replace(/\s+/g, '')}`,
    dimensions: {
      formattedImperial: `${widthOpt.topWidthIn}″W × ${PRODUCT_BASE.dimensions.depthIn}″D × ${PRODUCT_BASE.dimensions.heightIn}″H${
        config.backsplash === 'included' ? ' (+4″ backsplash)' : ''
      }`,
    },
    channel: {
      id: channel.id,
      label: channel.label,
      depositNote: channel.depositNote,
    },
  };
}

export default function QuoteSummaryDrawer({
  config,
  shareUrl,
  cartItems = [],
  onRemoveCartItem,
  onClearCart,
  onCaptureSnapshot,
  onClose,
  onShowToast,
}) {
  const [snapshotUrl, setSnapshotUrl] = useState(null);
  const [projectName, setProjectName] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [savedQuote, setSavedQuote] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Capture live 3D snapshot when drawer opens
  useEffect(() => {
    if (onCaptureSnapshot) {
      try {
        const dataUrl = onCaptureSnapshot();
        if (dataUrl) setSnapshotUrl(dataUrl);
      } catch {
        // Ignore if renderer not ready
      }
    }
  }, [onCaptureSnapshot]);

  const quoteBom = useMemo(() => {
    const engineMod = Object.values(pricingModules)[0];
    if (engineMod && typeof engineMod.calculateQuote === 'function') {
      return engineMod.calculateQuote(config);
    }
    return buildFallbackQuoteBom(config);
  }, [config]);

  const activeChannel = CHANNELS.find((c) => c.id === config.tab) || CHANNELS[0];
  const activeWidth = WIDTH_OPTIONS.find((w) => w.id === config.width) || WIDTH_OPTIONS[1];

  const quoteShareUrl = useMemo(() => {
    if (savedQuote?.shareUrl) return savedQuote.shareUrl;
    if (savedQuote?.id) {
      try {
        const url = new URL(shareUrl);
        url.searchParams.set('quoteId', savedQuote.id);
        return url.toString();
      } catch {
        return shareUrl;
      }
    }
    return shareUrl;
  }, [savedQuote, shareUrl]);

  const handleSaveQuote = async (e) => {
    e?.preventDefault?.();
    if (isSaving) return;
    setIsSaving(true);

    try {
      const res = await fetch('/api/quotes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config,
          customer: {
            name: customerName.trim() || undefined,
            email: customerEmail.trim() || undefined,
            projectName: projectName.trim() || undefined,
          },
          shareUrl,
          snapshotDataUrl: snapshotUrl || undefined,
        }),
      });

      if (!res.ok) {
        throw new Error(`Quote API returned ${res.status}`);
      }

      const data = await res.json();
      const quoteObj = data.quote || data;
      setSavedQuote(quoteObj);
      onShowToast?.(`Quote ${quoteObj.id || 'saved'} created`);
    } catch {
      onShowToast?.('Could not reach Quote API — verify server on port 3001');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyQuoteLink = async () => {
    try {
      await navigator.clipboard.writeText(quoteShareUrl);
      setCopiedLink(true);
      onShowToast?.('Quote link copied to clipboard');
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      onShowToast?.('Unable to copy automatically');
    }
  };

  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    try {
      let currentSnap = snapshotUrl;
      if (!currentSnap && onCaptureSnapshot) {
        currentSnap = onCaptureSnapshot();
        setSnapshotUrl(currentSnap);
      }

      const pdfMod = Object.values(pdfModules)[0];
      const generatorFn = pdfMod?.generateQuotePdf || pdfMod?.default;

      if (typeof generatorFn !== 'function') {
        onShowToast?.('PDF generator module is not loaded yet');
        return;
      }

      generatorFn({
        quoteId: savedQuote?.id || `EVD-2026-DRAFT`,
        createdAt: savedQuote?.createdAt || new Date().toISOString(),
        config,
        quote: quoteBom,
        snapshotDataUrl: currentSnap,
        shareUrl: quoteShareUrl,
        customer: {
          name: customerName.trim() || undefined,
          email: customerEmail.trim() || undefined,
          projectName: projectName.trim() || undefined,
        },
        autoSave: true,
      });

      onShowToast?.('Branded PDF Quote downloaded');
    } catch {
      onShowToast?.('Failed to generate PDF quote');
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <motion.div
      className="drawer-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.aside
        className="glass-drawer-panel"
        aria-label="Live Quote Summary and BOM"
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', stiffness: 340, damping: 32 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-header-glass">
          <div>
            <div className="modal-title">
              <FileText size={17} color="#2a4035" />
              <span>Live Quote &amp; Specification</span>
            </div>
            <div className="drawer-subtitle">
              Everdale {activeWidth.label} · {activeChannel.label} · SKU {activeWidth.sku}
            </div>
          </div>

          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close Quote Summary"
          >
            <X size={16} />
          </button>
        </div>

        <div className="drawer-content">
          {/* Live 3D Snapshot Preview */}
          <div className="quote-snapshot-card">
            {snapshotUrl ? (
              <img
                src={snapshotUrl}
                alt="Live 3D Everdale Vanity Snapshot"
                className="quote-snapshot-img"
              />
            ) : (
              <div
                style={{
                  height: 110,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                }}
              >
                3D Showroom Preview Ready
              </div>
            )}
            <div className="quote-snapshot-caption">
              <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                {quoteBom.dimensions?.formattedImperial || `${activeWidth.topWidthIn}″W × 19″D`}
              </span>
              <span className="combo-badge" style={{ padding: '3px 9px', fontSize: 10 }}>
                {activeChannel.label}
              </span>
            </div>
          </div>

          {/* Itemized BOM Breakdown */}
          <div className="quote-bom-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <strong style={{ fontSize: 13 }}>Itemized Bill of Materials</strong>
              <span className="quote-bom-sku">{quoteBom.skuSummary}</span>
            </div>

            <div>
              {(quoteBom.lineItems || []).map((item, index) => {
                const lineAmount = item.total ?? item.lineTotal ?? item.amount ?? item.price ?? 0;
                return (
                  <div key={`${item.sku || 'line'}-${index}`} className="quote-bom-row">
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        {item.name || item.label}
                      </span>
                      {(item.sku || item.description) && (
                        <span className="quote-bom-sku">
                          {item.sku ? `SKU ${item.sku}` : ''}
                          {item.qty > 1 ? ` × ${item.qty}` : ''}
                          {item.description ? ` · ${item.description}` : ''}
                        </span>
                      )}
                    </div>
                    <strong
                      style={{
                        color: item.included ? 'var(--accent-green)' : 'var(--text-primary)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {item.included ? 'Included' : formatMoney(lineAmount)}
                    </strong>
                  </div>
                );
              })}
            </div>

            <div className="quote-totals-grid">
              <div className="quote-total-line">
                <span>Configured Subtotal</span>
                <span>{formatMoney(quoteBom.subtotal)}</span>
              </div>
              {quoteBom.rebateAmount > 0 && (
                <div className="quote-total-line" style={{ color: 'var(--accent-green)', fontWeight: 600 }}>
                  <span>{BRAND_CONFIG.rebateLabel}</span>
                  <span>-{formatMoney(quoteBom.rebateAmount)}</span>
                </div>
              )}
              <div className="quote-total-line">
                <span>Estimated Shipping</span>
                <span>
                  {quoteBom.estimatedShipping === 0
                    ? 'FREE'
                    : formatMoney(quoteBom.estimatedShipping)}
                </span>
              </div>
              <div className="quote-total-line">
                <span>Estimated Tax</span>
                <span>{formatMoney(quoteBom.estimatedTax)}</span>
              </div>
              <div className="quote-total-line grand">
                <span>Estimated Grand Total</span>
                <span>{formatMoney(quoteBom.grandTotal)}</span>
              </div>
              {quoteBom.balanceDue > 0 && (
                <div className="quote-total-line" style={{ fontSize: 11.5, color: 'var(--brand)', fontWeight: 600 }}>
                  <span>Deposit Due Today</span>
                  <span>
                    {formatMoney(quoteBom.depositToday)} (Balance: {formatMoney(quoteBom.balanceDue)})
                  </span>
                </div>
              )}
            </div>

            {quoteBom.leadTime && (
              <div className="quote-banner" style={{ marginTop: 4, fontSize: 11.5 }}>
                <strong>Lead Time:</strong> {quoteBom.leadTime}
              </div>
            )}
          </div>

          {/* Saved Quote Confirmation Banner */}
          {savedQuote && (
            <div className="saved-quote-banner">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 13,
                    fontWeight: 700,
                    color: 'var(--accent-green)',
                  }}
                >
                  <CheckCircle2 size={16} />
                  <span>Quote Saved: {savedQuote.id}</span>
                </span>
                <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Valid 30 days</span>
              </div>

              <div
                style={{
                  background: '#ffffff',
                  border: '1px solid rgba(22, 121, 76, 0.2)',
                  borderRadius: 8,
                  padding: '7px 10px',
                  fontSize: 11,
                  fontFamily: 'monospace',
                  wordBreak: 'break-all',
                }}
              >
                {quoteShareUrl}
              </div>

              <button
                type="button"
                className="btn-secondary-cta"
                style={{ padding: '8px 12px', fontSize: 12 }}
                onClick={handleCopyQuoteLink}
              >
                {copiedLink ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedLink ? 'Share Link Copied!' : 'Copy Shareable Quote Link'}</span>
              </button>
            </div>
          )}

          {/* Optional Customer / Project Info to Persist Quote */}
          <form id="save-quote-form" className="quote-form-grid" onSubmit={handleSaveQuote}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
              Save Persistent Quote (Optional Details)
            </div>
            <input
              type="text"
              className="quote-input"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="Project name (e.g., Master Bath Remodel)"
              aria-label="Project name"
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input
                type="text"
                className="quote-input"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Customer name"
                aria-label="Customer name"
              />
              <input
                type="email"
                className="quote-input"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="Email address"
                aria-label="Email address"
              />
            </div>
          </form>

          {/* Saved Cart Items Section (if user added configurations to cart) */}
          {cartItems.length > 0 && (
            <div className="quote-bom-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700 }}>
                  <ShoppingBag size={14} />
                  <span>Saved Cart Items ({cartItems.length})</span>
                </span>
                {onClearCart && (
                  <button
                    type="button"
                    className="header-link-btn"
                    style={{ padding: '2px 8px', fontSize: 11 }}
                    onClick={onClearCart}
                  >
                    Clear
                  </button>
                )}
              </div>
              {cartItems.map((item) => (
                <div key={item.id} className="quote-bom-row">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <strong style={{ fontSize: 12 }}>{item.title}</strong>
                    <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{item.summary}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <strong style={{ fontSize: 12.5, color: 'var(--brand)' }}>
                      {formatMoney(item.total)}
                    </strong>
                    {onRemoveCartItem && (
                      <button
                        type="button"
                        className="modal-close-btn"
                        style={{ width: 24, height: 24 }}
                        onClick={() => onRemoveCartItem(item.id)}
                        aria-label="Remove saved cart item"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="drawer-footer">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button
              type="submit"
              form="save-quote-form"
              className="btn-secondary-cta"
              disabled={isSaving}
            >
              {isSaving ? (
                <Loader2 size={15} style={{ animation: 'spin 0.8s linear infinite' }} />
              ) : (
                <FileText size={15} />
              )}
              <span>{savedQuote ? 'Update Quote' : 'Save Quote ID'}</span>
            </button>

            <button
              type="button"
              className="btn-primary-cta"
              style={{ padding: '12px 14px', fontSize: 13 }}
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
            >
              {isExportingPdf ? (
                <Loader2 size={15} style={{ animation: 'spin 0.8s linear infinite' }} />
              ) : (
                <Download size={15} />
              )}
              <span>Download PDF Quote</span>
            </button>
          </div>
        </div>
      </motion.aside>
    </motion.div>
  );
}
