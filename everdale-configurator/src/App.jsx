import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, ShoppingCart, FileText } from 'lucide-react';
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
} from './config/productConfig';
import { buildShareUrl, readConfigFromUrl, syncConfigToUrl } from './utils/urlState';
import Header from './components/Header';
import ChannelTabs from './components/ChannelTabs';
import Viewport3D from './components/Viewport3D';
import ConfigPanel from './components/ConfigPanel';
import AIAssistantDrawer from './components/AIAssistantDrawer';
import QuoteSummaryDrawer from './components/QuoteSummaryDrawer';
import {
  ARModal,
  HelpModal,
  ScanTagModal,
  SceneSettingsModal,
  ShareModal,
} from './components/Modals';

export default function App() {
  const viewportRef = useRef(null);
  const [config, setConfig] = useState(() => readConfigFromUrl());
  const [cartItems, setCartItems] = useState([]);
  const [isSaved, setIsSaved] = useState(false);
  const [dayNightMode, setDayNightMode] = useState(() =>
    readConfigFromUrl().lighting === 'evening' ? 'night' : 'day'
  );

  // Active modals & drawers: 'scene' | 'share' | 'ar' | 'help' | 'scan' | 'quote' | 'assistant'
  const [activeModal, setActiveModal] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);

  const showToast = useCallback((message) => {
    setToastMsg(message);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 2800);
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
          setConfig((prev) => ({ ...prev, ...loadedConfig }));
          showToast(`Loaded quote ${quoteId}`);
        }
      })
      .catch(() => {
        // Ignore when offline
      });
  }, [showToast]);

  // Keep browser URL query parameters synced with active selections
  useEffect(() => {
    syncConfigToUrl(config);
  }, [config]);

  const updateConfig = useCallback((patch) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      if (patch.lighting) {
        setDayNightMode(patch.lighting === 'evening' ? 'night' : 'day');
      }
      return next;
    });
  }, []);

  const handleChangeDayNight = useCallback(
    (mode) => {
      const normalized = mode === 'night' ? 'night' : 'day';
      setDayNightMode(normalized);
      viewportRef.current?.setDayNightMode?.(normalized);
      setConfig((prev) => ({
        ...prev,
        lighting: normalized === 'night' ? 'evening' : 'daylight',
      }));
    },
    []
  );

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
            viewportRef.current?.setCameraPreset?.(preset);
            badges.push(`Camera → ${preset}`);
          }
        } else if (name === 'toggle_drawer' || name === 'setDrawerState') {
          const target = args.target || args.drawer || 'd1';
          const open = typeof args.open === 'boolean' ? args.open : undefined;
          viewportRef.current?.setDrawerState?.(target, open);
          badges.push(
            `Drawer (${target}) → ${open === undefined ? 'Toggled' : open ? 'Open' : 'Closed'}`
          );
        } else if (name === 'set_lighting_mode' || name === 'setDayNightMode') {
          const mode = args.mode || args.lightingMode || 'day';
          if (mode === 'day' || mode === 'night') {
            setDayNightMode(mode);
            viewportRef.current?.setDayNightMode?.(mode);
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

  const pricing = useMemo(() => calculatePricing(config), [config]);
  const activeChannel = CHANNELS.find((c) => c.id === config.tab) || CHANNELS[0];
  const activeWidth = WIDTH_OPTIONS.find((w) => w.id === config.width) || WIDTH_OPTIONS[1];

  const handlePrimaryAction = () => {
    const fin = CABINET_FINISHES.find((f) => f.id === config.finish)?.name;
    const hw = HARDWARE_FINISHES.find((h) => h.id === config.hardware)?.name;
    const ct = COUNTERTOP_FINISHES.find((c) => c.id === config.countertop)?.name;
    const fau = FAUCET_OPTIONS.find((f) => f.id === config.faucet)?.name;
    const mir = MIRROR_OPTIONS.find((m) => m.id === config.mirror)?.name;

    const entry = {
      id: Date.now(),
      title: `Everdale ${activeWidth.label} ${activeWidth.basinCount === 2 ? 'Double' : 'Single'} Vanity`,
      sku: activeWidth.sku || PRODUCT_BASE.sku,
      channelLabel: activeChannel.label,
      total: config.tab === 'in-stock' ? pricing.afterRebate : pricing.subtotal,
      summary: `${fin} · ${hw} Hardware · ${ct}${config.backsplash === 'included' ? ' w/ 4″ Backsplash' : ''} · ${fau} · Mirror: ${mir}`,
    };

    setCartItems((prev) => [entry, ...prev]);
    setActiveModal('quote');
    showToast(
      config.tab === 'in-stock'
        ? `Added configured Everdale ${activeWidth.label} Vanity to quote & cart`
        : 'Live quote summary ready'
    );
  };

  const handleToggleSave = () => {
    setIsSaved((prev) => {
      const next = !prev;
      showToast(next ? 'Configuration saved to your project list' : 'Removed from saved list');
      return next;
    });
  };

  const shareUrl = useMemo(() => buildShareUrl(config), [config]);

  return (
    <div className="app-root">
      <Header
        config={config}
        cartCount={cartItems.length}
        onOpenCart={() => setActiveModal('quote')}
        onOpenAssistant={() => setActiveModal('assistant')}
        onOpenHelp={() => setActiveModal('help')}
        onOpenScan={() => setActiveModal('scan')}
        onShowToast={showToast}
      />

      <ChannelTabs
        activeTab={config.tab}
        onChangeTab={(tabId) => updateConfig({ tab: tabId })}
      />

      <main className="configurator-layout">
        <Viewport3D
          ref={viewportRef}
          config={config}
          dayNightMode={dayNightMode}
          onChangeDayNight={handleChangeDayNight}
          onToggleDimensions={() => updateConfig({ showDimensions: !config.showDimensions })}
          onOpenSceneSettings={() => setActiveModal('scene')}
          onOpenShare={() => setActiveModal('share')}
          onOpenAR={() => setActiveModal('ar')}
          onOpenAssistant={() => setActiveModal('assistant')}
          onShowToast={showToast}
        />

        <ConfigPanel
          config={config}
          pricing={pricing}
          isSaved={isSaved}
          onUpdateConfig={updateConfig}
          onPrimaryAction={handlePrimaryAction}
          onOpenQuote={() => setActiveModal('quote')}
          onToggleSave={handleToggleSave}
        />
      </main>

      {/* Mobile Sticky Bottom Action Bar */}
      <div className="mobile-sticky-bar">
        <div>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600 }}>
            {config.tab === 'in-stock' ? 'After Savings*' : 'Configured Est.'}
          </div>
          <div style={{ fontSize: 19, fontWeight: 800, color: 'var(--brand)' }}>
            {BRAND_CONFIG.currencySymbol}
            {(config.tab === 'in-stock' ? pricing.afterRebate : pricing.subtotal).toFixed(2)}
          </div>
        </div>
        <button
          type="button"
          className="btn-primary-cta"
          style={{ padding: '11px 18px', fontSize: 13 }}
          onClick={handlePrimaryAction}
        >
          {config.tab === 'in-stock' ? <ShoppingCart size={15} /> : <FileText size={15} />}
          <span>{activeChannel.ctaLabel}</span>
        </button>
      </div>

      {/* Modals & Drawers with Spring Physics Entrance & Exit */}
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
            shareUrl={shareUrl}
            onClose={() => setActiveModal(null)}
            onShowToast={showToast}
          />
        )}

        {activeModal === 'ar' && (
          <ARModal key="ar" shareUrl={shareUrl} onClose={() => setActiveModal(null)} />
        )}

        {activeModal === 'help' && (
          <HelpModal key="help" onClose={() => setActiveModal(null)} />
        )}

        {activeModal === 'scan' && (
          <ScanTagModal
            key="scan"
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
            onCaptureSnapshot={() => viewportRef.current?.captureSnapshot?.() || null}
            onClose={() => setActiveModal(null)}
            onShowToast={showToast}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toastMsg && (
          <motion.div
            className="toast-banner"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
          >
            <CheckCircle2 size={16} color="#5de4a4" />
            <span>{toastMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
