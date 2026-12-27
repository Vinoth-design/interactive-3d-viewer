import React, { useRef, useState } from 'react';
import { Play, X } from 'lucide-react';

const src = () => window.showroomFilm || '/assets/showroom/atelier.webm';
export default function StudioFilm({ onOpen }) {
  const modal = useRef(null);
  const video = useRef(null);
  const [failure, setFailure] = useState(false);
  function play() {
    onOpen?.();
    modal.current.showModal();
    const el = video.current;
    if (!el.getAttribute('src')) el.src = src();
    el.currentTime = 0;
    el.play().catch(() => {});
  }
  return (
    <>
      <button className="filmAction" onClick={play} aria-haspopup="dialog">
        <Play size={14} fill="currentColor" aria-hidden="true" /> Watch studio
        film
      </button>
      <dialog
        ref={modal}
        className="cinema"
        aria-labelledby="film-title"
        onClose={() => video.current.pause()}
        onClick={(e) => {
          if (e.target === modal.current) modal.current.close();
        }}
      >
        <div className="filmBar">
          <span id="film-title">
            Vanity Studio · Three ways to style your room
          </span>
          <button
            aria-label="Close studio film"
            onClick={() => modal.current.close()}
          >
            <X size={20} />
          </button>
        </div>
        {failure && (
          <p>
            Video unavailable in this browser. You can still explore the vanity
            in 3D.
          </p>
        )}
        <video
          ref={video}
          aria-label="The cabinet, vanity combo and complete bathroom collections, filmed from the same camera path"
          muted
          controls
          playsInline
          preload="none"
          onError={() => setFailure(true)}
        />
      </dialog>
    </>
  );
}
