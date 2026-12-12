import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, FileText, ShoppingBag, X } from 'lucide-react';
import PartOptionsEditor, { getHotspotMeta } from './components/PartOptionsEditor';
import {
  BRAND_CONFIG,
  CABINET_FINISHES,
  CHANNELS,
  COUNTERTOP_FINISHES,
  CatalogService,
  DEFAULT_CONFIG,
  FAUCET_OPTIONS,
  HARDWARE_FINISHES,
  MIRROR_OPTIONS,
  PricingService,
  VANITY_VARIANTS,
  validateConfiguration,
} from './catalog/index';
import { buildShareUrl, readConfigFromUrl, readInitialViewFromUrl, syncConfigToUrl } from './utils/urlState';
import { buildConfigSignature } from './utils/configSignature';
import {
  buildCustomerSpecDocument,
  buildPurchasedBreakdownText,
  triggerTextDownload,
} from './utils/specExport';
import Header from './components/Header';
import Footer from './components/Footer';
import CollectionPage from './components/CollectionPage';
import ShowroomStage from './components/ShowroomStage';
import ConfigPanel from './components/ConfigPanel';
import ProductDetailsSections from './components/ProductDetailsSections';
import ErrorBoundary from './components/ErrorBoundary';
import AIAssistantDrawer from './components/AIAssistantDrawer';
import QuoteSummaryDrawer from './components/QuoteSummaryDrawer';
import {
  ARModal,
  CartDrawer,
  HelpModal,
  SavedDesignsDrawer,
  ScanTagModal,
  SceneSettingsModal,
  ShareModal,
  SupportModal,
} from './components/Modals';

const STORAGE_BAG_KEY = 'everdale_pdp_bag_v2';
const STORAGE_SAVED_DESIGNS_KEY = 'everdale_saved_designs_v2';

export default function App() {
  const [activeView, setActiveView] = useState(() => readInitialViewFromUrl());
  const [config, setConfig] = useState(() => ({
    ...readConfigFromUrl(),
    sceneMode: 'room',
  }));
  const [dayNightMode, setDayNightMode] = useState(() =>
    readConfigFromUrl().lighting === 'evening' ? 'night' : 'day'
  );

  const [cartItems, setCartItems] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_BAG_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [savedDesigns, setSavedDesigns] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_SAVED_DESIGNS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [openedSavedBaseSignature, setOpenedSavedBaseSignature] = useState(null);

  const showroomRef = useRef(null);
  const [activeModal, setActiveModal] = useState(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('openAR') === '1') {
      return 'ar';
    }
    return null;
  }); // 'scene' | 'share' | 'ar' | 'help' | 'scan' | 'cart' | 'quote' | 'saved' | 'support' | 'assistant'
  const [supportTab, setSupportTab] = useState('support');
  const [activeHotspot, setActiveHotspot] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const showToast = useCallback((message) => {
    setToastMsg(message);
    setLiveAnnouncement(message);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 3000);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // If URL includes ?quoteId=EVD-..., fetch saved quote config
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const quoteId = params.get('quoteId') || params.get('quote');
    if (!quoteId) return;

    fetch(`/api/quotes/${encodeURIComponent(quoteId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const loadedConfig = data?.quote?.config || data?.config;
        if (loadedConfig && typeof loadedConfig === 'object') {
          const validated = validateConfiguration({ ...DEFAULT_CONFIG, ...loadedConfig, sceneMode: 'room' });
          setConfig({ ...validated.config, sceneMode: 'room' });
          setDayNightMode(validated.config.lighting === 'evening' ? 'night' : 'day');
          setActiveView('pdp');
          showToast(`Loaded quote ${quoteId}`);
        }
      })
      .catch(() => {
        // Ignore when offline
      });
  }, [showToast]);

  // Keep browser URL query parameters synced with active selections
  useEffect(() => {
    syncConfigToUrl(config, activeView);
  }, [config, activeView]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_BAG_KEY, JSON.stringify(cartItems));
    } catch {
      // Ignore storage quota restrictions
    }
  }, [cartItems]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SAVED_DESIGNS_KEY, JSON.stringify(savedDesigns));
    } catch {
      // Ignore storage quota restrictions
    }
  }, [savedDesigns]);

  const product = useMemo(
    () => CatalogService.getProduct(config.product || 'everdale-vanity') || CatalogService.getProduct('everdale-vanity'),
    [config.product]
  );

  const activeVariant = useMemo(
    () =>
      CatalogService.getVariant(config.width, product?.id) ||
      CatalogService.getVariants(product?.id)?.[0] ||
      VANITY_VARIANTS.find((v) => v.id === '31') ||
      VANITY_VARIANTS[0],
    [config.width, product]
  );

  useEffect(() => {
    if (activeView === 'collection') {
      document.title = `Bathroom vanities — ${BRAND_CONFIG.brandName}`;
    } else if (activeVariant) {
      document.title = `${activeVariant.name} (SKU ${activeVariant.sku}) — ${BRAND_CONFIG.brandName}`;
    }
  }, [activeView, activeVariant]);

  const eligibility = useMemo(
    () => CatalogService.evaluateEligibility(product, activeVariant, config),
    [product, activeVariant, config]
  );
  const isInStock = config.tab === 'in-stock' && !eligibility?.isCustomized;
  const pricing = useMemo(
    () => PricingService.calculatePrice(config, { rebateRate: isInStock ? 0.11 : 0 }),
    [config, isInStock]
  );
  const activeChannel = CHANNELS.find((c) => c.id === config.tab) || CHANNELS[0];

  const activeSignature = useMemo(() => buildConfigSignature(config), [config]);
  const isSaved = useMemo(
    () => savedDesigns.some((entry) => entry.signature === activeSignature),
    [savedDesigns, activeSignature]
  );
  const hasUnsavedChanges = Boolean(openedSavedBaseSignature && openedSavedBaseSignature !== activeSignature);

  const handleSelectProduct = useCallback((productId, widthId = null, finishId = null) => {
    const targetProd = CatalogService.getProduct(productId) || CatalogService.getProduct('everdale-vanity');
    if (!targetProd) return;
    const nextPatch = {
      product: targetProd.id,
      purchaseMode: targetProd.sellingCategory || 'combo',
      width: widthId || targetProd.defaultVariantId || '31',
      depth: targetProd.defaultDepth || '19',
      finish: finishId || targetProd.defaultFinish || 'evergreen-fog',
      hardware: targetProd.defaultHardware || 'antique-brass',
      countertop: targetProd.defaultCountertop || 'white-engineered-stone',
      backsplash: 'included',
      faucet: 'centerset-4',
      faucetFinish: targetProd.defaultHardware || 'antique-brass',
      mirror: targetProd.defaultMirror || 'rectangle',
      frame: targetProd.defaultFrame || 'match-vanity',
      wall: targetProd.defaultWall || 'microcement',
      floor: targetProd.defaultFloor || 'checker',
      tab: 'in-stock',
    };
    const validated = validateConfiguration({ ...DEFAULT_CONFIG, ...nextPatch });
    setConfig(validated.config);
    setOpenedSavedBaseSignature(null);
    setActiveHotspot(null);
    setActiveView('pdp');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const updateConfig = useCallback(
    (patch) => {
      if (patch?.lighting) {
        setDayNightMode(patch.lighting === 'evening' ? 'night' : 'day');
      }
      setConfig((prev) => {
        const merged = { ...prev, ...patch, sceneMode: 'room' };
        const validated = validateConfiguration(merged);
        const nextConfig = { ...validated.config, sceneMode: 'room' };

        if (Object.keys(patch).some((k) => ['finish', 'hardware', 'countertop', 'backsplash', 'faucet', 'faucetFinish', 'width'].includes(k))) {
          const nextProd = CatalogService.getProduct(nextConfig.product);
          const nextVar = CatalogService.getVariant(nextConfig.width, nextProd?.id);
          const nextElig = CatalogService.evaluateEligibility(nextProd, nextVar, nextConfig);
          const nextIsInStock = nextConfig.tab === 'in-stock' && !nextElig?.isCustomized;
          const nextPricing = PricingService.calculatePrice(nextConfig, {
            rebateRate: nextIsInStock ? 0.11 : 0,
          });

          const changedName =
            patch.finish
              ? CABINET_FINISHES.find((f) => f.id === nextConfig.finish)?.name
              : patch.hardware
                ? HARDWARE_FINISHES.find((h) => h.id === nextConfig.hardware)?.name
                : patch.countertop
                  ? COUNTERTOP_FINISHES.find((c) => c.id === nextConfig.countertop)?.name
                  : patch.faucet
                    ? FAUCET_OPTIONS.find((f) => f.id === nextConfig.faucet)?.name
                    : patch.width
                      ? nextVar?.name
                      : 'Configuration';

          const priceText = PricingService.formatCurrency(nextPricing.total, BRAND_CONFIG.currencySymbol);
          const fulfillmentNote =
            nextElig?.isCustomized && prev.tab !== 'quickship'
              ? ` This option is available by custom order. Estimated lead time: ${nextElig.leadTimeWeeks}.`
              : '';
          setLiveAnnouncement(`${changedName} selected. Estimate updated to ${priceText}.${fulfillmentNote}`);
        }

        return nextConfig;
      });
    },
    []
  );

  const handleChangeDayNight = useCallback((mode) => {
    const normalized = mode === 'night' ? 'night' : 'day';
    setDayNightMode(normalized);
    showroomRef.current?.setDayNightMode?.(normalized);
    setConfig((prev) => ({
      ...prev,
      lighting: normalized === 'night' ? 'evening' : 'daylight',
    }));
  }, []);

  // Execute tool calls returned by POST /api/assistant
  const handleApplyToolCalls = useCallback(
    (toolCalls = [], suggestedConfig = null) => {
      const badges = [];
      let appliedConfigUpdate = false;

      const recordConfigBadges = (patch) => {
        if (patch.width) badges.push(`Width → ${patch.width}″`);
        if (patch.finish) {
          const fin = CABINET_FINISHES.find((f) => f.id === patch.finish);
          badges.push(`Finish → ${fin?.name || patch.finish}`);
        }
        if (patch.hardware) {
          const hw = HARDWARE_FINISHES.find((h) => h.id === patch.hardware);
          badges.push(`Hardware → ${hw?.name || patch.hardware}`);
        }
        if (patch.countertop) {
          const ct = COUNTERTOP_FINISHES.find((c) => c.id === patch.countertop);
          badges.push(`Top → ${ct?.name || patch.countertop}`);
        }
        if (patch.mirror) {
          const mir = MIRROR_OPTIONS.find((m) => m.id === patch.mirror);
          badges.push(`Mirror → ${mir?.name || patch.mirror}`);
        }
        if (patch.faucet) {
          const fau = FAUCET_OPTIONS.find((f) => f.id === patch.faucet);
          badges.push(`Faucet → ${fau?.name || patch.faucet}`);
        }
        if (patch.lighting) {
          badges.push(`Lighting → ${patch.lighting}`);
        }
      };

      const allowedKeys = [
        'tab',
        'width',
        'depth',
        'finish',
        'hardware',
        'countertop',
        'backsplash',
        'faucet',
        'faucetFinish',
        'mirror',
        'frame',
        'showDimensions',
        'showTrays',
        'wall',
        'floor',
        'lighting',
        'showProps',
      ];

      for (const call of toolCalls) {
        const name = call.name || call.tool || call.type;
        const args = call.arguments || call.args || call.input || call.payload || {};

        if (name === 'update_configuration' || name === 'updateConfig') {
          const patch = args.config || args.patch || args;
          const cleanPatch = {};
          for (const key of allowedKeys) {
            if (patch[key] !== undefined && patch[key] !== null) {
              cleanPatch[key] = patch[key];
            }
          }
          if (Object.keys(cleanPatch).length > 0) {
            updateConfig(cleanPatch);
            appliedConfigUpdate = true;
            recordConfigBadges(cleanPatch);
          }
        } else if (name === 'recommend_within_budget') {
          if (suggestedConfig && typeof suggestedConfig === 'object') {
            const cleanPatch = {};
            for (const key of allowedKeys) {
              if (suggestedConfig[key] !== undefined && suggestedConfig[key] !== null) {
                cleanPatch[key] = suggestedConfig[key];
              }
            }
            if (Object.keys(cleanPatch).length > 0) {
              updateConfig(cleanPatch);
              appliedConfigUpdate = true;
            }
          }
          if (args.maxBudget) {
            badges.push(`Budget ≤ $${args.maxBudget}`);
          }
        } else if (name === 'set_camera_preset' || name === 'setCameraPreset') {
          const preset = args.preset || args.cameraPreset || args.view;
          if (preset) {
            showroomRef.current?.setCameraPreset?.(preset);
            badges.push(`Camera → ${preset}`);
          }
        } else if (name === 'toggle_drawer' || name === 'setDrawerState') {
          const target = args.target || args.drawer || 'd1';
          const open = typeof args.open === 'boolean' ? args.open : undefined;
          showroomRef.current?.setDrawerState?.(target, open);
          badges.push(
            `Drawer (${target}) → ${open === undefined ? 'Toggled' : open ? 'Open' : 'Closed'}`
          );
        } else if (name === 'set_lighting_mode' || name === 'setDayNightMode') {
          const mode = args.mode || args.lightingMode || 'day';
          if (mode === 'day' || mode === 'night') {
            setDayNightMode(mode);
            showroomRef.current?.setDayNightMode?.(mode);
            const targetPreset = args.preset || (mode === 'night' ? 'evening' : 'daylight');
            updateConfig({ lighting: targetPreset });
            badges.push(`Mood → ${mode === 'night' ? 'Night' : 'Day'}`);
          } else {
            updateConfig({ lighting: mode });
            badges.push(`Lighting → ${mode}`);
          }
        }
      }

      if (!appliedConfigUpdate && suggestedConfig && typeof suggestedConfig === 'object') {
        const diffPatch = {};
        for (const key of allowedKeys) {
          if (suggestedConfig[key] !== undefined && suggestedConfig[key] !== config[key]) {
            diffPatch[key] = suggestedConfig[key];
          }
        }
        if (Object.keys(diffPatch).length > 0) {
          updateConfig(diffPatch);
          recordConfigBadges(diffPatch);
        }
      }

      return badges;
    },
    [config, updateConfig]
  );

  const handleResetStandard = useCallback(() => {
    const p = CatalogService.getProduct(config.product) || CatalogService.getProduct('everdale-vanity');
    setConfig((prev) => ({
      ...prev,
      tab: 'in-stock',
      finish: p?.defaultFinish || DEFAULT_CONFIG.finish,
      hardware: p?.defaultHardware || DEFAULT_CONFIG.hardware,
      countertop: p?.defaultCountertop || DEFAULT_CONFIG.countertop,
      backsplash: DEFAULT_CONFIG.backsplash,
      faucet: DEFAULT_CONFIG.faucet,
      faucetFinish: p?.defaultHardware || DEFAULT_CONFIG.faucetFinish,
    }));
    setActiveHotspot(null);
    showToast('Standard options restored.');
  }, [config.product, showToast]);

  const activeSummaryText = useMemo(
    () =>
      buildPurchasedBreakdownText({
        product,
        variant: activeVariant,
        config,
        pricing,
        eligibility,
      }),
    [product, activeVariant, config, pricing, eligibility]
  );

  const buildBagSummaryLine = useCallback(
    (cfg, prod, variant) => {
      const isSeries = (prod?.sellingCategory || cfg.purchaseMode) === 'series';
      const fin = CABINET_FINISHES.find((f) => f.id === cfg.finish)?.name;
      if (isSeries) {
        return {
          summary: `${fin} finish · ${variant.baseWidthIn}″ W × ${variant.bodyDepthIn}″ D × ${variant.heightIn}″ H cabinet`,
          exclusionsNote: 'Cabinet only. Top, faucet and mirror are not included.',
          productTypeLabel: 'Cabinet only',
        };
      }
      const hw = HARDWARE_FINISHES.find((h) => h.id === cfg.hardware)?.name;
      const ct = COUNTERTOP_FINISHES.find((c) => c.id === cfg.countertop)?.name;
      const fau = FAUCET_OPTIONS.find((f) => f.id === cfg.faucet)?.name;
      const bsText = cfg.countertop !== 'none' && cfg.backsplash === 'included' ? 'w/ 4″ backsplash' : 'without backsplash';
      return {
        summary: `${fin} · ${hw} hardware · ${ct} (${bsText}) · ${fau}`,
        exclusionsNote: null,
        productTypeLabel: 'Vanity with top',
      };
    },
    []
  );

  const handlePrimaryAction = () => {
    if (config.tab !== 'in-stock' || !eligibility?.purchaseEligible || eligibility?.isCustomized) {
      setActiveModal('quote');
      return;
    }

    const meta = buildBagSummaryLine(config, product, activeVariant);
    const entry = {
      id: Date.now(),
      title: activeVariant.name,
      sku: activeVariant.sku,
      channelLabel: activeChannel.label,
      productTypeLabel: meta.productTypeLabel,
      total: pricing.total,
      quantity: 1,
      summary: meta.summary,
      exclusionsNote: meta.exclusionsNote,
      config: { ...config },
    };

    setCartItems((prev) => [entry, ...prev]);
    setActiveModal('cart');
    showToast('Design added to your project.');
  };

  const handleToggleSave = () => {
    if (isSaved) {
      setSavedDesigns((prev) => prev.filter((item) => item.signature !== activeSignature));
      if (openedSavedBaseSignature === activeSignature) {
        setOpenedSavedBaseSignature(null);
      }
      showToast('Removed from saved designs.');
      return;
    }

    const meta = buildBagSummaryLine(config, product, activeVariant);
    const record = {
      id: `saved-${Date.now()}`,
      signature: activeSignature,
      title: activeVariant.name,
      sku: activeVariant.sku,
      productTypeLabel: meta.productTypeLabel,
      summary: meta.summary,
      total: pricing.total,
      savedAtLabel: new Date().toLocaleDateString(),
      config: { ...config },
    };

    setSavedDesigns((prev) => [record, ...prev.filter((d) => d.signature !== activeSignature)]);
    setOpenedSavedBaseSignature(activeSignature);
    showToast('Your design has been saved.');
  };

  const handleOpenSavedDesign = (entry) => {
    if (!entry?.config) return;
    const validated = validateConfiguration(entry.config);
    setConfig(validated.config);
    setOpenedSavedBaseSignature(buildConfigSignature(validated.config));
    setActiveModal(null);
    setActiveHotspot(null);
    setActiveView('pdp');
    window.scrollTo({ top: 0, behavior: 'instant' });
    showToast(`Opened ${entry.title}.`);
  };

  const shareUrl = useMemo(() => buildShareUrl(config), [config]);

  const handleDownloadSpecSheet = (contact = null) => {
    try {
      const content = buildCustomerSpecDocument({
        product,
        variant: activeVariant,
        config,
        pricing,
        eligibility,
        shareUrl,
        contact,
      });
      const prefix = product?.id === 'roslin-series' ? 'StPaul-Roslin' : 'Everdale';
      triggerTextDownload(`${prefix}-${activeVariant.sku}-Specification-Summary.txt`, content);
      showToast(`Specification sheet ready for SKU ${activeVariant.sku}.`);
    } catch {
      showToast("We couldn't prepare the specification sheet. Please try again.");
    }
  };

  const handleDownloadInstallationManual = () => {
    try {
      if (product?.id === 'roslin-series') {
        const link = document.createElement('a');
        link.href = '/assets/specs/StPaul_552309_UseAndCareGuide.pdf';
        link.target = '_blank';
        link.rel = 'noreferrer';
        link.click();
        showToast('Opened St. Paul® Roslin Installation, Use & Care Guide (PDF).');
        return;
      }
      const lines = [
        `${activeVariant?.name || 'Everdale Vanity'} — Installation & Plumbing Guide`,
        `SKU: ${activeVariant?.sku || '605-9531'}`,
        '',
        'INSTALLATION & PLUMBING PREPARATION',
        ...(product?.installationDetails || []),
        '',
        'CARE & MAINTENANCE GUIDELINES',
        ...(product?.careInstructions || []),
      ];
      triggerTextDownload(
        `Everdale-${activeVariant?.sku || '605-9531'}-Installation-Manual.txt`,
        lines.join('\n')
      );
      showToast(`Downloaded installation manual for SKU ${activeVariant?.sku}.`);
    } catch {
      showToast("We couldn't prepare the installation manual. Please try again.");
    }
  };

  const handleExportSpecJson = () => {
    try {
      const isSeriesMode = (product?.sellingCategory || config.purchaseMode) === 'series';
      const hasBacksplash = !isSeriesMode && config.countertop !== 'none' && config.backsplash === 'included';
      const payload = {
        exportedAt: new Date().toISOString(),
        productId: product?.id,
        productType: isSeriesMode ? 'Cabinet only' : 'Vanity with top',
        variantId: activeVariant.variantId,
        sku: activeVariant.sku,
        name: activeVariant.name,
        dimensionsMm: {
          cabinetWidthMm: activeVariant.baseWidthMm,
          cabinetDepthMm: activeVariant.bodyDepthMm,
          cabinetBoxHeightMm: activeVariant.carcassHeightMm,
          ...(isSeriesMode
            ? { compatibleTopWidthMm: activeVariant.topWidthMm, compatibleTopDepthMm: activeVariant.depthMm }
            : {
                overallWidthMm: activeVariant.topWidthMm,
                overallDepthMm: activeVariant.depthMm,
                heightWithoutBacksplashMm: activeVariant.heightMm,
                heightWithBacksplashMm: hasBacksplash
                  ? activeVariant.heightMm + activeVariant.backsplashMm
                  : activeVariant.heightMm,
              }),
        },
        purchasedConfiguration: isSeriesMode
          ? { product: config.product, width: config.width, depth: config.depth, finish: config.finish, tab: config.tab }
          : {
              product: config.product,
              width: config.width,
              depth: config.depth,
              finish: config.finish,
              hardware: config.hardware,
              countertop: config.countertop,
              backsplash: config.countertop === 'none' ? 'none' : config.backsplash,
              faucet: config.faucet,
              faucetFinish: config.faucetFinish,
              tab: config.tab,
            },
        roomPreviewSettings: {
          note: 'Preview only — not included in selection or price',
          mirror: config.mirror,
          frame: config.frame,
          wall: config.wall,
          floor: config.floor,
          lighting: config.lighting,
          showProps: config.showProps,
          ...(isSeriesMode
            ? {
                previewHardware: config.hardware,
                previewCountertop: config.countertop,
                previewBacksplash: config.countertop === 'none' ? 'none' : config.backsplash,
                previewFaucet: config.faucet,
              }
            : {}),
        },
        pricing,
        shareUrl,
      };

      triggerTextDownload(
        `${product?.id === 'roslin-series' ? 'Roslin' : 'Everdale'}-${activeVariant.sku}-Configuration.json`,
        JSON.stringify(payload, null, 2),
        'application/json'
      );
      showToast(`Downloaded configuration data (${activeVariant.sku}).`);
    } catch {
      showToast("We couldn't prepare the configuration file. Please try again.");
    }
  };

  const isSeriesMode = (product?.sellingCategory || config.purchaseMode) === 'series';
  const activeHotspotMeta = getHotspotMeta(activeHotspot, isSeriesMode);
  const mobileSheetOptionSummary = useMemo(() => {
    if (!activeHotspot) return '';
    if (activeHotspot === 'finish') {
      const f = CABINET_FINISHES.find((x) => x.id === config.finish);
      return `${f?.name} · ${f?.priceDelta ? `Add ${PricingService.formatCurrency(f.priceDelta, BRAND_CONFIG.currencySymbol)}` : 'Included'}`;
    }
    if (activeHotspot === 'hardware') {
      const h = HARDWARE_FINISHES.find((x) => x.id === config.hardware);
      return isSeriesMode ? `${h?.name} · Preview only` : `${h?.name} · ${h?.priceDelta ? `Add ${PricingService.formatCurrency(h.priceDelta, BRAND_CONFIG.currencySymbol)}` : 'Included'}`;
    }
    if (activeHotspot === 'countertop') {
      const c = COUNTERTOP_FINISHES.find((x) => x.id === config.countertop);
      return isSeriesMode ? `${c?.name} · Preview only` : `${c?.name} · ${c?.priceDelta ? `Add ${PricingService.formatCurrency(c.priceDelta, BRAND_CONFIG.currencySymbol)}` : 'Included'}`;
    }
    if (activeHotspot === 'faucet') {
      const fau = FAUCET_OPTIONS.find((x) => x.id === config.faucet);
      const delta = (fau?.priceDelta || 0) * (activeVariant?.basinCount === 2 ? 2 : 1);
      return isSeriesMode ? `${fau?.name} · Preview only` : `${fau?.name} · ${delta ? `Add ${PricingService.formatCurrency(delta, BRAND_CONFIG.currencySymbol)}` : 'Included'}`;
    }
    return 'Preview only · Not included in price';
  }, [activeHotspot, config, isSeriesMode, activeVariant]);

  return (
    <div className="app-root">
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      <Header
        activeView={activeView}
        config={config}
        activeVariant={activeVariant}
        cartCount={cartItems.reduce((sum, i) => sum + (i.quantity || 1), 0)}
        savedCount={savedDesigns.length}
        onOpenCollection={() => {
          setActiveHotspot(null);
          setActiveView('collection');
          window.scrollTo({ top: 0, behavior: 'instant' });
        }}
        onOpenCart={() => setActiveModal('cart')}
        onOpenSaved={() => setActiveModal('saved')}
        onOpenAssistant={() => setActiveModal('assistant')}
        onOpenHelp={() => setActiveModal('help')}
        onOpenScan={() => setActiveModal('scan')}
      />

      <ErrorBoundary
        title="Something interrupted this view."
        onRecover={() => setActiveModal(null)}
      >
        {activeView === 'collection' ? (
          <>
            <CollectionPage
              onSelectProduct={handleSelectProduct}
              onOpenScan={() => setActiveModal('scan')}
            />
            <Footer
              activeView="collection"
              onOpenSupport={(tab) => {
                setSupportTab(tab);
                setActiveModal('support');
              }}
            />
          </>
        ) : (
          <>
            <main className="pdp-hero-layout">
              <ShowroomStage
                ref={showroomRef}
                config={config}
                activeVariant={activeVariant}
                isInStock={isInStock}
                activeHotspot={activeHotspot}
                dayNightMode={dayNightMode}
                onChangeDayNight={handleChangeDayNight}
                onSelectHotspot={setActiveHotspot}
                onUpdateConfig={updateConfig}
                onToggleDimensions={() => updateConfig({ showDimensions: !config.showDimensions })}
                onOpenSceneSettings={() => setActiveModal('scene')}
                onOpenShare={() => setActiveModal('share')}
                onOpenAR={() => setActiveModal('ar')}
                onOpenAssistant={() => setActiveModal('assistant')}
                onShowToast={showToast}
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
                onSelectHotspot={setActiveHotspot}
                onUpdateConfig={updateConfig}
                onResetStandard={handleResetStandard}
                onPrimaryAction={handlePrimaryAction}
                onOpenQuote={() => setActiveModal('quote')}
                onToggleSave={handleToggleSave}
                onOpenShare={() => setActiveModal('share')}
                onOpenSceneSettings={() => setActiveModal('scene')}
              />
            </main>

            <ProductDetailsSections
              product={product}
              activeVariant={activeVariant}
              config={config}
              pricing={pricing}
              eligibility={eligibility}
              isSaved={isSaved}
              onPrimaryAction={handlePrimaryAction}
              onToggleSave={handleToggleSave}
              onOpenShare={() => setActiveModal('share')}
              onDownloadSpecSheet={handleDownloadSpecSheet}
              onDownloadInstallationManual={handleDownloadInstallationManual}
              onExportSpecJson={handleExportSpecJson}
            />

            <Footer
              activeView="pdp"
              onOpenSupport={(tab) => {
                setSupportTab(tab);
                setActiveModal('support');
              }}
            />

            {/* Mobile & Tablet Sticky Bottom Action Bar (hidden while bottom sheet is open so Done stays clear) */}
            {!activeHotspot && (
              <div className="mobile-sticky-bar">
                <div>
                  <div className="mobile-sticky-meta">
                    {isSeriesMode ? `${activeVariant.baseWidthIn}″ cabinet only` : activeVariant.shortWidthLabel || activeVariant.label}{' '}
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
                  onClick={handlePrimaryAction}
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
          </>
        )}
      </ErrorBoundary>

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
              onClick={() => setActiveHotspot(null)}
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
                  onClick={() => setActiveHotspot(null)}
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
                  onUpdateConfig={updateConfig}
                />
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Modals & Drawers wrapped in isolated ErrorBoundary */}
      <ErrorBoundary
        title="We couldn’t open that review panel."
        onRecover={() => setActiveModal(null)}
      >
        <AnimatePresence>
          {activeModal === 'scene' && (
            <SceneSettingsModal
              key="scene"
              config={config}
              onUpdateConfig={updateConfig}
              onClose={() => setActiveModal(null)}
            />
          )}

          {activeModal === 'share' && (
            <ShareModal
              key="share"
              activeVariant={activeVariant}
              shareUrl={shareUrl}
              onClose={() => setActiveModal(null)}
              onShowToast={showToast}
            />
          )}

          {activeModal === 'ar' && (
            <ARModal
              key="ar"
              activeVariant={activeVariant}
              config={config}
              shareUrl={shareUrl}
              onLaunchWebXR={async (opts) => {
                setActiveModal(null);
                await showroomRef.current?.startAR(opts);
              }}
              onExportAR={(format, opts) => showroomRef.current?.exportAR(format, opts)}
              onShowToast={showToast}
              onClose={() => setActiveModal(null)}
            />
          )}

          {activeModal === 'help' && (
            <HelpModal
              key="help"
              hasDoors={(activeVariant?.doorCount || 0) > 0}
              onClose={() => setActiveModal(null)}
            />
          )}

          {activeModal === 'scan' && (
            <ScanTagModal
              key="scan"
              onSelectVariantSku={(variant) => {
                if (typeof variant === 'string') {
                  updateConfig({ width: variant });
                  setActiveView('pdp');
                } else if (variant?.productId && variant.productId !== config.product) {
                  handleSelectProduct(variant.productId, variant.id);
                } else if (variant?.id) {
                  updateConfig({ width: variant.id });
                  setActiveView('pdp');
                }
              }}
              onClose={() => setActiveModal(null)}
              onShowToast={showToast}
            />
          )}

          {activeModal === 'assistant' && (
            <AIAssistantDrawer
              key="assistant"
              config={config}
              onApplyToolCalls={handleApplyToolCalls}
              onClose={() => setActiveModal(null)}
              onShowToast={showToast}
            />
          )}

          {activeModal === 'quote' && (
            <QuoteSummaryDrawer
              key="quote"
              config={config}
              shareUrl={shareUrl}
              cartItems={cartItems}
              onRemoveCartItem={(id) => setCartItems((prev) => prev.filter((i) => i.id !== id))}
              onClearCart={() => setCartItems([])}
              onCaptureSnapshot={() => showroomRef.current?.captureSnapshot?.() || null}
              onClose={() => setActiveModal(null)}
              onShowToast={showToast}
            />
          )}

          {activeModal === 'cart' && (
            <CartDrawer
              key="cart"
              items={cartItems}
              onEditItem={(item) => {
                if (item?.config) {
                  const validated = validateConfiguration(item.config);
                  setConfig(validated.config);
                  setActiveView('pdp');
                  setActiveModal(null);
                  showToast(`Editing ${item.title}.`);
                }
              }}
              onDuplicateItem={(item) => {
                const clone = { ...item, id: Date.now() + Math.floor(Math.random() * 1000) };
                setCartItems((prev) => [clone, ...prev]);
                showToast(`Duplicated ${item.title}.`);
              }}
              onUpdateQuantity={(id, nextQty) => {
                setCartItems((prev) =>
                  prev.map((i) => (i.id === id ? { ...i, quantity: nextQty } : i))
                );
              }}
              onRemoveItem={(id) => {
                setCartItems((prev) => prev.filter((i) => i.id !== id));
                showToast('Removed from project.');
              }}
              onClear={() => setCartItems([])}
              onExploreVanities={() => {
                setActiveView('collection');
                window.scrollTo({ top: 0, behavior: 'instant' });
              }}
              onOpenQuoteModal={() => setActiveModal('quote')}
              onDownloadSpecSheet={() => handleDownloadSpecSheet()}
              onExportSpecJson={handleExportSpecJson}
              onClose={() => setActiveModal(null)}
              onShowToast={showToast}
            />
          )}

          {activeModal === 'saved' && (
            <SavedDesignsDrawer
              key="saved"
              savedDesigns={savedDesigns}
              activeSignature={activeSignature}
              onOpenDesign={handleOpenSavedDesign}
              onDuplicateDesign={(entry) => {
                const copy = {
                  ...entry,
                  id: `saved-${Date.now()}`,
                  savedAtLabel: new Date().toLocaleDateString(),
                };
                setSavedDesigns((prev) => [copy, ...prev]);
                showToast(`Duplicated ${entry.title}.`);
              }}
              onRemoveDesign={(id) => {
                setSavedDesigns((prev) => prev.filter((d) => d.id !== id));
                showToast('Removed from saved designs.');
              }}
              onExploreVanities={() => {
                setActiveView('collection');
                window.scrollTo({ top: 0, behavior: 'instant' });
              }}
              onClose={() => setActiveModal(null)}
            />
          )}

          {activeModal === 'support' && (
            <SupportModal
              key="support"
              initialTab={supportTab}
              onClose={() => setActiveModal(null)}
            />
          )}
        </AnimatePresence>
      </ErrorBoundary>

      <AnimatePresence>
        {toastMsg && (
          <motion.div
            className="toast-banner"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.18 }}
          >
            <CheckCircle2 size={16} color="#5de4a4" />
            <span>{toastMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
