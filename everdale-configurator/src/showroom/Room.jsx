import { Play } from 'lucide-react';
import Live from './studio/Live';
import { Browse, RoomNav } from './Browse';
import React, { useEffect, useRef, useState } from 'react';
import { collectionsFor, resolveSelection } from './catalog';
import {
  models,
  packages,
  finishes,
  image,
  environments,
  surfaces,
  plate,
} from './design';

function Thumbnail({ mode, model }) {
  return (
    <img
      className="mini atelierThumb"
      alt=""
      src={plate(model.id, mode, 'mini')}
    />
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
  const stations = useRef(new Map());
  if (model) stations.current.set(model.collection, model);
  const [overlay, open] = useState('');
  const [details, expand] = useState(!!model && query.get('details') === '1');

  const [filter, setFilter] = useState(null);

  const key = 'vs42-saved-' + mode;
  const [saved, setSaved] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) || [];
    } catch {
      return [];
    }
  });
  const index = groups.findIndex((g) => g.collection === model?.collection);
  const [surface, setSurface] = useState(() =>
    mode === 'combo' && /^[0-4]$/.test(query.get('mood'))
      ? Number(query.get('mood'))
      : 4,
  );
  const [ready, setReady] = useState(false);
  const entry = useRef(null);
  const shared = useRef(query.get('details') === '1' ? query : null);
  const initialMood = query.get('mood');
  const [moods, setMoods] = useState(() =>
    model && /^[0-4]$/.test(initialMood)
      ? { [model.collection]: initialMood }
      : {},
  );
  const [configuration, setConfiguration] = useState(null);
  const mood =
    mode === 'combo' ? String(surface) : (moods[model?.collection] ?? '4');
  const selectMood = (value) => {
    if (mode === 'combo') setSurface(Number(value));
    setMoods((prev) => ({ ...prev, [model.collection]: value }));
  };
  const active = useRef(null);
  useEffect(() => {
    if (!model) return;
    if (!details)
      history.replaceState(
        null,
        '',
        '?mode=' + mode + '&model=' + model.id + '&mood=' + mood + (location.hash === '#fps' ? '#fps' : ''),
      );
    const item = active.current;
    if (item)
      item.parentElement.scrollLeft =
        item.offsetLeft -
        (item.parentElement.clientWidth - item.offsetWidth) / 2;
  }, [mode, model, details, mood]);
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
  const shown = groups;
  const options =
    mode === 'complete'
      ? [[environments[index], plate(model.id, mode)], alternatives[index]]
      : [];
  const [environment] = options[mood === '4' ? 0 : 1] || options[0] || [null];
  const choose = (v) => {
    if (model.id !== v.id) {
      setReady(false);
      setConfiguration(null);
      shared.current = null;
      select(v);
      if (v.collection !== name) setSurface(4);
    }
    open('');
  };
  const pick = (g) =>
    choose(
      mode === 'complete'
        ? g.variants.find((v) => v.width_in === model.width_in) || g.variants[0]
        : stations.current.get(g.collection) || g.variants[0],
    );
  const step = (d) => pick(groups[(index + d + groups.length) % groups.length]);
  function toggle(id, remove) {
    const next = remove.length
      ? saved.filter((s) => !remove.includes(s))
      : [...saved, id];
    setSaved(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {}
  }
  const close = () => open('');
  return (
    <section className={'room continuous ' + mode} data-details={details}>
      <Live
        key={mode}
        model={model}
        photo={plate(model.id, mode)}
        mood={mood}
        onMood={selectMood}
        code={shared.current?.get('design')}
        order={shared.current?.get('order')}
        mode={mode}
        details={details}
        onReady={setReady}
        visit={(id) => {
          if (details || ready !== true) return;
          if (id === model.id) expand(true);
          else {
            const target = resolveSelection(models, mode, id);
            if (target) choose(target);
          }
        }}
        saved={saved.includes(model.id)}
        toggle={() =>
          toggle(model.id, saved.includes(model.id) ? [model.id] : [])
        }
        back={() => {
          expand(false);
          requestAnimationFrame(() =>
            entry.current?.focus({ preventScroll: true }),
          );
        }}
        change={(id, next, finish) => {
          if (next !== mode) return;
          const target = group.variants.find((v) => v.id === id);
          if (target && (details || model.id === id)) {
            select(target);
            setConfiguration(finish);
          }
        }}
      />
      <RoomNav
        {...{ mode, label, Brand, environment, overlay }}
        open={(value) => {
          setFilter(null);
          open(value);
        }}
      />
      {mode !== 'complete' &&
        shown.length > 1 &&
        [-1, 1].map((d) => (
          <button
            key={d}
            className={'glass spot ' + (d < 0 ? 'prev' : 'next')}
            data-sign={d}
            title={
              'Go to ' +
              groups[(index + d + groups.length) % groups.length].collection
            }
            aria-label={
              'Go to ' +
              groups[(index + d + groups.length) % groups.length].collection
            }
            onClick={() => step(d)}
          >
            +
          </button>
        ))}
      <div className="summary">
        <div className="glass info">
          <small>
            {mode === 'complete' ? 'Complete Setup' : 'Store view'}
            <span>
              0{index + 1} / 0{groups.length}
            </span>
          </small>
          <h1 aria-live="polite">{name}</h1>

          <div>
            {configuration || finishes[name]}
            {mode === 'cabinet' ? ' texture' : ''}
          </div>
          {mode === 'complete' && (
            <p>Cabinet, top, sink, faucet &amp; mirror</p>
          )}
          {mode === 'combo' && (
            <>
              <p>Vanity top + sink</p>
              <h3>
                Backdrop <span>{surfaces[surface] || 'Original'}</span>
              </h3>
              <div className="tiles">
                {surfaces.map((s, i) => (
                  <button
                    key={s}
                    aria-label={s}
                    aria-pressed={i === surface}
                    onClick={() => selectMood(String(i))}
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
                <button
                  aria-label="Original room"
                  aria-pressed={surface === 4}
                  onClick={() => selectMood('4')}
                >
                  <img
                    src={plate(model.id, mode, 'mini')}
                    className="matching"
                    alt=""
                  />
                  {surface === 4 && <b>✓</b>}
                </button>
              </div>
            </>
          )}
          <button
            className="gold"
            ref={entry}
            disabled={ready !== true}
            onClick={() => expand(true)}
          >
            {ready === true
              ? 'View Details　↗'
              : ready === 'failed'
                ? '3D unavailable'
                : 'Preparing showroom…'}
          </button>
        </div>
        {shown.length > 1 && (
          <div className="arrows" role="group" aria-label="Step through collections">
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
            <button
              className="round glass filmShortcut"
              aria-label={
                'Play ' + name + ' ' + model.width_in + ' inch room film'
              }
              title="Play room film"
              aria-haspopup="dialog"
              onClick={(e) =>
                e.currentTarget
                  .closest('.continuous')
                  .querySelector('.roomPhoto')
                  .dispatchEvent(new Event('show-film'))
              }
            >
              <Play size={15} fill="currentColor" aria-hidden="true" />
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
            <Thumbnail
              mode={mode}
              model={
                g === group
                  ? model
                  : mode !== 'complete'
                    ? stations.current.get(g.collection) || g.variants[0]
                    : g.variants.find((v) => v.width_in === model.width_in) ||
                      g.variants[0]
              }
            />
            {g.collection}
          </button>
        ))}
      </nav>
      {overlay && (
        <Browse
          {...{
            mode,
            groups,
            model,
            overlay,
            open,
            close,
            filter,
            setFilter,
            saved,
            toggle,
            choose,
            Thumbnail,
            environment,
            options,
          }}
          setEnvironment={(v) =>
            selectMood(v === options[0][0] ? '4' : String((index + 1) % 4))
          }
        />
      )}
    </section>
  );
}
const alternatives = [
  ['Olive retreat', '5b6571740c505b52'],
  ['Walnut suite', '5712ba647080ef5f'],
  ['Desert spa', 'f2a55863cbdb8ef0'],
  ['Parisian bath', '75bf8a5d223f0d7b'],
  ['Olive retreat', '5b6571740c505b52'],
  ['Walnut suite', '5712ba647080ef5f'],
];
