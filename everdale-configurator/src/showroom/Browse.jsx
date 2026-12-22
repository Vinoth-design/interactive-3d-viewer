import React, { useEffect, useRef } from 'react';
import {
  Check,
  ChevronDown,
  Heart,
  LayoutGrid,
  SlidersHorizontal,
  ArrowUpRight,
  ArrowRight,
  X,
} from 'lucide-react';
import { packages, scenes, finishes, image } from './design';

const labels = { cabinet: 'cabinets', combo: 'combos', complete: 'setups' };
const titles = {
  cabinet: 'Cabinet Gallery',
  combo: 'Vanity Combos',
  complete: 'Complete Vanity Setups',
};
const finishOf = (mode, group) => {
  const value = finishes[group.collection];
  return mode === 'cabinet' && value.includes('Blue') ? 'Blue' : value;
};

export function RoomNav({ mode, label, Brand, open, overlay, environment }) {
  function trigger(name) {
    return {
      onClick: () => open(name),
      'aria-haspopup': 'dialog',
      'aria-expanded': overlay === name,
    };
  }
  return (
    <>
      <header className="glass">
        <Brand />
        <button className="packageTrigger" {...trigger('Package')}>
          {mode === 'complete' ? 'Complete Setup' : label}
          <ChevronDown size={16} />
        </button>
        <button {...trigger('Saved')}>
          <Heart size={18} /> Saved
        </button>
        <button {...trigger('Grid view')}>
          <LayoutGrid size={17} /> Grid view
        </button>
      </header>
      <div className="tools">
        <button className="glass" {...trigger('Filters')}>
          <SlidersHorizontal size={16} /> Filters
        </button>
        {mode === 'complete' && (
          <button className="glass" {...trigger('Environment')}>
            <span>Environment</span>
            {environment}
            <ChevronDown size={16} />
          </button>
        )}
      </div>
    </>
  );
}

export function Browse({
  mode,
  groups,
  model,
  overlay,
  close,
  open,
  filter,
  setFilter,
  saved,
  toggle,
  choose,
  Thumbnail,
  environment,
  setEnvironment,
  options,
}) {
  const ref = useRef(null);
  const gallery = overlay === 'Grid view';
  const isSaved = overlay === 'Saved';
  const title = gallery
    ? titles[mode]
    : overlay === 'Package' && mode !== 'cabinet'
      ? 'Choose package'
      : overlay;
  const widths = [
    ...new Set(groups.flatMap((g) => g.variants.map((v) => v.width_in))),
  ].sort((a, b) => a - b);
  const colours =
    mode === 'cabinet'
      ? ['Oak', 'Blue', 'Black', 'Grey']
      : ['Oak', 'Deep Blue', 'Black', 'Harbor Blue'];
  const matches = (group, value) =>
    !value ||
    (typeof value === 'number'
      ? group.variants.some((v) => v.width_in === value)
      : finishOf(mode, group) === value);
  const results = groups.filter((g) =>
    isSaved ? g.variants.some((v) => saved.includes(v.id)) : matches(g, filter),
  );
  function show(value) {
    setFilter(value);
    open('Grid view');
  }
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useEffect(() => {
    ref.current.scrollTop = 0;
    ref.current.querySelector('h2').focus({ preventScroll: true });
  }, [overlay]);
  const kind = gallery || isSaved ? 'gallery' : overlay.toLowerCase();
  return (
    <dialog
      ref={ref}
      className={'browse glass ' + kind}
      aria-labelledby="browseTitle"
      onCancel={close}
      onClick={(event) => {
        if (event.target === ref.current) close();
      }}
    >
      <div className="sheet">
        <div className="sheetTitle">
          <h2 tabIndex={-1} id="browseTitle">
            {title}
          </h2>
          {gallery ? (
            <button onClick={close}>
              Showroom <ArrowUpRight size={17} />
            </button>
          ) : (
            <button aria-label="Close" onClick={close}>
              <X size={19} />
            </button>
          )}
        </div>
        {overlay === 'Package' && (
          <div className="packageList">
            {packages.map(([name, , id]) =>
              id === mode ? (
                <button key={id} aria-current="true" onClick={close}>
                  <Check size={16} />
                  {name}
                </button>
              ) : (
                <a
                  key={id}
                  href={'/showroom/view?mode=' + id + '&model=cambridge-30'}
                >
                  {name}
                  <ArrowRight size={16} />
                </a>
              ),
            )}
            <a href={'/showroom/package?mode=' + mode}>
              Compare packages <ArrowUpRight size={16} />
            </a>
          </div>
        )}
        {overlay === 'Environment' && (
          <div className="packageList">
            {options.map(([name, file]) => (
              <button
                key={name}
                aria-pressed={name === environment}
                onClick={() => {
                  setEnvironment(name);
                  close();
                }}
              >
                <img alt="" src={image(file)} />
                {name}
                {name === environment && <Check size={16} />}
              </button>
            ))}
          </div>
        )}
        {overlay === 'Filters' && (
          <>
            {[
              ['Width', widths],
              ['Finish', colours],
            ].map(([heading, values]) => (
              <section key={heading}>
                <small>{heading}</small>
                <div className="facets">
                  {values.map((v) => (
                    <button key={v} onClick={() => show(v)}>
                      {typeof v === 'number' ? v + '″' : v} (
                      {groups.filter((g) => matches(g, v)).length})
                    </button>
                  ))}
                </div>
              </section>
            ))}
            <button className="allResults" onClick={() => show(null)}>
              View all {groups.length} {labels[mode]} <ArrowRight size={17} />
            </button>
          </>
        )}
        {gallery && (
          <div className="tabs">
            {[
              null,
              ...(typeof filter === 'number' ? [filter] : []),
              ...colours,
            ].map((v) => (
              <button
                key={v || 'all'}
                aria-pressed={filter === v}
                onClick={() => show(v)}
              >
                {typeof v === 'number' ? v + '″' : v || 'All ' + labels[mode]}
              </button>
            ))}
            <span role="status">
              {results.length} result{results.length === 1 ? '' : 's'}
            </span>
          </div>
        )}
        {(gallery || isSaved) && (
          <>
            <div className="products">
              {results.map((g) => {
                const index = groups.indexOf(g);
                const widthsShown = g.variants.filter((v) =>
                  isSaved
                    ? saved.includes(v.id)
                    : typeof filter !== 'number' || v.width_in === filter,
                );
                const target =
                  widthsShown.find((v) => v.id === model.id) ||
                  widthsShown.find((v) => saved.includes(v.id)) ||
                  widthsShown[0];
                const marked = saved.includes(target.id);
                return (
                  <article key={g.collection}>
                    <button className="product" onClick={() => choose(target)}>
                      <span className="visual">
                        {mode === 'cabinet' ? (
                          <Thumbnail mode={mode} index={index} />
                        ) : (
                          <img alt="" src={image(scenes[mode][index])} />
                        )}
                      </span>
                      <strong>
                        {g.collection} <ArrowUpRight size={18} />
                      </strong>
                      <span>
                        {finishes[g.collection]}　|　
                        {widthsShown.map((v) => v.width_in + '″').join(', ')}
                      </span>
                    </button>
                    <button
                      className="favorite"
                      aria-label={
                        'Save ' +
                        g.collection +
                        ' ' +
                        target.width_in +
                        ' inches'
                      }
                      aria-pressed={marked}
                      onClick={() =>
                        toggle(target.id, marked ? [target.id] : [])
                      }
                    >
                      <Heart
                        size={19}
                        fill={marked ? 'currentColor' : 'none'}
                      />
                    </button>
                  </article>
                );
              })}
            </div>
            {!results.length && (
              <p>Use the heart in Grid view to save a design.</p>
            )}
            {mode === 'combo' && (
              <p>
                Each combo includes a cabinet, countertop and sink. Backdrops
                are for display only.
              </p>
            )}
            {mode === 'complete' && (
              <p>
                Includes the cabinet, vanity top, sink, faucet and mirror.
                Decorative accessories are shown for styling.
              </p>
            )}
          </>
        )}
      </div>
    </dialog>
  );
}
