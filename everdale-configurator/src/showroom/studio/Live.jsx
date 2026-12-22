import React, { useEffect, useRef, useState } from 'react';
import { controlsHTML } from './controls';
import './studio.css';

const modes = ['complete', 'combo', 'cabinet'];
export default function Live({ model, mode, back, change }) {
  const root = useRef(null),
    initial = useRef({ model, mode }),
    [error, setError] = useState(''),
    [attempt, retry] = useState(0);
  const report = useRef(change);
  report.current = change;
  useEffect(() => {
    const host = root.current,
      life = new AbortController();
    const fail = (e) => {
      if (!life.signal.aborted) {
        console.error(e);
        setError(e.message || '3D unavailable');
      }
    };
    host.dataset.ready = 'false';
    host.innerHTML = controlsHTML();
    let current;
    function like(value) {
      const btn = host.querySelector('#like');
      btn.setAttribute('aria-pressed', String(value));
      btn.textContent = value ? '♥' : '♡';
    }
    function update(id, i) {
      const key = 'vs42-saved-' + modes[i];
      if (current?.id === id && current.key === key) return;
      current = { key, id };
      initial.current = { model: { id }, mode: modes[i] };
      report.current(id, modes[i]);
      let ids = [];
      try {
        ids = JSON.parse(localStorage.getItem(key)) || [];
      } catch {}
      like(ids.includes(id));
      host.querySelector('#like').onclick = () => {
        ids = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
        try {
          localStorage.setItem(key, JSON.stringify(ids));
          like(ids.includes(id));
        } catch {
          host.querySelector('#result').textContent = 'Storage unavailable.';
        }
      };
    }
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
    return () => {
      life.abort();
      host.replaceChildren();
    };
  }, [attempt]);
  return (
    <section className="room live">
      <div className="liveRoot" ref={root} />
      <button className="back glass" onClick={back}>
        ←　Back to showroom
      </button>
      {error && (
        <div role="alert" className="glass loadError">
          <h2>3D unavailable</h2>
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
            Retry
          </button>
        </div>
      )}
    </section>
  );
}
