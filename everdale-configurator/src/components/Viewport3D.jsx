import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Box,
  Camera,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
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
  { id: 'threeQuarter', label: '3/4 View' },
  { id: 'front', label: 'Front' },
  { id: 'side', label: 'Side' },
  { id: 'top', label: 'Top' },
  { id: 'detail', label: 'Detail' },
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
  const variant =
    activeVariant ||
    getVariantById(config?.width, config?.product) ||
    WIDTH_OPTIONS[1];
  const isDouble = variant?.basinCount === 2;
  const hasDoors = (variant?.doorCount || 0) > 0;

  useEffect(() => {
    if (!hostRef.current) return;

    const manager = new VanitySceneManager(hostRef.current, {
      onLoaded: () => {
        setLoading(false);
        setLoadPct(100);
      },
      onProgress: (pct) => setLoadPct(pct),
      onSwitching: (busy) => setSwitchingVariant(busy),
      onDrawerStateChange: (drawerMap) => {
        const anyOpen = Object.values(drawerMap || {}).some(Boolean);
        setArState((prev) => ({ ...prev, drawersOpen: anyOpen }));
      },
      onError: () => {
        setLoading(false);
        setLoadError('Unable to load 3D vanity model.');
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
    }
  }, [config]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && activeHotspot && onSelectHotspot) {
        onSelectHotspot(null);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeHotspot, onSelectHotspot]);

  const handleCameraPreset = (presetId) => {
    setActivePreset(presetId);
    managerRef.current?.setCameraPreset(presetId);
    if (presetId === 'drawers') {
      managerRef.current?.openLowerDrawerForInspection();
    }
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
        throw new Error('3D scene is not ready yet.');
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
        throw new Error('3D scene is not ready yet.');
      }
      return managerRef.current.exportARModel(format, options);
    },
  }));

  const handleResetCamera = () => {
    setActivePreset('threeQuarter');
    managerRef.current?.resetCamera();
  };

  const handleSnapshot = () => {
    if (!managerRef.current) return;
    const dataUrl = managerRef.current.captureSnapshot();
    const link = document.createElement('a');
    link.download = `${isRoslin ? 'Roslin' : 'Everdale'}-${config.width}-Vanity-${config.finish}.png`;
    link.href = dataUrl;
    link.click();
    onShowToast('High-resolution PNG snapshot downloaded');
  };

  const handleToggleFullscreen = () => {
    const targetEl = fullscreenTargetRef?.current || localContainerRef.current;
    if (!targetEl) return;
    if (!document.fullscreenElement) {
      targetEl.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  };

  const handleHotspotClick = (hotspotId) => {
    if (!onSelectHotspot) return;
    onSelectHotspot(activeHotspot === hotspotId ? null : hotspotId);
  };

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
            exit={{ opacity: 0, transition: { duration: 0.45, ease: 'easeOut' } }}
          >
            <div className="loader-brand-badge">
              <Sparkles size={13} />
              <span>{isRoslin ? 'St. Paul® Roslin · 3D Showroom' : 'Everdale Bath Studio · 3D Showroom'}</span>
            </div>
            <div className="loader-spinner" />
            <div className="loader-progress-track">
              <div
                className="loader-progress-bar"
                style={{ width: `${Math.max(loadPct, 20)}%` }}
              />
            </div>
            <div className="loader-label">
              Preparing {config.width}″ Interactive Showroom{loadPct > 0 ? ` (${loadPct}%)` : '…'}
            </div>
            <div className="loader-sublabel">
              Real PBR Wood &amp; Stone · Poly Haven Props · Soft Shadows
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {switchingVariant && !loading && (
        <div className="variant-switch-pill" role="status">
          Updating {config.width}″ vanity geometry…
        </div>
      )}

      {loadError && (
        <div className="viewport-loader">
          <div className="loader-label" style={{ color: '#b42318' }}>
            {loadError}
          </div>
        </div>
      )}

      {/* Projected On-Model 3D Hotspot Badges */}
      <div
        className={`hotspot-pins-layer ${showHotspots && !loading && isActive ? 'visible' : 'hidden'}`}
        aria-label="Direct 3D product hotspots"
      >
        {HOTSPOT_DEFS.map((hs) => {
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
              aria-label={`Customize ${hs.label} directly on 3D model`}
              title={`Click to change ${hs.label}`}
            >
              <span className="hotspot-pin-dot" />
              <span className="hotspot-pin-label">{hs.label}</span>
            </button>
          );
        })}
      </div>

      {/* Top-Left Camera Angle Presets with Active Pill + Chevron Expand/Collapse (Desktop & Mobile) */}
      <div
        className={`camera-presets-bar ${showCameraPresets ? 'expanded' : 'collapsed'}`}
        role="toolbar"
        aria-label="3D camera views"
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
            title={`Switch to ${view.label} camera angle`}
          >
            {view.label}
          </button>
        ))}

        {showCameraPresets && (
          <button
            type="button"
            className="preset-pill preset-reset"
            onClick={handleResetCamera}
            title="Reset camera framing"
            aria-label="Reset camera"
          >
            <RotateCcw size={13} />
          </button>
        )}

        <button
          type="button"
          className="preset-pill preset-chevron-toggle"
          onClick={() => setShowCameraPresets((prev) => !prev)}
          title={showCameraPresets ? 'Collapse camera views' : 'Show all camera views'}
          aria-label={showCameraPresets ? 'Hide camera views' : 'Show camera views'}
          aria-expanded={showCameraPresets}
        >
          {showCameraPresets ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}
        </button>
      </div>

      {/* Right Edge Floating Minimal 3D Toolbar */}
      <div className="floating-toolbar" aria-label="3D Viewport Tools">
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
          <button
            type="button"
            className="tool-icon-btn"
            title="Reset camera view"
            aria-label="Reset camera view"
            onClick={handleResetCamera}
          >
            <RotateCcw size={16} />
          </button>
        </div>

        <div className="toolbar-group">
          <button
            type="button"
            className={`tool-icon-btn hotspot-toggle-mobile-only ${showHotspots ? 'active' : ''}`}
            title={showHotspots ? 'Hide 3D Hotspot Badges' : 'Show 3D Hotspot Badges'}
            aria-label={showHotspots ? 'Hide 3D hotspot badges' : 'Show 3D hotspot badges'}
            onClick={() => setShowHotspots((v) => !v)}
          >
            {showHotspots ? <Eye size={17} /> : <EyeOff size={17} />}
          </button>
          <button
            type="button"
            className={`tool-icon-btn ${config.showDimensions ? 'active' : ''}`}
            title="Toggle 3D Dimension Guides"
            aria-label="Toggle 3D dimension guides"
            onClick={onToggleDimensions}
          >
            <Ruler size={17} />
          </button>
          <button
            type="button"
            className="tool-icon-btn"
            title="Room Atmosphere & Staging"
            aria-label="Room atmosphere settings"
            onClick={onOpenSceneSettings}
          >
            <SlidersHorizontal size={17} />
          </button>
          <button
            type="button"
            className="tool-icon-btn"
            title="Download PNG Snapshot"
            aria-label="Download PNG snapshot"
            onClick={handleSnapshot}
          >
            <Camera size={17} />
          </button>
          <button
            type="button"
            className="tool-icon-btn"
            title="Share Configuration Link"
            aria-label="Share configuration link"
            onClick={onOpenShare}
          >
            <Share2 size={17} />
          </button>
          <button
            type="button"
            className="tool-icon-btn"
            title="Place in Your Bathroom (AR)"
            aria-label="Place cabinet in your bathroom with AR"
            onClick={onOpenAR}
          >
            <Box size={17} />
          </button>
          <button
            type="button"
            className="tool-icon-btn"
            title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            onClick={handleToggleFullscreen}
          >
            {isFullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
        </div>
      </div>

      {/* Bottom Interaction Hint */}
      <div className="viewport-bottom-dock">
        <div className="viewport-hint-pill">
          Drag to rotate · Right-drag to pan · Scroll to zoom · {hasDoors ? 'Click doors & drawers in 3D' : 'Click drawers in 3D'}
        </div>
      </div>

      {/* Live WebXR AR DOM Overlay HUD (Phase B) */}
      <div
        ref={arOverlayRef}
        className={`ar-dom-overlay ${arState.active ? 'active' : ''}`}
        aria-hidden={!arState.active}
      >
        {arState.active && (
          <>
            {/* Projected 3D Hotspot Annotations tracked on Placed AR Cabinet */}
            <div
              className={`ar-hotspot-pins-layer ${arState.placed && arState.showHotspots ? 'visible' : 'hidden'}`}
              aria-label="AR cabinet customization hotspots"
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
                    aria-label={`Customize ${hs.label} in AR`}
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
                    ? `${variant.topWidthIn}″ Placed · Tap ${hasDoors ? 'door/drawer' : 'drawer'} to open or pin to edit`
                    : arState.floorDetected
                      ? 'Floor detected — tap screen to place cabinet'
                      : 'Point camera at bathroom floor slowly…'}
                </span>
              </div>

              <button
                type="button"
                className="ar-hud-exit ar-hud-interactive"
                onClick={() => {
                  setArHotspot(null);
                  managerRef.current?.stopARSession();
                }}
                aria-label="Exit AR view"
              >
                <X size={16} />
                <span>Exit AR</span>
              </button>
            </div>

            <div className="ar-hud-bottom-stack">
              {/* Live Option Selector Drawer inside AR View (Full 3D Viewer Options) */}
              {arState.placed && arHotspot && (() => {
                const arMeta = getHotspotMeta(arHotspot, isSeries);
                if (!arMeta) return null;
                return (
                  <div className="ar-option-sheet ar-hud-interactive" role="dialog" aria-label={`${arMeta.title} in AR`}>
                    <div className="hotspot-popover-head">
                      <div>
                        <div className="hotspot-popover-title">{arMeta.title}</div>
                        <div className="hotspot-popover-sub">{arMeta.badge}</div>
                      </div>
                      <button
                        type="button"
                        className="modal-close-btn"
                        style={{ width: 28, height: 28 }}
                        onClick={() => setArHotspot(null)}
                        aria-label="Close AR options"
                      >
                        <X size={14} />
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
                  <div className="ar-hud-swatches" aria-label="Select cabinet part options in AR">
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
                    <span>Hotspots</span>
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
                    <span>
                      {arState.drawersOpen
                        ? hasDoors ? 'Close Doors/Drawers' : 'Close Drawers'
                        : hasDoors ? 'Open Doors/Drawers' : 'Open Drawers'}
                    </span>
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
                    <span>{arState.includeMirror ? 'Mirror On' : 'Mirror Off'}</span>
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
