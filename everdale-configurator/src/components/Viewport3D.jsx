import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  FolderOpen,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Move,
  RotateCcw,
  RotateCw,
  Ruler,
  Share2,
  SlidersHorizontal,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { VanitySceneManager } from '../three/VanitySceneManager';
import { getVariantById, WIDTH_OPTIONS } from '../catalog/index';
import PartOptionsEditor, { getHotspotMeta } from './PartOptionsEditor';

const CAMERA_VIEWS = [
  { id: 'threeQuarter', label: 'Angled view' },
  { id: 'front', label: 'Front' },
  { id: 'side', label: 'Side' },
  { id: 'top', label: 'Top' },
  { id: 'detail', label: 'Details' },
];

const HOTSPOT_DEFS = [
  { id: 'finish', label: 'Cabinet' },
  { id: 'hardware', label: 'Handles' },
  { id: 'countertop', label: 'Top' },
  { id: 'faucet', label: 'Faucet' },
  { id: 'mirror', label: 'Mirror' },
];

const Viewport3D = React.forwardRef(function Viewport3D(
  {
    config,
    activeVariant,
    isActive = true,
    activeHotspot = null,
    onSelectHotspot,
    onUpdateConfig,
    onToggleDimensions,
    onOpenSceneSettings,
    onOpenShare,
    onOpenAR,
    onSwitchToPhotos,
    onShowToast,
    fullscreenTargetRef,
  },
  ref
) {
  const localContainerRef = useRef(null);
  const hostRef = useRef(null);
  const managerRef = useRef(null);
  const hotspotRefs = useRef({});
  const arHotspotRefs = useRef({});
  const arOverlayRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [switchingVariant, setSwitchingVariant] = useState(false);
  const [loadPct, setLoadPct] = useState(0);
  const [loadError, setLoadError] = useState(null);
  const [activePreset, setActivePreset] = useState('threeQuarter');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showHotspots, setShowHotspots] = useState(true);
  const [showCameraPresets, setShowCameraPresets] = useState(true);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showStorageMenu, setShowStorageMenu] = useState(false);
  const [storageControls, setStorageControls] = useState([]);
  const [arHotspot, setArHotspot] = useState(null);
  const [arState, setArState] = useState({
    active: false,
    placed: false,
    floorDetected: false,
    includeMirror: false,
    drawersOpen: false,
    showHotspots: true,
  });

  const isSeries = config?.purchaseMode === 'series';
  const isRoslin = config?.product === 'roslin-series';
  const isProductView = config?.sceneMode === 'product';
  const variant =
    activeVariant ||
    getVariantById(config?.width, config?.product) ||
    WIDTH_OPTIONS[1];
  const isDouble = variant?.basinCount === 2;
  const hasDoors = (variant?.doorCount || 0) > 0;

  const isTouch =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;

  const syncStorageState = () => {
    if (managerRef.current) {
      setStorageControls(managerRef.current.getStorageControls());
    }
  };

  useEffect(() => {
    if (!hostRef.current) return;

    const manager = new VanitySceneManager(hostRef.current, {
      onLoaded: () => {
        setLoading(false);
        setLoadError(null);
        setLoadPct(100);
        setStorageControls(manager.getStorageControls());
      },
      onProgress: (pct) => setLoadPct(pct),
      onSwitching: (busy) => {
        setSwitchingVariant(busy);
        if (!busy) {
          setStorageControls(manager.getStorageControls());
        }
      },
      onDrawerStateChange: (drawerMap) => {
        const anyOpen = Object.values(drawerMap || {}).some(Boolean);
        setArState((prev) => ({ ...prev, drawersOpen: anyOpen }));
        setStorageControls(manager.getStorageControls());
      },
      onError: () => {
        setLoading(false);
        setLoadError("We couldn't load the 3D view. Your selections are still available.");
      },
    });

    managerRef.current = manager;
    manager.setHotspotElements(hotspotRefs.current);
    manager.setARHotspotElements(arHotspotRefs.current);

    const initialWidthOpt = getVariantById(config?.width, config?.product) || WIDTH_OPTIONS[1];
    const initialModelFile = initialWidthOpt.modelFile || '/models/Everdale_31_Vanity_Interactive.glb';
    manager.loadModel(initialModelFile, config);

    return () => {
      manager.dispose();
      managerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (managerRef.current) {
      managerRef.current.applyConfig(config);
      syncStorageState();
    }
  }, [config]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (showMoreMenu) setShowMoreMenu(false);
        if (showStorageMenu) setShowStorageMenu(false);
        if (activeHotspot && onSelectHotspot) onSelectHotspot(null);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeHotspot, onSelectHotspot, showMoreMenu, showStorageMenu]);

  const handleCameraPreset = (presetId) => {
    setActivePreset(presetId);
    managerRef.current?.setCameraPreset(presetId);
  };

  const handleRetry3D = () => {
    setLoadError(null);
    setLoading(true);
    setLoadPct(10);
    const widthOpt = getVariantById(config?.width, config?.product) || WIDTH_OPTIONS[1];
    managerRef.current?.loadModel(widthOpt.modelFile || '/models/Everdale_31_Vanity_Interactive.glb', config);
  };

  useImperativeHandle(ref, () => ({
    focusPreset: (presetId, openDrawer = false) => {
      setActivePreset(presetId || 'threeQuarter');
      managerRef.current?.setCameraPreset(presetId || 'threeQuarter');
      if (openDrawer) {
        managerRef.current?.openLowerDrawerForInspection();
      }
    },
    resetCamera: () => {
      setActivePreset('threeQuarter');
      managerRef.current?.resetCamera();
    },
    startAR: async (options = {}) => {
      if (!managerRef.current) {
        throw new Error('3D view is not ready yet.');
      }
      const includeMirror = Boolean(options.includeMirror);
      setArState((prev) => ({ ...prev, includeMirror }));
      await managerRef.current.startARSession(arOverlayRef.current, {
        includeMirror,
        onSessionStateChange: (next) => {
          setArState((prev) => ({
            ...prev,
            active: Boolean(next.active),
            placed: Boolean(next.placed),
            floorDetected: Boolean(next.floorDetected),
          }));
        },
      });
    },
    exportAR: async (format = 'glb', options = {}) => {
      if (!managerRef.current) {
        throw new Error('3D view is not ready yet.');
      }
      return managerRef.current.exportARModel(format, options);
    },
  }));

  const handleResetCamera = () => {
    setActivePreset('threeQuarter');
    managerRef.current?.resetCamera();
  };

  const handleSnapshot = () => {
    if (!managerRef.current) {
      onShowToast?.("We couldn't prepare the image. Please try again.");
      return;
    }
    try {
      onShowToast?.('Preparing your image…');
      const dataUrl = managerRef.current.captureSnapshot();
      const link = document.createElement('a');
      link.download = `${isRoslin ? 'Roslin' : 'Everdale'}-${config.width}-${config.finish}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      onShowToast?.('Image ready to download.');
      setShowMoreMenu(false);
    } catch {
      onShowToast?.("We couldn't prepare the image. Please try again.");
    }
  };

  const handleToggleFullscreen = () => {
    const targetEl = fullscreenTargetRef?.current || localContainerRef.current;
    if (!targetEl) return;
    if (!document.fullscreenElement) {
      targetEl.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
    setShowMoreMenu(false);
  };

  const handleHotspotClick = (hotspotId) => {
    if (!onSelectHotspot) return;
    onSelectHotspot(activeHotspot === hotspotId ? null : hotspotId);
  };

  const anyStorageOpen = storageControls.some((s) => s.open);

  return (
    <div
      ref={localContainerRef}
      className={`viewport-stage-layer ${isActive ? 'visible' : 'hidden'}`}
      aria-hidden={!isActive}
    >
      <div ref={hostRef} className="viewport-canvas-host" />

      <AnimatePresence>
        {loading && (
          <motion.div
            className="viewport-loader"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.4, ease: 'easeOut' } }}
          >
            <div className="loader-brand-badge">
              <Sparkles size={13} />
              <span>{isRoslin ? 'St. Paul® Roslin' : 'Everdale Bath Studio'}</span>
            </div>
            <div className="loader-spinner" />
            <div className="loader-progress-track">
              <div
                className="loader-progress-bar"
                style={{ width: `${Math.max(loadPct, 20)}%` }}
              />
            </div>
            <div className="loader-label">
              Loading your 3D view{loadPct > 0 ? ` (${loadPct}%)` : '…'}
            </div>
            <div className="loader-sublabel">
              Explore your vanity from every angle.
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {switchingVariant && !loading && (
        <div className="variant-switch-pill" role="status">
          Updating your vanity…
        </div>
      )}

      {loadError && (
        <div className="viewport-loader" role="alert">
          <div className="loader-label" style={{ color: '#b42318', textAlign: 'center', maxWidth: 320 }}>
            {loadError}
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
            <button type="button" className="btn-primary-cta" onClick={handleRetry3D}>
              <span>Try again</span>
            </button>
            <button type="button" className="btn-secondary-cta" onClick={onSwitchToPhotos}>
              <span>View photos</span>
            </button>
          </div>
        </div>
      )}

      {/* Projected On-Model 3D Hotspot Pins (Mobile / Narrow View) */}
      <div
        className={`hotspot-pins-layer ${showHotspots && !loading && isActive ? 'visible' : 'hidden'}`}
        aria-label="Direct 3D product options"
      >
        {HOTSPOT_DEFS.filter((hs) => !(isProductView && hs.id === 'mirror')).map((hs) => {
          const isSelected = activeHotspot === hs.id;
          return (
            <button
              key={hs.id}
              ref={(el) => {
                hotspotRefs.current[hs.id] = el;
              }}
              type="button"
              className={`hotspot-pin-btn ${isSelected ? 'active' : ''}`}
              onClick={() => handleHotspotClick(hs.id)}
              aria-expanded={isSelected}
              aria-label={`Select ${hs.label}`}
            >
              <span className="hotspot-pin-dot" />
              <span className="hotspot-pin-label">{hs.label}</span>
            </button>
          );
        })}
      </div>

      {/* Top-Left: Product view / Room view + Camera Presets Bar (with single Reset view) */}
      <div className="viewer-top-left-stack">
        <div className="scene-mode-switch" role="tablist" aria-label="Inspection view mode">
          <button
            type="button"
            role="tab"
            aria-selected={isProductView}
            className={`scene-mode-btn ${isProductView ? 'active' : ''}`}
            onClick={() => onUpdateConfig?.({ sceneMode: 'product' })}
          >
            Product view
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!isProductView}
            className={`scene-mode-btn ${!isProductView ? 'active' : ''}`}
            onClick={() => onUpdateConfig?.({ sceneMode: 'room' })}
          >
            Room view
          </button>
        </div>

        <div
          className={`camera-presets-bar ${showCameraPresets ? 'expanded' : 'collapsed'}`}
          role="toolbar"
          aria-label="View angles"
        >
          {(showCameraPresets
            ? CAMERA_VIEWS
            : [CAMERA_VIEWS.find((view) => view.id === activePreset) || CAMERA_VIEWS[0]]
          ).map((view) => (
            <button
              key={view.id}
              type="button"
              className={`preset-pill ${activePreset === view.id ? 'active' : ''}`}
              onClick={() => handleCameraPreset(view.id)}
            >
              {view.label}
            </button>
          ))}

          {showCameraPresets && (
            <button
              type="button"
              className="preset-pill preset-reset"
              onClick={handleResetCamera}
              title="Reset view"
              aria-label="Reset view"
            >
              <RotateCcw size={13} />
              <span>Reset view</span>
            </button>
          )}

          <button
            type="button"
            className="preset-pill preset-chevron-toggle"
            onClick={() => setShowCameraPresets((prev) => !prev)}
            title={showCameraPresets ? 'Hide view options' : 'Show view options'}
            aria-label={showCameraPresets ? 'Hide view options' : 'Show view options'}
            aria-expanded={showCameraPresets}
          >
            {showCameraPresets ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}
          </button>
        </div>
      </div>

      {/* Right Compact Toolbar (Primary Tools + Keyboard Storage Menu + More Menu) */}
      <div className="floating-toolbar" aria-label="Viewer controls">
        <div className="toolbar-group">
          <button
            type="button"
            className="tool-icon-btn"
            title="Zoom in"
            aria-label="Zoom in"
            onClick={() => managerRef.current?.zoom(0.8)}
          >
            <ZoomIn size={17} />
          </button>
          <button
            type="button"
            className="tool-icon-btn"
            title="Zoom out"
            aria-label="Zoom out"
            onClick={() => managerRef.current?.zoom(1.25)}
          >
            <ZoomOut size={17} />
          </button>
        </div>

        <div className="toolbar-group">
          <button
            type="button"
            className={`tool-icon-btn ${config.showDimensions ? 'active' : ''}`}
            title={config.showDimensions ? 'Hide dimensions' : 'Show dimensions'}
            aria-label={config.showDimensions ? 'Hide dimensions' : 'Show dimensions'}
            aria-pressed={config.showDimensions}
            onClick={onToggleDimensions}
          >
            <Ruler size={17} />
          </button>

          <button
            type="button"
            className={`tool-icon-btn ${showStorageMenu || anyStorageOpen ? 'active' : ''}`}
            title="Open or close storage"
            aria-label="Open or close storage"
            aria-expanded={showStorageMenu}
            onClick={() => {
              syncStorageState();
              setShowStorageMenu((v) => !v);
              setShowMoreMenu(false);
            }}
          >
            <FolderOpen size={17} />
          </button>

          <button
            type="button"
            className="tool-icon-btn"
            title="Style the room"
            aria-label="Style the room"
            onClick={() => {
              if (isProductView) onUpdateConfig?.({ sceneMode: 'room' });
              onOpenSceneSettings?.();
            }}
          >
            <SlidersHorizontal size={17} />
          </button>

          <button
            type="button"
            className="tool-icon-btn"
            title="View in your room"
            aria-label="View in your room"
            onClick={onOpenAR}
          >
            <Box size={17} />
          </button>

          <button
            type="button"
            className={`tool-icon-btn ${showMoreMenu ? 'active' : ''}`}
            title="More options"
            aria-label="More options"
            aria-expanded={showMoreMenu}
            onClick={() => {
              setShowMoreMenu((v) => !v);
              setShowStorageMenu(false);
            }}
          >
            <MoreHorizontal size={17} />
          </button>
        </div>

        {/* Keyboard-accessible Storage Popover */}
        {showStorageMenu && (
          <div className="viewer-popover-menu" role="dialog" aria-label="Storage controls">
            <div className="viewer-popover-head">
              <strong>Storage</strong>
              <button
                type="button"
                className="viewer-popover-close"
                onClick={() => setShowStorageMenu(false)}
                aria-label="Close storage controls"
              >
                <X size={13} />
              </button>
            </div>
            <div className="viewer-popover-actions">
              <button
                type="button"
                className="viewer-menu-item primary"
                onClick={() => managerRef.current?.setAllDrawers(!anyStorageOpen)}
              >
                <span>{anyStorageOpen ? 'Close all' : 'Open all'}</span>
              </button>
              {storageControls.map((ctrl) => (
                <button
                  key={ctrl.id}
                  type="button"
                  role="switch"
                  aria-checked={ctrl.open}
                  className={`viewer-menu-item ${ctrl.open ? 'active' : ''}`}
                  onClick={() => managerRef.current?.toggleDrawer(ctrl.id)}
                >
                  <span>{ctrl.label}</span>
                  <small>{ctrl.open ? 'Open' : 'Closed'}</small>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Secondary More Menu (Download image, Share design, Product labels toggle, Fullscreen) */}
        {showMoreMenu && (
          <div className="viewer-popover-menu" role="menu" aria-label="More viewer actions">
            <button
              type="button"
              role="menuitem"
              className="viewer-menu-item"
              onClick={handleSnapshot}
            >
              <Download size={14} />
              <span>Download image</span>
            </button>
            <button
              type="button"
              role="menuitem"
              className="viewer-menu-item"
              onClick={() => {
                setShowMoreMenu(false);
                onOpenShare?.();
              }}
            >
              <Share2 size={14} />
              <span>Share design</span>
            </button>
            <button
              type="button"
              role="menuitem"
              className="viewer-menu-item hotspot-toggle-mobile-only"
              onClick={() => {
                setShowHotspots((v) => !v);
                setShowMoreMenu(false);
              }}
            >
              {showHotspots ? <EyeOff size={14} /> : <Eye size={14} />}
              <span>{showHotspots ? 'Hide product labels' : 'Show product labels'}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              className="viewer-menu-item"
              onClick={handleToggleFullscreen}
            >
              {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              <span>{isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Concise Bottom Viewer Instruction */}
      <div className="viewport-bottom-dock">
        <div className="viewport-hint-pill">
          {isTouch
            ? `Drag to rotate · Pinch to zoom · Tap a ${hasDoors ? 'door or drawer' : 'drawer'} to open it.`
            : `Drag to rotate · Scroll to zoom · Select a ${hasDoors ? 'door or drawer' : 'drawer'} to open it.`}
        </div>
      </div>

      {/* Live WebXR AR DOM Overlay HUD */}
      <div
        ref={arOverlayRef}
        className={`ar-dom-overlay ${arState.active ? 'active' : ''}`}
        aria-hidden={!arState.active}
      >
        {arState.active && (
          <>
            <div
              className={`ar-hotspot-pins-layer ${arState.placed && arState.showHotspots ? 'visible' : 'hidden'}`}
              aria-label="Room preview product options"
            >
              {HOTSPOT_DEFS.map((hs) => {
                const isSelected = arHotspot === hs.id;
                return (
                  <button
                    key={hs.id}
                    ref={(el) => {
                      arHotspotRefs.current[hs.id] = el;
                    }}
                    type="button"
                    className={`hotspot-pin-btn ar-hotspot-pin-btn ar-hud-interactive ${isSelected ? 'active' : ''}`}
                    onClick={() => setArHotspot((prev) => (prev === hs.id ? null : hs.id))}
                    aria-expanded={isSelected}
                    aria-label={`Edit ${hs.label} in room preview`}
                  >
                    <span className="hotspot-pin-dot" />
                    <span className="hotspot-pin-label">{hs.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="ar-hud-top">
              <div className="ar-hud-status ar-hud-interactive">
                <span className={`ar-status-dot ${arState.placed ? 'placed' : arState.floorDetected ? 'ready' : ''}`} />
                <span>
                  {arState.placed
                    ? `Placed · Tap a ${hasDoors ? 'door or drawer' : 'drawer'} to open it`
                    : arState.floorDetected
                      ? 'Floor detected — tap screen to place'
                      : 'Point camera at floor slowly…'}
                </span>
              </div>

              <button
                type="button"
                className="ar-hud-exit ar-hud-interactive"
                onClick={() => {
                  setArHotspot(null);
                  managerRef.current?.stopARSession();
                }}
                aria-label="Exit room preview"
              >
                <X size={16} />
                <span>Exit</span>
              </button>
            </div>

            <div className="ar-hud-bottom-stack">
              {arState.placed && arHotspot && (() => {
                const arMeta = getHotspotMeta(arHotspot, isSeries);
                if (!arMeta) return null;
                return (
                  <div className="ar-option-sheet ar-hud-interactive" role="dialog" aria-label={arMeta.title}>
                    <div className="hotspot-popover-head">
                      <div>
                        <div className="hotspot-popover-title">{arMeta.title}</div>
                        <div className="hotspot-popover-sub">{arMeta.badge}</div>
                      </div>
                      <button
                        type="button"
                        className="sheet-done-btn"
                        onClick={() => setArHotspot(null)}
                      >
                        Done
                      </button>
                    </div>
                    <div className="ar-option-sheet-body">
                      <PartOptionsEditor
                        activeHotspot={arHotspot}
                        config={config}
                        isDouble={isDouble}
                        isSeries={isSeries}
                        onUpdateConfig={(patch) => {
                          onUpdateConfig?.(patch);
                          if (patch?.mirror && patch.mirror !== 'none' && !arState.includeMirror) {
                            setArState((prev) => ({ ...prev, includeMirror: true }));
                            managerRef.current?.setARIncludeMirror(true);
                          }
                        }}
                      />
                    </div>
                  </div>
                );
              })()}

              <div className="ar-hud-bottom ar-hud-interactive">
                {arState.placed && (
                  <div className="ar-hud-swatches" aria-label="Room preview options">
                    {HOTSPOT_DEFS.map((hs) => {
                      const selected = arHotspot === hs.id;
                      return (
                        <button
                          key={hs.id}
                          type="button"
                          className={`ar-part-pill ${selected ? 'active' : ''}`}
                          onClick={() => setArHotspot((prev) => (prev === hs.id ? null : hs.id))}
                        >
                          <span className="ar-part-dot" />
                          <span>{hs.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="ar-hud-actions">
                  <button
                    type="button"
                    className={`ar-hud-btn ${arState.showHotspots ? 'active' : ''}`}
                    disabled={!arState.placed}
                    onClick={() =>
                      setArState((prev) => ({ ...prev, showHotspots: !prev.showHotspots }))
                    }
                  >
                    {arState.showHotspots ? <Eye size={14} /> : <EyeOff size={14} />}
                    <span>Labels</span>
                  </button>
                  <button
                    type="button"
                    className="ar-hud-btn"
                    onClick={() => {
                      setArHotspot(null);
                      managerRef.current?.repositionAR();
                    }}
                  >
                    <Move size={14} />
                    <span>{arState.placed ? 'Re-place' : 'Scanning…'}</span>
                  </button>
                  <button
                    type="button"
                    className="ar-hud-btn"
                    disabled={!arState.placed}
                    onClick={() => managerRef.current?.rotateAR(-Math.PI / 12)}
                  >
                    <RotateCcw size={14} />
                    <span>-15°</span>
                  </button>
                  <button
                    type="button"
                    className="ar-hud-btn"
                    disabled={!arState.placed}
                    onClick={() => managerRef.current?.rotateAR(Math.PI / 12)}
                  >
                    <RotateCw size={14} />
                    <span>+15°</span>
                  </button>
                  <button
                    type="button"
                    className={`ar-hud-btn ${arState.drawersOpen ? 'active' : ''}`}
                    disabled={!arState.placed}
                    onClick={() => {
                      const nextOpen = !arState.drawersOpen;
                      setArState((prev) => ({ ...prev, drawersOpen: nextOpen }));
                      managerRef.current?.setAllDrawers(nextOpen);
                    }}
                  >
                    <span>{arState.drawersOpen ? 'Close storage' : 'Open storage'}</span>
                  </button>
                  <button
                    type="button"
                    className={`ar-hud-btn ${arState.includeMirror ? 'active' : ''}`}
                    onClick={() => {
                      const nextMirror = !arState.includeMirror;
                      setArState((prev) => ({ ...prev, includeMirror: nextMirror }));
                      managerRef.current?.setARIncludeMirror(nextMirror);
                    }}
                  >
                    <span>{arState.includeMirror ? 'Hide mirror' : 'Show mirror'}</span>
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
});

export default Viewport3D;
