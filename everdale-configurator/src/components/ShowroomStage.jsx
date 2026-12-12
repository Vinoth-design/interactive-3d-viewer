import React, { useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Box, ChevronLeft, ChevronRight, Image as ImageIcon, Maximize2, Sparkles } from 'lucide-react';
import { CABINET_FINISHES, CatalogService } from '../catalog/index';
import Viewport3D from './Viewport3D';
import GalleryLightbox from './GalleryLightbox';

function ArCubeIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 7V5a2 2 0 0 1 2-2h2" />
      <path d="M17 3h2a2 2 0 0 1 2 2v2" />
      <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
      <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
      <path d="m12 7 4.5 2.6v5.2L12 17.4l-4.5-2.6V9.6Z" />
      <path d="M12 12.2 16.5 9.6" />
      <path d="M12 12.2v5.2" />
      <path d="M12 12.2 7.5 9.6" />
    </svg>
  );
}

const ShowroomStage = React.forwardRef(function ShowroomStage(
  {
    config,
    activeVariant,
    isInStock = true,
    activeHotspot,
    dayNightMode = 'day',
    onChangeDayNight,
    onSelectHotspot,
    onUpdateConfig,
    onToggleDimensions,
    onOpenSceneSettings,
    onOpenShare,
    onOpenAR,
    onOpenAssistant,
    onShowToast,
  },
  ref
) {
  const stageContainerRef = useRef(null);
  const viewportRef = useRef(null);
  const touchStartX = useRef(null);

  const galleryImages = useMemo(() => {
    return CatalogService.getRenders(config?.product || 'everdale-vanity');
  }, [config?.product]);

  const [mode, setMode] = useState('3d'); // '3d' | 'gallery'
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useImperativeHandle(ref, () => ({
    startAR: async (options) => {
      setMode('3d');
      return viewportRef.current?.startAR(options);
    },
    exportAR: async (format, options) => {
      setMode('3d');
      return viewportRef.current?.exportAR(format, options);
    },
    captureSnapshot: () => viewportRef.current?.captureSnapshot?.() || null,
    setCameraPreset: (preset) => {
      setMode('3d');
      viewportRef.current?.setCameraPreset?.(preset);
    },
    setDrawerState: (target, open) => viewportRef.current?.setDrawerState?.(target, open),
    setDayNightMode: (nextMode) => viewportRef.current?.setDayNightMode?.(nextMode),
    enterVR: () => viewportRef.current?.enterVR?.(),
    isVRSupported: () => viewportRef.current?.isVRSupported?.() || false,
    focusPreset: (preset, openDrawer) => {
      setMode('3d');
      viewportRef.current?.focusPreset?.(preset, openDrawer);
    },
    resetCamera: () => {
      setMode('3d');
      viewportRef.current?.resetCamera?.();
    },
  }));

  const safeIdx = selectedIdx < galleryImages.length ? selectedIdx : 0;
  const activeImage = galleryImages[safeIdx] || galleryImages[0];
  const selectedFinish = CABINET_FINISHES.find((f) => f.id === config?.finish);

  const handleInspectAngleIn3D = (img) => {
    setMode('3d');
    if (img) {
      viewportRef.current?.focusPreset(img.cameraPreset || 'threeQuarter', Boolean(img.openDrawer));
    }
  };

  const handlePrevImage = () => {
    setSelectedIdx((prev) => (prev - 1 + galleryImages.length) % galleryImages.length);
  };

  const handleNextImage = () => {
    setSelectedIdx((prev) => (prev + 1) % galleryImages.length);
  };

  const showReferenceNotice = Boolean(
    activeImage &&
      ((activeImage.referenceFinishId && activeImage.referenceFinishId !== config?.finish) ||
        (activeImage.variantId && activeImage.variantId !== config?.width))
  );

  return (
    <section className="showroom-column" aria-label="Product viewer and photos">
      <div ref={stageContainerRef} className="showroom-hero-stage">
        <div className="stage-mode-toggle" role="tablist" aria-label="View mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === '3d'}
            className={`stage-mode-btn ${mode === '3d' ? 'active' : ''}`}
            onClick={() => setMode('3d')}
          >
            <Box size={14} />
            <span>Interactive 3D</span>
          </button>
          <button
            type="button"
            className="stage-mode-btn"
            onClick={() => onOpenAR?.()}
          >
            <ArCubeIcon />
            <span>View in AR</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'gallery'}
            className={`stage-mode-btn ${mode === 'gallery' ? 'active' : ''}`}
            onClick={() => setMode('gallery')}
          >
            <ImageIcon size={14} />
            <span>Images ({galleryImages.length})</span>
          </button>
        </div>

        <Viewport3D
          ref={viewportRef}
          config={config}
          activeVariant={activeVariant}
          isInStock={isInStock}
          isActive={mode === '3d'}
          activeHotspot={activeHotspot}
          dayNightMode={dayNightMode}
          onChangeDayNight={onChangeDayNight}
          onSelectHotspot={onSelectHotspot}
          onUpdateConfig={onUpdateConfig}
          onToggleDimensions={onToggleDimensions}
          onOpenSceneSettings={onOpenSceneSettings}
          onOpenShare={onOpenShare}
          onOpenAR={onOpenAR}
          onOpenAssistant={onOpenAssistant}
          onSwitchToPhotos={() => setMode('gallery')}
          onShowToast={onShowToast}
          fullscreenTargetRef={stageContainerRef}
        />

        {mode === 'gallery' && activeImage && (
          <div
            className="gallery-stage-layer"
            onTouchStart={(e) => {
              touchStartX.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              if (touchStartX.current === null) return;
              const deltaX = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
              touchStartX.current = null;
              if (Math.abs(deltaX) > 40) {
                if (deltaX > 0) handlePrevImage();
                else handleNextImage();
              }
            }}
          >
            <img
              src={activeImage.path}
              alt={`${activeImage.title} — ${activeImage.referenceFinishName || ''}, ${activeImage.referenceSizeLabel || ''}`}
              className="gallery-stage-img"
              loading="eager"
              onClick={() => setLightboxOpen(true)}
              onError={(e) => {
                if (activeImage.fallbackPath && e.currentTarget.src !== activeImage.fallbackPath) {
                  e.currentTarget.src = activeImage.fallbackPath;
                }
              }}
            />

            <div className="gallery-stage-overlay-top">
              <div className="gallery-source-badge">
                <Sparkles size={12} />
                <span>
                  {showReferenceNotice
                    ? `Reference image: ${activeImage.referenceFinishName || 'Standard'}, ${activeImage.referenceSizeLabel || ''}. Your selected options appear in 3D view.`
                    : `${activeImage.sourceLabel} · ${activeImage.referenceFinishName || selectedFinish?.name || ''}, ${activeImage.referenceSizeLabel || activeVariant?.shortWidthLabel || ''}`}
                </span>
              </div>

              <div className="gallery-stage-actions">
                <button
                  type="button"
                  className="gallery-pill-action primary"
                  onClick={() => handleInspectAngleIn3D(activeImage)}
                >
                  <Box size={14} />
                  <span>View your design in 3D</span>
                </button>
                <button
                  type="button"
                  className="gallery-pill-action"
                  onClick={() => setLightboxOpen(true)}
                  aria-label="Enlarge image"
                  title="Enlarge image"
                >
                  <Maximize2 size={14} />
                </button>
              </div>
            </div>

            {galleryImages.length > 1 && (
              <>
                <button
                  type="button"
                  className="gallery-arrow-btn left"
                  onClick={handlePrevImage}
                  aria-label="Previous image"
                >
                  <ChevronLeft size={20} />
                </button>
                <button
                  type="button"
                  className="gallery-arrow-btn right"
                  onClick={handleNextImage}
                  aria-label="Next image"
                >
                  <ChevronRight size={20} />
                </button>
              </>
            )}

            <div className="gallery-stage-caption">
              <div>
                <strong>{activeImage.title}</strong>
                <span>{activeImage.caption}</span>
              </div>
              <span className="gallery-counter">
                {safeIdx + 1} / {galleryImages.length}
              </span>
            </div>
          </div>
        )}
      </div>

      {lightboxOpen && (
        <GalleryLightbox
          images={galleryImages}
          activeIndex={safeIdx}
          config={config}
          onChangeIndex={setSelectedIdx}
          onClose={() => setLightboxOpen(false)}
          onInspectIn3D={handleInspectAngleIn3D}
        />
      )}
    </section>
  );
});

export default ShowroomStage;
