import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import QRCode from 'qrcode';
import {
  AlertCircle,
  Bookmark,
  Box,
  Camera,
  Check,
  Copy,
  Download,
  FileText,
  HelpCircle,
  Loader2,
  Minus,
  Pencil,
  Plus,
  QrCode,
  Share2,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  ALL_VARIANTS,
  BRAND_CONFIG,
  PricingService,
  PRODUCTS,
  SCENE_FLOOR_PRESETS,
  SCENE_LIGHTING_PRESETS,
  SCENE_WALL_PRESETS,
  VANITY_VARIANTS,
} from '../catalog/index';
import { getARCapabilities, revokeARObjectUrl } from '../three/arExporter';

function useDialogAccessibility(containerRef, onClose) {
  useEffect(() => {
    const previousFocus = document.activeElement;
    const node = containerRef.current;

    const getFocusable = () => {
      if (!node) return [];
      return Array.from(
        node.querySelectorAll(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);
    };

    const timer = requestAnimationFrame(() => {
      const focusable = getFocusable();
      if (focusable.length > 0) {
        focusable[0].focus({ preventScroll: true });
      } else {
        node?.focus?.({ preventScroll: true });
      }
    });

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose?.();
        return;
      }
      if (e.key === 'Tab') {
        const focusable = getFocusable();
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && (document.activeElement === first || !node?.contains(document.activeElement))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (document.activeElement === last || !node?.contains(document.activeElement))) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      cancelAnimationFrame(timer);
      window.removeEventListener('keydown', onKeyDown, true);
      if (previousFocus && typeof previousFocus.focus === 'function') {
        try {
          previousFocus.focus({ preventScroll: true });
        } catch {
          // Ignore if detached
        }
      }
    };
  }, [containerRef, onClose]);
}

function ModalWrapper({ onClose, ariaLabel = 'Dialog', children }) {
  const cardRef = useRef(null);
  useDialogAccessibility(cardRef, onClose);

  return (
    <motion.div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        ref={cardRef}
        tabIndex={-1}
        className="modal-card"
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 8 }}
        transition={{ duration: 0.18 }}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

export function SceneSettingsModal({ config, onUpdateConfig, onClose }) {
  return (
    <ModalWrapper onClose={onClose} ariaLabel="Style the room">
      <div className="modal-header">
        <span className="modal-title">
          <SlidersHorizontal size={17} />
          Style the room
        </span>
        <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close">
          <X size={16} />
        </button>
      </div>

      <div className="modal-body">
        <p className="modal-intro-copy">
          Explore how your vanity looks with different walls, floors and lighting. These choices are for preview only.
        </p>

        <div>
          <div className="section-header" style={{ marginBottom: 10 }}>
            <span className="section-title">Wall finish</span>
            <span className="section-value">
              {SCENE_WALL_PRESETS.find((w) => w.id === config.wall)?.name}
            </span>
          </div>
          <div className="preset-tile-grid" role="radiogroup" aria-label="Wall finish">
            {SCENE_WALL_PRESETS.map((w) => {
              const selected = config.wall === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`preset-tile ${selected ? 'active' : ''}`}
                  onClick={() => onUpdateConfig({ wall: w.id, sceneMode: 'room' })}
                >
                  <span className="preset-swatch-box" style={{ backgroundColor: w.swatch }} />
                  <span>{w.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="section-header" style={{ marginBottom: 10 }}>
            <span className="section-title">Floor finish</span>
            <span className="section-value">
              {SCENE_FLOOR_PRESETS.find((f) => f.id === config.floor)?.name}
            </span>
          </div>
          <div
            className="preset-tile-grid"
            style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}
            role="radiogroup"
            aria-label="Floor finish"
          >
            {SCENE_FLOOR_PRESETS.map((f) => {
              const selected = config.floor === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`preset-tile ${selected ? 'active' : ''}`}
                  onClick={() => onUpdateConfig({ floor: f.id, sceneMode: 'room' })}
                >
                  <span className="preset-swatch-box" style={{ backgroundColor: f.swatch }} />
                  <span>{f.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="section-header" style={{ marginBottom: 10 }}>
            <span className="section-title">Lighting</span>
          </div>
          <div className="option-cards-grid" role="radiogroup" aria-label="Lighting">
            {SCENE_LIGHTING_PRESETS.map((l) => {
              const selected = config.lighting === l.id;
              return (
                <button
                  key={l.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`option-card ${selected ? 'active' : ''}`}
                  onClick={() => onUpdateConfig({ lighting: l.id })}
                >
                  <span className="option-card-title">{l.name}</span>
                  <span className="option-card-sub">{l.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="toggle-row">
          <div className="toggle-text">
            <span className="toggle-title">Show room decor</span>
            <span className="toggle-desc">
              Add decor to the preview. These items are not included.
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={config.showProps}
            aria-label="Show room decor"
            className={`switch-btn ${config.showProps ? 'on' : ''}`}
            onClick={() => onUpdateConfig({ showProps: !config.showProps, sceneMode: 'room' })}
          >
            <span className="switch-knob" />
          </button>
        </div>
      </div>
    </ModalWrapper>
  );
}

export function ShareModal({ activeVariant, shareUrl, onClose, onShowToast }) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const urlInputRef = useRef(null);
  const variant = activeVariant || VANITY_VARIANTS[1];

  const handleCopy = async () => {
    setCopyFailed(false);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onShowToast('Design link copied.');
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopyFailed(true);
      urlInputRef.current?.select?.();
      onShowToast("We couldn't copy the link. Select and copy it below.");
    }
  };

  return (
    <ModalWrapper onClose={onClose} ariaLabel="Share your design">
      <div className="modal-header">
        <span className="modal-title">
          <Share2 size={17} />
          Share your design
        </span>
        <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close">
          <X size={16} />
        </button>
      </div>

      <div className="modal-body">
        <p className="modal-intro-copy">
          Copy the link to share this design for <strong>{variant.name}</strong> (SKU {variant.sku}), including your selected size, finish and options.
        </p>

        <input
          ref={urlInputRef}
          type="text"
          readOnly
          value={shareUrl}
          aria-label="Design link"
          className="share-url-box share-url-input"
          onFocus={(e) => e.target.select()}
        />

        {copyFailed && (
          <div className="modal-error-note" role="status">
            We couldn&apos;t copy the link. Select and copy it above.
          </div>
        )}

        <button type="button" className="btn-primary-cta" onClick={handleCopy}>
          {copied ? <Check size={16} /> : <Copy size={16} />}
          <span>{copied ? 'Link copied' : 'Copy link'}</span>
        </button>
      </div>
    </ModalWrapper>
  );
}

export function ARModal({
  activeVariant,
  config,
  shareUrl,
  onLaunchWebXR,
  onExportAR,
  onShowToast,
  onClose,
}) {
  const variant = activeVariant || VANITY_VARIANTS[1];

  const [caps, setCaps] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [includeMirror, setIncludeMirror] = useState(false);
  const [busyMode, setBusyMode] = useState(null);
  const [arError, setArError] = useState(null);
  const [exportedUsdz, setExportedUsdz] = useState(null);
  const blobUrlsRef = useRef([]);
  const usdzAnchorRef = useRef(null);

  const arLaunchUrl = useMemo(() => {
    try {
      const parsed = new URL(shareUrl);
      parsed.searchParams.set('openAR', '1');
      return parsed.toString();
    } catch {
      return shareUrl ? `${shareUrl}${shareUrl.includes('?') ? '&' : '?'}openAR=1` : '?openAR=1';
    }
  }, [shareUrl]);

  useEffect(() => {
    let active = true;
    getARCapabilities().then((res) => {
      if (active) setCaps(res);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(arLaunchUrl, {
      width: 220,
      margin: 1,
      color: { dark: '#171d1a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [arLaunchUrl]);

  useEffect(() => {
    return () => {
      blobUrlsRef.current.forEach((u) => revokeARObjectUrl(u));
      blobUrlsRef.current = [];
    };
  }, []);

  useEffect(() => {
    setExportedUsdz(null);
  }, [
    includeMirror,
    config?.finish,
    config?.hardware,
    config?.countertop,
    config?.faucet,
    config?.faucetFinish,
    config?.backsplash,
    config?.width,
  ]);

  const handleLaunchLiveXR = async () => {
    setArError(null);
    if (caps?.isIOS) {
      setBusyMode('usdz');
      try {
        const result = await onExportAR?.('usdz', { includeMirror });
        if (!result?.url) throw new Error('Could not prepare room preview file.');
        blobUrlsRef.current.push(result.url);
        setExportedUsdz(result);
        onShowToast?.('Room preview ready.');
        requestAnimationFrame(() => {
          usdzAnchorRef.current?.click();
        });
      } catch (err) {
        setArError(err?.message || 'Unable to start room preview on this device.');
      } finally {
        setBusyMode(null);
      }
      return;
    }

    setBusyMode('webxr');
    try {
      await onLaunchWebXR?.({ includeMirror });
    } catch (err) {
      setArError(err?.message || 'Unable to start room preview session on this browser.');
    } finally {
      setBusyMode(null);
    }
  };

  const hasValidMirrorOption = config?.mirror && config.mirror !== 'none';
  const canLaunchAR = Boolean(caps?.webxrSupported || caps?.isIOS);

  return (
    <ModalWrapper onClose={onClose} ariaLabel="Preview your vanity in your room">
      <div className="modal-header">
        <span className="modal-title">
          <Box size={17} />
          Preview your vanity in your room
        </span>
        <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close">
          <X size={16} />
        </button>
      </div>

      <div className="modal-body ar-modal-body">
        <div className="ar-qr-section">
          <div className="ar-qr-card">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR code to open ${variant.name} in mobile room preview`}
                className="ar-qr-img"
                width="164"
                height="164"
              />
            ) : (
              <div className="ar-qr-loading">Preparing code…</div>
            )}
          </div>
          <div className="ar-qr-caption">
            <strong>Scan this code with a compatible phone to open your selected design.</strong>
            <span>
              Follow the on-screen steps to place the vanity (SKU {variant.sku}) in your space.
            </span>
          </div>
        </div>

        {hasValidMirrorOption && (
          <div className="toggle-row" style={{ padding: '10px 12px' }}>
            <div className="toggle-text">
              <span className="toggle-title">Include mirror in the preview</span>
              <span className="toggle-desc">
                Off by default so only the vanity sits on your floor.
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={includeMirror}
              aria-label="Include mirror in the preview"
              className={`switch-btn ${includeMirror ? 'on' : ''}`}
              onClick={() => setIncludeMirror((v) => !v)}
            >
              <span className="switch-knob" />
            </button>
          </div>
        )}

        <div className="ar-action-stack">
          {canLaunchAR ? (
            <button
              type="button"
              className="btn-primary-cta"
              disabled={busyMode !== null}
              onClick={handleLaunchLiveXR}
            >
              {busyMode !== null ? <Loader2 size={16} className="spin-icon" /> : <Camera size={16} />}
              <span>{busyMode === 'usdz' ? 'Preparing room preview…' : 'Open room preview'}</span>
            </button>
          ) : (
            <div className="honest-notice-box" role="status">
              <AlertCircle size={16} />
              <span>
                Room preview isn&apos;t available in this browser. Open this design on a supported phone to continue.
              </span>
            </div>
          )}

          {exportedUsdz && (
            <a
              ref={usdzAnchorRef}
              rel="ar"
              href={`${exportedUsdz.url}#allowsContentScaling=0`}
              className="ar-quicklook-ready-link"
            >
              <img
                src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
                alt=""
                width="1"
                height="1"
                style={{ position: 'absolute', opacity: 0, pointerEvents: 'none' }}
              />
              <Box size={15} />
              <span>Open room preview</span>
            </a>
          )}

          <p className="price-footnote">
            Use the product specifications to confirm fit before installation.
          </p>

          {arError && (
            <div className="ar-error-banner" role="alert">
              <AlertCircle size={15} />
              <span>{arError}</span>
            </div>
          )}
        </div>
      </div>
    </ModalWrapper>
  );
}

export function HelpModal({ hasDoors = false, onClose }) {
  const isTouch =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;

  const storageInstruction = hasDoors
    ? 'Select a door or drawer in 3D, or use the Storage controls in the viewer toolbar.'
    : 'Select a drawer in 3D, or use the Storage controls in the viewer toolbar.';

  return (
    <ModalWrapper onClose={onClose} ariaLabel="Explore your vanity in 3D">
      <div className="modal-header">
        <span className="modal-title">
          <HelpCircle size={17} />
          Explore your vanity in 3D
        </span>
        <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close">
          <X size={16} />
        </button>
      </div>

      <div className="modal-body">
        <div className="spec-list">
          <div className="spec-row">
            <span>Rotate</span>
            <span>Drag the product to view it from another angle.</span>
          </div>
          {!isTouch ? (
            <>
              <div className="spec-row">
                <span>Zoom</span>
                <span>Scroll, or use the zoom controls.</span>
              </div>
              <div className="spec-row">
                <span>Pan</span>
                <span>Right-click and drag to move the camera view.</span>
              </div>
            </>
          ) : (
            <>
              <div className="spec-row">
                <span>Zoom</span>
                <span>Pinch to zoom.</span>
              </div>
              <div className="spec-row">
                <span>Pan</span>
                <span>Drag with two fingers to shift the view.</span>
              </div>
            </>
          )}
          <div className="spec-row">
            <span>Change options</span>
            <span>Choose a category in the panel. On smaller screens, tap a label on the model.</span>
          </div>
          <div className="spec-row">
            <span>Open storage</span>
            <span>{storageInstruction}</span>
          </div>
          <div className="spec-row">
            <span>Check size</span>
            <span>Select Show dimensions.</span>
          </div>
          <div className="spec-row">
            <span>View images</span>
            <span>Open Photos to browse product and room images.</span>
          </div>
          <div className="spec-row">
            <span>Start viewing again</span>
            <span>Select Reset view.</span>
          </div>
        </div>
      </div>
    </ModalWrapper>
  );
}

export function ScanTagModal({ onSelectVariantSku, onClose, onShowToast }) {
  const [skuInput, setSkuInput] = useState('605-9531');
  const [errorMsg, setErrorMsg] = useState(null);
  const [multiMatches, setMultiMatches] = useState([]);

  const handleLoadSku = (e) => {
    e.preventDefault();
    const cleaned = skuInput.trim().replace(/[″"]/g, '').toLowerCase();
    if (!cleaned) {
      setErrorMsg("We couldn't find a matching vanity. Check the SKU or choose a product below.");
      setMultiMatches([]);
      return;
    }

    const exactSku = ALL_VARIANTS.find(
      (v) => v.sku.toLowerCase() === cleaned || v.variantId?.toLowerCase() === cleaned
    );
    if (exactSku) {
      onSelectVariantSku(exactSku);
      onShowToast(`${exactSku.name} is ready to customize.`);
      onClose();
      return;
    }

    const widthMatches = ALL_VARIANTS.filter(
      (v) =>
        v.id === cleaned ||
        String(v.baseWidthIn) === cleaned ||
        String(v.topWidthIn) === cleaned
    );

    if (widthMatches.length === 1) {
      const found = widthMatches[0];
      onSelectVariantSku(found);
      onShowToast(`${found.name} is ready to customize.`);
      onClose();
      return;
    }

    if (widthMatches.length > 1) {
      setMultiMatches(widthMatches);
      setErrorMsg(null);
      return;
    }

    setMultiMatches([]);
    setErrorMsg("We couldn't find a matching vanity. Check the SKU or choose a product below.");
  };

  return (
    <ModalWrapper onClose={onClose} ariaLabel="Find a vanity by SKU">
      <div className="modal-header">
        <span className="modal-title">
          <QrCode size={17} />
          Find a vanity by SKU
        </span>
        <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close">
          <X size={16} />
        </button>
      </div>

      <div className="modal-body">
        <p className="modal-intro-copy">
          Enter a SKU or choose a product below. You can also search by width.
        </p>

        <div className="sku-quick-chips">
          {ALL_VARIANTS.map((v) => (
            <button
              key={`${v.productId}-${v.id}`}
              type="button"
              className="sku-chip-btn"
              onClick={() => {
                setSkuInput(v.sku);
                setErrorMsg(null);
                setMultiMatches([]);
              }}
            >
              {v.productId === 'roslin-series' ? 'Roslin ' : 'Everdale '}
              {v.shortWidthLabel || v.label} · {v.sku}
            </button>
          ))}
        </div>

        <form onSubmit={handleLoadSku} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label htmlFor="sku-lookup-input" className="modal-field-label">
            SKU or width
          </label>
          <input
            id="sku-lookup-input"
            type="text"
            value={skuInput}
            onChange={(e) => {
              setSkuInput(e.target.value);
              setErrorMsg(null);
              setMultiMatches([]);
            }}
            placeholder="For example, 605-9531 or 31"
            className="modal-input"
          />
          {errorMsg && (
            <div className="modal-error-note" role="alert">
              {errorMsg}
            </div>
          )}

          {multiMatches.length > 1 && (
            <div className="sku-match-list" role="region" aria-label="Matching vanities">
              <div className="sku-match-title">Multiple vanities match that width:</div>
              {multiMatches.map((m) => (
                <button
                  key={`${m.productId}-${m.id}`}
                  type="button"
                  className="sku-match-btn"
                  onClick={() => {
                    onSelectVariantSku(m);
                    onShowToast(`${m.name} is ready to customize.`);
                    onClose();
                  }}
                >
                  <span>{m.name}</span>
                  <span>SKU {m.sku}</span>
                </button>
              ))}
            </div>
          )}

          <button type="submit" className="btn-primary-cta">
            <Box size={15} />
            <span>View product</span>
          </button>
        </form>
      </div>
    </ModalWrapper>
  );
}

export function QuoteSpecModal({
  product,
  activeVariant,
  config,
  pricing,
  eligibility,
  summaryText,
  onDownloadSpecSheet,
  onExportSpecJson,
  onClose,
  onShowToast,
}) {
  const [copied, setCopied] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [validationError, setValidationError] = useState('');
  const [preparedBrief, setPreparedBrief] = useState(false);

  const variant = activeVariant || VANITY_VARIANTS[1];
  const isSeries = (product?.sellingCategory || config.purchaseMode) === 'series';
  const totalHeightIn =
    !isSeries && config.countertop !== 'none' && config.backsplash === 'included'
      ? variant.heightIn + variant.backsplashIn
      : variant.heightIn;

  const contactSummaryText = useMemo(() => {
    const header = [];
    if (name.trim()) header.push(`Name: ${name.trim()}`);
    if (email.trim()) header.push(`Email: ${email.trim()}`);
    if (notes.trim()) header.push(`Project notes: ${notes.trim()}`);
    return header.length > 0 ? `${header.join('\n')}\n\n${summaryText}` : summaryText;
  }, [name, email, notes, summaryText]);

  const handleCopySpec = async () => {
    try {
      await navigator.clipboard.writeText(contactSummaryText);
      setCopied(true);
      onShowToast('Specification brief copied.');
      setTimeout(() => setCopied(false), 2200);
    } catch {
      onShowToast("We couldn't copy the summary. Download the specification sheet below.");
    }
  };

  const handlePrepareQuoteDownload = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setValidationError('Enter your name.');
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setValidationError('Enter a valid email address.');
      return;
    }
    setValidationError('');
    setPreparedBrief(true);
    onDownloadSpecSheet?.({ name: name.trim(), email: email.trim(), notes: notes.trim() });
  };

  return (
    <ModalWrapper onClose={onClose} ariaLabel="Review quote request">
      <div className="modal-header">
        <span className="modal-title">
          <FileText size={17} />
          Review quote request
        </span>
        <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close">
          <X size={16} />
        </button>
      </div>

      <div className="modal-body">
        <div className="honest-notice-box" role="note">
          <AlertCircle size={16} />
          <span>
            Final price and availability will be confirmed in your quote. Direct online quote submission is not connected in this browser preview—prepare and download your specification brief below to share with your representative.
          </span>
        </div>

        <div className="quote-spec-preview">
          <div className="quote-spec-head-meta">
            <span className={`combo-badge category-tag-pill ${isSeries ? 'is-series' : 'is-combo'}`}>
              {isSeries ? 'Cabinet only' : 'Vanity with top'}
            </span>
            <span className="quote-spec-sku">SKU {variant.sku}</span>
          </div>
          <strong>{variant.name}</strong>
          <div className="quote-spec-dims">
            {isSeries
              ? `Cabinet dimensions: ${variant.baseWidthIn}″ W × ${variant.bodyDepthIn}″ D × ${variant.heightIn}″ H`
              : `Overall dimensions: ${variant.topWidthIn}″ W × ${variant.depthIn}″ D × ${totalHeightIn}″ H (Cabinet ${variant.baseWidthIn}″ W × ${variant.bodyDepthIn}″ D)`}
          </div>

          <pre className="quote-spec-pre">{summaryText}</pre>

          <div className="quote-spec-breakdown">
            <div>
              <span>Vanity base</span>
              <span>{PricingService.formatCurrency(pricing.basePrice, BRAND_CONFIG.currencySymbol)}</span>
            </div>
            <div>
              <span>Selected options</span>
              <span>{PricingService.formatCurrency(pricing.upgradePrice || 0, BRAND_CONFIG.currencySymbol)}</span>
            </div>
            <div className="quote-spec-total">
              <span>Configuration estimate</span>
              <strong>{PricingService.formatCurrency(pricing.total, BRAND_CONFIG.currencySymbol)}</strong>
            </div>
          </div>
          {eligibility?.isCustomized && (
            <div className="quote-spec-lead">
              Available by custom order. Estimated lead time: {eligibility.leadTimeWeeks}.
            </div>
          )}
        </div>

        <form onSubmit={handlePrepareQuoteDownload} className="quote-contact-form" noValidate>
          <div className="quote-form-grid">
            <div>
              <label htmlFor="quote-name-input" className="modal-field-label">
                Name
              </label>
              <input
                id="quote-name-input"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (validationError) setValidationError('');
                }}
                placeholder="Your name"
                className="modal-input"
              />
            </div>
            <div>
              <label htmlFor="quote-email-input" className="modal-field-label">
                Email address
              </label>
              <input
                id="quote-email-input"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (validationError) setValidationError('');
                }}
                placeholder="name@example.com"
                className="modal-input"
              />
            </div>
          </div>
          <div>
            <label htmlFor="quote-notes-input" className="modal-field-label">
              Project notes (optional)
            </label>
            <textarea
              id="quote-notes-input"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Room notes, timeline, or top pairing details"
              className="modal-input modal-textarea"
            />
          </div>

          {validationError && (
            <div className="modal-error-note" role="alert">
              {validationError}
            </div>
          )}

          {preparedBrief && (
            <div className="stock-banner" role="status">
              <Check size={15} />
              <span>
                Quote brief downloaded with your contact details. Keep a copy for your project record or email it to your dealer.
              </span>
            </div>
          )}

          <div className="quote-form-actions">
            <button type="submit" className="btn-primary-cta">
              <Download size={15} />
              <span>Download quote brief</span>
            </button>
            <button type="button" className="btn-secondary-cta" onClick={handleCopySpec}>
              {copied ? <Check size={15} /> : <Copy size={15} />}
              <span>{copied ? 'Copied brief' : 'Copy brief'}</span>
            </button>
          </div>
        </form>

        <button type="button" className="btn-text-muted" onClick={onExportSpecJson}>
          Download configuration data (JSON)
        </button>
      </div>
    </ModalWrapper>
  );
}

export function CartDrawer({
  items,
  onEditItem,
  onDuplicateItem,
  onUpdateQuantity,
  onRemoveItem,
  onClear,
  onExploreVanities,
  onOpenQuoteModal,
  onDownloadSpecSheet,
  onExportSpecJson,
  onClose,
  onShowToast,
}) {
  const drawerRef = useRef(null);
  useDialogAccessibility(drawerRef, onClose);

  const total = items.reduce(
    (sum, item) => sum + Number(item.total || 0) * Number(item.quantity || 1),
    0
  );

  const handleCopyBag = async () => {
    const text = items
      .map(
        (item, idx) =>
          `${idx + 1}. ${item.title} (${item.productTypeLabel || 'Vanity'}) · SKU ${item.sku} · Qty ${item.quantity || 1} — ${PricingService.formatCurrency(
            Number(item.total) * Number(item.quantity || 1),
            BRAND_CONFIG.currencySymbol
          )}\n   ${item.summary}`
      )
      .join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      onShowToast('Project summary copied.');
    } catch {
      onShowToast("We couldn't copy the project summary.");
    }
  };

  return (
    <motion.div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Your project"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        ref={drawerRef}
        tabIndex={-1}
        className="drawer-panel"
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <span className="modal-title">
            <ShoppingBag size={17} />
            Your project ({items.length})
          </span>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="drawer-content">
          {items.length === 0 ? (
            <div className="drawer-empty-state">
              <ShoppingBag size={32} style={{ opacity: 0.35, marginBottom: 10 }} />
              <p className="drawer-empty-title">Your project is empty</p>
              <p className="drawer-empty-desc">
                Choose a vanity and add your design here to review its details.
              </p>
              <button
                type="button"
                className="btn-primary-cta"
                style={{ marginTop: 14 }}
                onClick={() => {
                  onClose();
                  onExploreVanities?.();
                }}
              >
                <span>Explore vanities</span>
              </button>
            </div>
          ) : (
            <>
              <div className="honest-notice-box" role="note">
                <AlertCircle size={15} />
                <span>
                  Saved in this browser for project planning. Demo pricing is illustrative; confirm final pricing and availability in your quote.
                </span>
              </div>

              {items.map((item) => {
                const qty = item.quantity || 1;
                const lineTotal = Number(item.total) * qty;
                return (
                  <div key={item.id} className="bag-item-card">
                    <div className="bag-item-top">
                      <div>
                        <div className="bag-item-type-row">
                          <span className="bag-item-type-tag">
                            {item.productTypeLabel || 'Vanity with top'}
                          </span>
                          <span className="bag-item-sku">SKU {item.sku}</span>
                        </div>
                        <strong className="bag-item-title">{item.title}</strong>
                      </div>
                      <button
                        type="button"
                        className="modal-close-btn"
                        onClick={() => onRemoveItem(item.id)}
                        aria-label={`Remove ${item.title}`}
                        title="Remove"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                    <div className="bag-item-summary">{item.summary}</div>

                    {item.exclusionsNote && (
                      <div className="bag-item-exclusion">{item.exclusionsNote}</div>
                    )}

                    <div className="bag-item-controls-row">
                      <div className="qty-stepper" role="group" aria-label={`Quantity for ${item.title}`}>
                        <button
                          type="button"
                          className="qty-btn"
                          onClick={() => onUpdateQuantity?.(item.id, Math.max(1, qty - 1))}
                          disabled={qty <= 1}
                          aria-label="Decrease quantity"
                        >
                          <Minus size={12} />
                        </button>
                        <span className="qty-val">{qty}</span>
                        <button
                          type="button"
                          className="qty-btn"
                          onClick={() => onUpdateQuantity?.(item.id, qty + 1)}
                          aria-label="Increase quantity"
                        >
                          <Plus size={12} />
                        </button>
                      </div>

                      <div className="bag-item-price-right">
                        <span className="bag-item-unit-label">Illustrative estimate</span>
                        <strong>
                          {PricingService.formatCurrency(lineTotal, BRAND_CONFIG.currencySymbol)}
                        </strong>
                      </div>
                    </div>

                    <div className="bag-item-actions-row">
                      {item.config && (
                        <button
                          type="button"
                          className="bag-text-action"
                          onClick={() => onEditItem?.(item)}
                        >
                          <Pencil size={12} />
                          <span>Edit design</span>
                        </button>
                      )}
                      <button
                        type="button"
                        className="bag-text-action"
                        onClick={() => onDuplicateItem?.(item)}
                      >
                        <Copy size={12} />
                        <span>Duplicate design</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>

        {items.length > 0 && (
          <div className="drawer-footer">
            <div className="drawer-total-row">
              <strong>Project estimate</strong>
              <strong style={{ color: 'var(--brand)' }}>
                {PricingService.formatCurrency(total, BRAND_CONFIG.currencySymbol)}
              </strong>
            </div>
            <p className="drawer-footer-helper">
              Download your project details or prepare a quote brief to confirm availability and pricing.
            </p>
            <button type="button" className="btn-primary-cta" onClick={onOpenQuoteModal}>
              <FileText size={15} />
              <span>Request a quote</span>
            </button>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button type="button" className="btn-secondary-cta" onClick={handleCopyBag}>
                <Copy size={15} />
                <span>Copy summary</span>
              </button>
              <button type="button" className="btn-secondary-cta" onClick={onDownloadSpecSheet}>
                <Download size={15} />
                <span>Specifications</span>
              </button>
            </div>
            <div className="drawer-secondary-links">
              <button type="button" className="btn-text-muted" onClick={onExportSpecJson}>
                Download configuration data (JSON)
              </button>
              <button
                type="button"
                className="btn-text-muted"
                onClick={() => {
                  onClear();
                  onShowToast('Project cleared.');
                }}
              >
                Clear project
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

export function SavedDesignsDrawer({
  savedDesigns,
  activeSignature,
  onOpenDesign,
  onDuplicateDesign,
  onRemoveDesign,
  onExploreVanities,
  onClose,
}) {
  const drawerRef = useRef(null);
  useDialogAccessibility(drawerRef, onClose);

  return (
    <motion.div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Saved designs"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        ref={drawerRef}
        tabIndex={-1}
        className="drawer-panel"
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <span className="modal-title">
            <Bookmark size={17} />
            Saved designs ({savedDesigns.length})
          </span>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="drawer-content">
          <div className="honest-notice-box" role="note">
            <Bookmark size={15} />
            <span>
              Saved in this browser. Saved designs are stored locally on this device and do not sync across accounts.
            </span>
          </div>

          {savedDesigns.length === 0 ? (
            <div className="drawer-empty-state">
              <Bookmark size={32} style={{ opacity: 0.35, marginBottom: 10 }} />
              <p className="drawer-empty-title">No saved designs yet.</p>
              <p className="drawer-empty-desc">Save a design to return to it later.</p>
              <button
                type="button"
                className="btn-primary-cta"
                style={{ marginTop: 14 }}
                onClick={() => {
                  onClose();
                  onExploreVanities?.();
                }}
              >
                <span>Explore vanities</span>
              </button>
            </div>
          ) : (
            savedDesigns.map((entry) => {
              const isCurrent = entry.signature === activeSignature;
              return (
                <div key={entry.id} className={`bag-item-card ${isCurrent ? 'is-current-design' : ''}`}>
                  <div className="bag-item-top">
                    <div>
                      <div className="bag-item-type-row">
                        <span className="bag-item-type-tag">
                          {entry.productTypeLabel || 'Vanity with top'}
                        </span>
                        <span className="bag-item-sku">SKU {entry.sku}</span>
                        {isCurrent && <span className="bag-current-pill">Current view</span>}
                      </div>
                      <strong className="bag-item-title">{entry.title}</strong>
                    </div>
                    <button
                      type="button"
                      className="modal-close-btn"
                      onClick={() => onRemoveDesign(entry.id)}
                      aria-label={`Delete ${entry.title}`}
                      title="Remove saved design"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  <div className="bag-item-summary">{entry.summary}</div>

                  <div className="bag-item-controls-row">
                    <span className="bag-item-unit-label">
                      Saved {entry.savedAtLabel || 'in browser'}
                    </span>
                    <strong>
                      {PricingService.formatCurrency(entry.total, BRAND_CONFIG.currencySymbol)}
                    </strong>
                  </div>

                  <div className="bag-item-actions-row">
                    <button
                      type="button"
                      className="btn-primary-cta bag-open-btn"
                      onClick={() => onOpenDesign(entry)}
                    >
                      <span>Open design</span>
                    </button>
                    <button
                      type="button"
                      className="bag-text-action"
                      onClick={() => onDuplicateDesign?.(entry)}
                    >
                      <Copy size={12} />
                      <span>Duplicate</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

export function SupportModal({ initialTab = 'support', onClose }) {
  const [tab, setTab] = useState(initialTab);

  return (
    <ModalWrapper onClose={onClose} ariaLabel="Support, warranty and information">
      <div className="modal-header">
        <span className="modal-title">
          <ShieldCheck size={17} />
          Product support &amp; information
        </span>
        <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close">
          <X size={16} />
        </button>
      </div>

      <div className="modal-body">
        <div className="support-tab-row" role="tablist" aria-label="Support topics">
          {[
            { id: 'support', label: 'Contact & Care' },
            { id: 'delivery', label: 'Delivery & Returns' },
            { id: 'warranty', label: 'Warranty' },
            { id: 'privacy', label: 'Privacy & Credits' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`support-tab-btn ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'support' && (
          <div className="support-panel">
            <h3>St. Paul® Roslin Manufacturer Customer Care</h3>
            <p>
              For St. Paul® Roslin cabinet questions, replacement hardware, or warranty inquiries from the published MasterBrand Use &amp; Care Guide:
            </p>
            <div className="spec-list">
              <div className="spec-row">
                <span>Phone (USA)</span>
                <span>1-800-235-7747</span>
              </div>
              <div className="spec-row">
                <span>Email</span>
                <span>customercareWC@masterbrand.com</span>
              </div>
              <div className="spec-row">
                <span>Use &amp; Care Guide</span>
                <span>
                  <a
                    href="/assets/specs/StPaul_552309_UseAndCareGuide.pdf"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-spec-jump"
                  >
                    Open St. Paul® Guide (PDF)
                  </a>
                </span>
              </div>
            </div>
            <p className="price-footnote" style={{ marginTop: 10 }}>
              Note: Everdale retail store support contact details will be published once the connected sales channel is finalized.
            </p>
          </div>
        )}

        {tab === 'delivery' && (
          <div className="support-panel">
            <h3>Availability, Delivery &amp; Returns</h3>
            <p>
              This configurator supports browser-based project planning and quote brief export. Standard In Stock configurations show current catalog availability; Custom order options carry estimated lead times shown on each selection.
            </p>
            <div className="honest-notice-box" role="note">
              <AlertCircle size={15} />
              <span>
                Retail shipping rates, white-glove delivery windows, store pickup schedules, and return policies depend on your selling retailer and are pending confirmation prior to online checkout activation.
              </span>
            </div>
          </div>
        )}

        {tab === 'warranty' && (
          <div className="support-panel">
            <h3>Warranty Information</h3>
            <p>
              <strong>St. Paul® Roslin Cabinetry:</strong> Backed by MasterBrand&apos;s Limited Lifetime Warranty (USA and Canada) covering defects in material and workmanship for normal use and service, per the manufacturer Use &amp; Care Guide (proof of purchase required; excludes misuse or improper installation).
            </p>
            <p className="price-footnote" style={{ marginTop: 10 }}>
              Everdale Vanity with Top written warranty documentation is pending upload from the supplier before live checkout launch.
            </p>
          </div>
        )}

        {tab === 'privacy' && (
          <div className="support-panel">
            <h3>Browser Storage, Terms &amp; Asset Credits</h3>
            <p>
              <strong>Browser-local storage:</strong> Saved designs and Your project items are stored only in this browser&apos;s local storage (`localStorage`) so you can return to configurations on this device. No personal account data or payment information is collected or transmitted by this preview.
            </p>
            <p>
              <strong>3D Environment &amp; Material Credits:</strong> Architectural room surfaces, lighting HDRs, and decorative bathroom staging props incorporate CC0 public-domain PBR assets and 3D models from Poly Haven, rendered cleanly for visualization preview only (not included in product purchases).
            </p>
          </div>
        )}
      </div>
    </ModalWrapper>
  );
}
