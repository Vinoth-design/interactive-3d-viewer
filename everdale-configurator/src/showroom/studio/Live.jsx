import React, { useEffect, useRef, useState } from 'react';
import { clip, packages, plate } from '../design';
import { controlsHTML } from './controls';
import './studio.css';
import './steps.css';
import { transitionCSS } from './director.js';

const modes = ['complete', 'combo', 'cabinet'];
export default function Live({
  model,
  details,
  onReady,
  visit,
  saved,
  toggle,
  onMood,
  mode,
  back,
  change,
  photo,
  mood,
  code,
  order,
}) {
  const root = useRef(null),
    initial = useRef({ model, mode }),
    [error, setError] = useState(''),
    [attempt, retry] = useState(0);
  const [poster, setPoster] = useState(() =>
    mode==='complete'||details?plate(model.id, mode, details ? '60' : '00'):'/models/studio38/'+mode+'-aisle.webp',
  );
  const report = useRef();
  report.current = { change, onReady, toggle, onMood, visit };
  const backButton = useRef(null);
  useEffect(() => {
    const host = root.current;
    host.dataset.details = String(details);
    host.dispatchEvent(new Event('viewchange'));
    if (details) backButton.current?.focus({ preventScroll: true });
  }, [details, attempt]);
  useEffect(() => {
    const host = root.current;
    host.dataset.mood = /^[0-4]$/.test(mood) ? mood : '4';
    const picker = host.querySelector('#styleChoice');
    if (picker && picker.value !== host.dataset.mood) {
      picker.value = host.dataset.mood;
      picker.onchange();
    }
  }, [mood, attempt]);
  useEffect(() => {
    const host = root.current;
    initial.current = { model, mode };
    if (error) {
      setError('');
      retry((v) => v + 1);
      return;
    }
    host.dispatchEvent(new CustomEvent('productchange', { detail: model.id }));
  }, [model.id]);
  useEffect(() => {
    const host = root.current,
      life = new AbortController();
    const fail = (e) => {
      if (!life.signal.aborted) {
        report.current.onReady('failed');
        host.dataset.photo = 'true';
        host.dataset.ready = 'failed';
        console.error(e);
        setError(e.message || '3D unavailable');
      }
    };
    host.dataset.ready = 'false';
    report.current.onReady(false);
    host.style.setProperty('--reveal', transitionCSS());
    host.innerHTML = controlsHTML();
    host.dataset.photo = 'false';
    host.dataset.details = String(details);
    host.dataset.design = code || '';
    const arParams = new URLSearchParams(location.search);
    host.dataset.openAr = arParams.get('openAR') || '';
    host.dataset.arMirror = arParams.get('includeMirror') || '1';
    host.dataset.special = String(order === 'special');
    host.querySelector('#like').onclick = () => report.current.toggle();
    const photoDialog = host.parentElement.querySelector('.roomPhoto');
    host.querySelector('#returnPhoto').onclick = () => photoDialog.showModal();
    photoDialog.addEventListener(
      'show-film',
      () => {
        photoDialog.showModal();
        photoDialog.querySelector('[data-play]').click();
      },
      { signal: life.signal },
    );
    host.addEventListener(
      'room-style',
      () => report.current.onMood(host.dataset.mood),
      { signal: life.signal },
    );
    host.addEventListener(
      'room-ready',
      () => {
        if (host.dataset.model === initial.current.model.id) {
          report.current.onReady(true);
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              if (!life.signal.aborted) setPoster(null);
            }),
          );
        }
      },
      {
        signal: life.signal,
      },
    );
    host.addEventListener('store-pick', e => report.current.visit(e.detail), {signal:life.signal});
    host.addEventListener('room-busy', () => report.current.onReady(false), {
      signal: life.signal,
    });
    host.querySelector('#full').onclick = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await host.parentElement.requestFullscreen();
      } catch {
        host.querySelector('#result').textContent = 'Fullscreen unavailable.';
      }
    };

    function update(id, i) {
      if (host.dataset.details === 'false' && initial.current.model.id !== id)
        return;
      initial.current = { model: { id }, mode: modes[i] };
      report.current.change(
        id,
        modes[i],
        host.querySelector('#finishName').textContent,
      );
    }
    // A fast pass over the rail should not create a new WebGL context
    // for every intermediate selection. The camera switch never mounts here.
    const start = window.setTimeout(() => {
      import('./engine')
        .then(({ mount }) => {
          if (!life.signal.aborted)
            mount(
              host,
              initial.current.model.id,
              initial.current.mode,
              life.signal,
              update,
              fail,
            );
        })
        .catch(fail);
    }, 0);
    return () => {
      clearTimeout(start);
      life.abort();
      host.replaceChildren();
    };
  }, [attempt]);
  useEffect(() => {
    const like = root.current.querySelector('#like');
    if (like) {
      like.setAttribute('aria-pressed', String(saved));
      like.textContent = saved ? '♥' : '♡';
    }
  }, [saved, attempt]);

  return (
    <section className={'room live ' + mode} data-details={details}>
      <div className="liveRoot" ref={root} />
      {poster && !error && (
        <img
          className="firstLight"
          src={poster}
          fetchpriority="high"
          alt=""
          aria-hidden="true"
        />
      )}
      <dialog
        className="roomPhoto"
        aria-label={model.collection + ' original room'}
        onCancel={(e) => e.currentTarget.querySelector('video').pause()}
        onClose={(e) => {
          const el = e.currentTarget.querySelector('video');
          el.pause();
          el.hidden = true;
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
      >
        <div className="stillTitle">
          <span>
            {model.collection} {model.width_in}″ ·{' '}
            {packages.find((p) => p[2] === mode)[0]}
          </span>
          <button
            data-play
            onClick={(e) => {
              const el = e.currentTarget
                .closest('dialog')
                .querySelector('video');
              if (!el.getAttribute('src')) el.src = clip(model.id, mode);
              el.currentTime = 0;
              el.hidden = false;
              el.play().catch(() => {
                el.controls = true;
              });
            }}
          >
            ▶　Play film
          </button>
          <button
            aria-label="Return to 3D"
            onClick={(e) => e.currentTarget.closest('dialog').close()}
          >
            ×
          </button>
        </div>
        <div className="stillMedia">
          <img
            loading="lazy"
            src={photo}
            alt={model.collection + ' original showroom render'}
          />
          <video
            hidden
            key={model.id + mode}
            muted
            playsInline
            controls
            preload="none"
            aria-label={model.collection + ' original room camera move'}
            onEnded={(e) => (e.currentTarget.hidden = true)}
            onError={(e) => (e.currentTarget.hidden = true)}
          />
        </div>
      </dialog>
      {error && (
        <img className="errorPoster" src={photo} alt={model.collection} />
      )}
      {details && (
        <button ref={backButton} className="back glass" onClick={back}>
          ←　Back to showroom
        </button>
      )}
      {error && (
        <div role="alert" className="glass loadError">
          <h2>
            {model.collection} {model.width_in}″
          </h2>
          <p>Photo view only. 3D is unavailable.</p>
          <p>
            {/WebGL/i.test(error)
              ? 'Enable WebGL 2 and hardware acceleration, then try again.'
              : 'The model could not load. Please try again.'}
          </p>
          <button
            onClick={() => {
              setError('');
              retry((v) => v + 1);
            }}
          >
            Retry 3D
          </button>
        </div>
      )}
    </section>
  );
}
