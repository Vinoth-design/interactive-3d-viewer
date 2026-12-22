import React, { useEffect, useRef, useState } from 'react';
import { collectionsFor, resolveSelection } from './catalog';
import {
  models,
  packages,
  finishes,
  scenes,
  image,
  environments,
  surfaces,
  layers,
} from './design';

function Thumbnail({ mode, index }) {
  if (mode === 'complete')
    return <img className="mini" alt="" src={image(scenes.complete[index])} />;
  const cabinet = mode === 'cabinet';
  const crop = cabinet
    ? [
        306.75,
        284.09,
        [-1.07, -103.32, -205.57][index % 3],
        index < 3 ? -21.02 : -163.07,
      ]
    : [
        index % 2 ? 184.47 : 219.06,
        220,
        index % 2 ? -82.89 : 0,
        index < 2 ? -7.25 : -112.55,
      ];
  return (
    <span
      className="mini"
      style={{
        aspectRatio: cabinet ? '116/83.52' : index % 2 ? '140/94' : '118/94',
      }}
    >
      <img
        alt=""
        src={image(cabinet ? '0b6fc45436beefec' : '637cf722c10280f4')}
        style={{
          width: crop[0] + '%',
          height: crop[1] + '%',
          left: crop[2] + '%',
          top: crop[3] + '%',
        }}
      />
    </span>
  );
}

function Overlay({ title, close, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <button className="close" aria-label="Close" onClick={close}>
          ×
        </button>
        <h2>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

const swatches = {
  Oak: '#caa676',
  'Evergreen Fog': '#879989',
  Ivory: '#f4efe6',
  Walnut: '#714e39',
  Grey: '#a4a5a5',
  'Harbor Blue': '#527687',
  'Deep Blue': '#243d50',
  Black: '#282624',
};
function Panel({ group, model, select, label, saved, toggle }) {
  const [order, setOrder] = useState('In Stock');
  const [finish, setFinish] = useState(finishes[group.collection]);
  const [summary, show] = useState(false);
  return (
    <aside className="glass panel">
      <button
        className="heart"
        aria-label="Save selection"
        aria-pressed={saved}
        onClick={toggle}
      >
        {saved ? '♥' : '♡'}
      </button>
      <small>{label}</small>
      <h1>{group.collection}</h1>
      <div className="segment">
        {['In Stock', 'Special Order'].map((o) => (
          <button
            key={o}
            aria-pressed={o === order}
            onClick={() => setOrder(o)}
          >
            {o}
          </button>
        ))}
      </div>
      <h3>
        Cabinet width <span>{model.width_in}″</span>
      </h3>
      <div className="sizes">
        {group.variants.map((v) => (
          <button
            key={v.id}
            aria-pressed={v.id === model.id}
            onClick={() => select(v)}
          >
            {v.width_in}″
          </button>
        ))}
      </div>
      <h3>
        Finish <span>{finish}</span>
      </h3>
      <div className="swatches">
        {[
          ...new Set([
            finishes[group.collection],
            'Oak',
            'Evergreen Fog',
            'Ivory',
            'Walnut',
            'Grey',
          ]),
        ].map((name) => (
          <button
            key={name}
            title={name}
            aria-label={name}
            aria-pressed={finish === name}
            style={{ backgroundColor: swatches[name] }}
            onClick={() => setFinish(name)}
          >
            {finish === name ? '✓' : ''}
          </button>
        ))}
      </div>
      <details>
        <summary>Cabinet dimensions</summary>Available widths ·{' '}
        {group.variants.map((v) => v.width_in + '″').join(' / ')}
      </details>
      <p>
        Design preview · Photography stays fixed as you choose options. Stock
        and ordering are simulated.
      </p>
      <button className="gold" onClick={() => show(true)}>
        {order === 'In Stock' ? 'Add to Cart' : 'Request a Quote'}
      </button>
      {summary && (
        <Overlay
          title={order === 'In Stock' ? 'Cart preview' : 'Quote preview'}
          close={() => show(false)}
        >
          <p>
            {label} · {group.collection} {model.width_in}″ · {finish}
          </p>
          <p>No order or quote has been submitted.</p>
          <button className="primary" onClick={() => show(false)}>
            Continue browsing
          </button>
        </Overlay>
      )}
    </aside>
  );
}

export default function Room({ query, Brand }) {
  const mode = query.get('mode') || 'cabinet';
  const pack = packages.find((p) => p[2] === mode);
  const groups = pack ? collectionsFor(models, mode) : [];
  const [model, select] = useState(
    () =>
      pack &&
      (query.has('model')
        ? resolveSelection(models, mode, query.get('model'))
        : groups[0].variants[0]),
  );
  const [overlay, open] = useState('');
  const [details, expand] = useState(false);
  const [camera, zoom] = useState('Room view');
  const [width, filter] = useState(0);
  const key = 'vs42-saved-' + mode;
  const [saved, setSaved] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) || [];
    } catch {
      return [];
    }
  });
  const index = groups.findIndex((g) => g.collection === model?.collection);
  const [surface, setSurface] = useState(index);
  const active = useRef(null);
  useEffect(() => {
    if (!model) return;
    history.replaceState(null, '', '?mode=' + mode + '&model=' + model.id);
    active.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [mode, model, details]);
  if (!model)
    return (
      <section className="wizard">
        <h1>That size or package is unavailable.</h1>
        <a className="primary" href="/showroom/package">
          Choose package
        </a>
        {groups
          .flatMap((g) => g.variants)
          .map((v) => (
            <button key={v.id} onClick={() => select(v)}>
              {v.collection} {v.width_in}″
            </button>
          ))}
      </section>
    );
  const group = groups[index],
    label = pack[0],
    name = group.collection;
  const shown = groups.filter(
    (g) => !width || g.variants.some((v) => v.width_in === width),
  );
  const pick = (g) => {
    select(g.variants.find((v) => v.width_in === width) || g.variants[0]);
    setSurface(groups.indexOf(g));
    open('');
  };
  const step = (d) =>
    pick(shown[(shown.indexOf(group) + d + shown.length) % shown.length]);
  function toggle() {
    const next = saved.includes(model.id)
      ? saved.filter((s) => s !== model.id)
      : [...saved, model.id];
    setSaved(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {}
  }
  const close = () => open('');
  return (
    <section className={'room ' + mode + (details ? ' expanded' : '')}>
      <div className="stage">
        <div className="scene" data-view={details ? camera : 'Room view'}>
          <img
            className="cover"
            alt={name + ' · ' + label}
            src={image(scenes[mode][index])}
          />
          {mode === 'combo' && layers[surface] && (
            <img className="layer" alt="" src={image(layers[surface])} />
          )}
        </div>
      </div>
      {details ? (
        <>
          <button className="glass back" onClick={() => expand(false)}>
            ←　Back to showroom
          </button>
          <Panel
            group={group}
            model={model}
            select={select}
            label={label}
            saved={saved.includes(model.id)}
            toggle={toggle}
          />
          <div className="glass cameras segment">
            {['Room view', 'Front view', 'Close-up'].map((c) => (
              <button
                key={c}
                onClick={() => zoom(c)}
                aria-pressed={camera === c}
              >
                {c}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <header className="glass">
            <Brand />
            <a href="/showroom/package">
              {mode === 'complete' ? 'Complete Setup' : label} ﹀
            </a>
            <button onClick={() => open('Saved')}>♡ Saved</button>
            <button onClick={() => open('Grid view')}>⊞ Grid view</button>
          </header>
          <div className="tools">
            <button className="glass" onClick={() => open('Filters')}>
              ☷　Filters{width ? ' · ' + width + '″' : ''}
            </button>
            {mode === 'complete' && (
              <button className="glass" onClick={() => open('Environment')}>
                Environment　|　{environments[index]}　⌄
              </button>
            )}
          </div>
          {mode !== 'complete' &&
            shown.length > 1 &&
            [-1, 1].map((d) => (
              <button
                key={d}
                className={'glass spot ' + (d < 0 ? 'prev' : 'next')}
                aria-label={d < 0 ? 'Previous cabinet' : 'Next cabinet'}
                onClick={() => step(d)}
              >
                +
              </button>
            ))}
          <div className="summary">
            <div className="glass info">
              <small>
                {label}
                <span>
                  0{index + 1} / 0{groups.length}
                </span>
              </small>
              <h1 aria-live="polite">{name}</h1>
              <div>
                {finishes[name]}
                {mode === 'cabinet' ? ' texture' : ''}
              </div>
              {mode === 'complete' && (
                <p>Cabinet, top, sink, faucet &amp; mirror</p>
              )}
              {mode === 'combo' && (
                <>
                  <p>White quartz top + sink</p>
                  <h3>
                    Backdrop <span>{surfaces[surface]}</span>
                  </h3>
                  <div className="tiles">
                    {surfaces.map((s, i) => (
                      <button
                        key={s}
                        aria-label={s}
                        aria-pressed={i === surface}
                        onClick={() => setSurface(i)}
                      >
                        <img
                          src={image('04b77a64d9a41e0a')}
                          alt=""
                          style={{
                            left: (i % 2 ? -101.82 : -0.61) + '%',
                            top: (i < 2 ? -0.61 : -101.82) + '%',
                          }}
                        />
                        {i === surface && <b>✓</b>}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <button className="gold" onClick={() => expand(true)}>
                View Details　↗
              </button>
            </div>
            {shown.length > 1 && (
              <div className="arrows">
                <button
                  className="round glass"
                  aria-label="Previous"
                  onClick={() => step(-1)}
                >
                  ‹
                </button>
                <button
                  className="round glass"
                  aria-label="Next"
                  onClick={() => step(1)}
                >
                  ›
                </button>
              </div>
            )}
          </div>
          <nav className="glass rail" aria-label="Collections">
            {shown.map((g) => (
              <button
                key={g.collection}
                ref={g === group ? active : null}
                aria-pressed={g === group}
                onClick={() => pick(g)}
              >
                <Thumbnail mode={mode} index={groups.indexOf(g)} />
                {g.collection}
              </button>
            ))}
          </nav>
        </>
      )}
      {overlay && (
        <Overlay title={overlay} close={close}>
          {overlay === 'Filters' ? (
            <>
              <p>Cabinet width</p>
              {[0, 24, 30, 48, 60].map((w) => (
                <button
                  key={w}
                  aria-pressed={width === w}
                  onClick={() => {
                    const match =
                      groups
                        .flatMap((g) => g.variants)
                        .find(
                          (v) => v.width_in === w && v.collection === name,
                        ) ||
                      groups
                        .flatMap((g) => g.variants)
                        .find((v) => v.width_in === w);
                    filter(w);
                    if (match) {
                      select(match);
                      setSurface(
                        groups.findIndex(
                          (g) => g.collection === match.collection,
                        ),
                      );
                    }
                    close();
                  }}
                >
                  {w ? w + '″' : 'All sizes'}
                </button>
              ))}
            </>
          ) : overlay === 'Saved' ? (
            saved.length ? (
              saved.map((id) => (
                <button
                  key={id}
                  onClick={() => {
                    const v = resolveSelection(models, mode, id);
                    if (v) {
                      filter(0);
                      select(v);
                      setSurface(
                        groups.findIndex((g) => g.collection === v.collection),
                      );
                      close();
                    }
                  }}
                >
                  {id}
                </button>
              ))
            ) : (
              <p>Use the heart in View Details to save a cabinet size.</p>
            )
          ) : (
            shown.map((g) => (
              <button key={g.collection} onClick={() => pick(g)}>
                <Thumbnail mode={mode} index={groups.indexOf(g)} />
                {overlay === 'Environment'
                  ? environments[groups.indexOf(g)] + ' · '
                  : ''}
                {g.collection}
              </button>
            ))
          )}
        </Overlay>
      )}
    </section>
  );
}
