import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Eye,
  EyeOff,
  FolderOpen,
  Glasses,
  Maximize2,
  Minimize2,
  Moon,
  Move,
  RotateCcw,
  RotateCw,
  Ruler,
  SlidersHorizontal,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { VanitySceneManager } from '../three/VanitySceneManager';
import { getVariantById, WIDTH_OPTIONS } from '../catalog/index';
import PartOptionsEditor, { getHotspotMeta } from './PartOptionsEditor';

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
    isInStock = true,
    isActive = true,
    activeHotspot = null,
    dayNightMode = 'day',
    onChangeDayNight,
    onSelectHotspot,
    onUpdateConfig,
    onToggleDimensions,
    onOpenSceneSettings,
    onOpenAssistant,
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
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showHotspots, setShowHotspots] = useState(true);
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
  const [vrSupported, setVrSupported] = useState(false);
  const [isVRPresenting, setIsVRPresenting] = useState(false);

  const isRoslin = config?.product === 'roslin-series';
  const isProductView = config?.sceneMode === 'product';
  const variant =
    activeVariant ||
    getVariantById(config?.width, config?.product) ||
    WIDTH_OPTIONS[1];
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
    let mounted = true;
    const checkXR = async () => {
      try {
        if (managerRef.current?.isVRSupported) {
          const supported = await managerRef.current.isVRSupported();
          if (mounted) setVrSupported(Boolean(supported));
          return;
        }
        if (typeof navigator !== 'undefined' && navigator.xr?.isSessionSupported) {
          const supported = await navigator.xr.isSessionSupported('immersive-vr');
          if (mounted) setVrSupported(Boolean(supported));
        }
      } catch {
        if (mounted) setVrSupported(false);
      }
    };
    checkXR();
    return () => {
      mounted = false;
    };
  }, [loading]);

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
      onVRSessionChange: (presenting) => {
        setIsVRPresenting(Boolean(presenting));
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
  }, [activeHotspot, onSelectHotspot, showStorageMenu]);

  const handleRetry3D = () => {
    setLoadError(null);
    setLoading(true);
    setLoadPct(10);
    const widthOpt = getVariantById(config?.width, config?.product) || WIDTH_OPTIONS[1];
    managerRef.current?.loadModel(widthOpt.modelFile || '/models/Everdale_31_Vanity_Interactive.glb', config);
  };

  useImperativeHandle(
    ref,
    () => ({
      captureSnapshot: () => managerRef.current?.captureSnapshot?.() || null,
      setCameraPreset: (presetId) => {
        managerRef.current?.setCameraPreset?.(presetId);
      },
      setDrawerState: (target, open) => {
        managerRef.current?.setDrawerState?.(target, open);
      },
      setDayNightMode: (mode) => {
        managerRef.current?.setDayNightMode?.(mode);
      },
      enterVR: () => managerRef.current?.enterVR?.(),
      isVRSupported: () => vrSupported,
      focusPreset: (presetId, openDrawer = false) => {
        managerRef.current?.setCameraPreset(presetId || 'threeQuarter');
        if (openDrawer) {
          managerRef.current?.openLowerDrawerForInspection();
        }
      },
      resetCamera: () => {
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
    }),
    [vrSupported]
  );

  const handleToggleFullscreen = () => {
    const targetEl = fullscreenTargetRef?.current || localContainerRef.current;
    if (!targetEl) return;
    if (!document.fullscreenElement) {
      targetEl.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  };

  const handleEnterVR = async () => {
    if (isVRPresenting) {
      await managerRef.current?.exitVR?.();
      return;
    }

    const hasNativeXR =
      typeof navigator !== 'undefined' &&
      Boolean(navigator.xr) &&
      typeof navigator.xr.isSessionSupported === 'function';

    if (!hasNativeXR || !vrSupported) {
      onShowToast?.(
        'WebXR VR requires a WebXR-capable browser or headset over HTTPS. Use AR or 3D orbit on desktop.'
      );
      return;
    }

    try {
      const started = await managerRef.current?.enterVR?.();
      if (!started) {
        onShowToast?.('Could not start WebXR VR session on this device.');
      }
    } catch {
      onShowToast?.('Could not start WebXR VR session on this device.');
    }
  };

  const vrTooltip = isVRPresenting
    ? 'Exit WebXR VR Showroom'
    : vrSupported
      ? 'Enter 1:1 WebXR VR Showroom'
      : 'WebXR VR unavailable in this browser (requires WebXR headset/browser over HTTPS)';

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

      {/* Top HUD: Day/Night Lighting Toggle + Enter VR */}
      <div className="viewport-top-hud">
        <div className="viewport-top-actions">
          <div
            className={`day-night-pill ${dayNightMode === 'night' ? 'is-night' : ''}`}
            role="group"
            aria-label="Showroom Day or Night Lighting"
          >
            <button
              type="button"
              className={`day-night-option ${dayNightMode === 'day' ? 'active-day' : ''}`}
              onClick={() => onChangeDayNight?.('day')}
              aria-pressed={dayNightMode === 'day'}
              title="Daylight Showroom Mode"
            >
              <Sun size={13} />
              <span>Day</span>
            </button>
            <button
              type="button"
              className={`day-night-option ${dayNightMode === 'night' ? 'active-night' : ''}`}
              onClick={() => onChangeDayNight?.('night')}
              aria-pressed={dayNightMode === 'night'}
              title="Night Ambience Mode"
            >
              <Moon size={13} />
              <span>Night</span>
            </button>
          </div>

          <button
            type="button"
            className={`glass-pill-btn ${!vrSupported ? 'vr-unsupported' : ''} ${isVRPresenting ? 'ai-accent' : ''}`}
            onClick={handleEnterVR}
            title={vrTooltip}
            aria-label={isVRPresenting ? 'Exit VR Showroom' : 'Enter VR Showroom'}
          >
            <Glasses size={14} />
            <span>{isVRPresenting ? 'Exit VR' : 'Enter VR'}</span>
          </button>
        </div>
      </div>

      {/* Right Compact Toolbar */}
      <div className="floating-toolbar" aria-label="Viewer controls">
        {onOpenAssistant && (
          <div className="toolbar-group">
            <motion.button
              type="button"
              className="tool-icon-btn"
              title="AI Design Concierge"
              aria-label="Open AI Design Concierge"
              onClick={onOpenAssistant}
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.92 }}
              style={{ color: 'var(--brand)' }}
            >
              <Sparkles size={18} />
            </motion.button>
          </div>
        )}

        <div className="toolbar-group">
          <button
            type="button"
            className={`tool-icon-btn hotspot-toggle-mobile-only ${!showHotspots ? 'active' : ''}`}
            title={showHotspots ? 'Hide product labels' : 'Show product labels'}
            aria-label={showHotspots ? 'Hide product labels' : 'Show product labels'}
            aria-pressed={showHotspots}
            onClick={() => setShowHotspots((v) => !v)}
          >
            {showHotspots ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>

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
        </div>

        <div className="toolbar-group">
          <motion.button
            type="button"
            className="tool-icon-btn"
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            onClick={handleToggleFullscreen}
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.92 }}
          >
            {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </motion.button>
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
