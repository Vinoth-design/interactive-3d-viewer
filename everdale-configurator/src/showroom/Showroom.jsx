import React, { useEffect, useState } from 'react';
import { slides, image, styles, packages, models } from './design';
import { collectionsFor } from './catalog';
import Room from './Room';
import './showroom.css';

function Brand() {
  return (
    <a className="brand" href="/showroom">
      Vanity / Showroom
    </a>
  );
}

function Hero() {
  const [slide, select] = useState(0);
  const [paused, pause] = useState(
    () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(() => select((slide + 1) % 4), 7500);
    return () => clearTimeout(timer);
  }, [slide, paused]);
  function jump(i) {
    pause(true);
    select((i + 4) % 4);
  }
  const all = '/showroom/package';
  return (
    <section
      className="hero"
      aria-label="Vanity inspiration"
      style={{
        '--tone': ['48 36 25', '51 38 26', '23 30 43', '53 45 36'][slide],
      }}
    >
      <img
        className="cover"
        src={image(slides[slide][0])}
        alt=""
        fetchPriority="high"
      />
      <header>
        <Brand />
        <a href="/showroom/style">
          <b>Discover</b>
        </a>
        <a href={all}>Collections</a>
      </header>
      <div className="pitch">
        <small>The virtual vanity showroom</small>
        <h1>
          Find your <em>style.</em>
        </h1>
        <p>
          Discover beautifully crafted vanities that bring your personal style
          to life.
        </p>
        <div className="actions">
          <a className="primary" href="/showroom/style">
            Find my style →
          </a>
          <a className="under" href={all}>
            Explore all styles
          </a>
        </div>
      </div>
      <footer aria-label="Slideshow controls">
        <span aria-live={paused ? 'polite' : 'off'}>0{slide + 1} / 04</span>
        <i />
        {slides[slide].slice(1).map((dot, i) => (
          <button
            className="dot"
            key={i}
            aria-label={'Slide ' + (i + 1)}
            aria-pressed={slide === i}
            onClick={() => jump(i)}
          >
            <img src={image(dot, 'svg')} alt="" />
          </button>
        ))}
        <button className="pause" onClick={() => pause(!paused)}>
          {paused ? 'Play' : 'Pause'}
        </button>
        <button
          className="round"
          aria-label="Previous slide"
          onClick={() => jump(slide - 1)}
        >
          ←
        </button>
        <button
          className="round"
          aria-label="Next slide"
          onClick={() => jump(slide + 1)}
        >
          →
        </button>
      </footer>
    </section>
  );
}

function ChoiceCard({ item, index, active, onSelect, isStyle }) {
  const [title, copy, , file, x] = item;
  return (
    <button
      type="button"
      className="choice"
      onClick={onSelect}
      aria-pressed={active}
    >
      <span className="photo">
        <img
          alt=""
          src={image(isStyle ? file : 'db0c8e778f9322c7')}
          style={{
            left: (isStyle ? x : [-0.3, -101.01, -201.71][index]) + '%',
          }}
        />
      </span>
      <span className="caption">
        <strong>{title}</strong>
        <span>{copy}</span>
      </span>
    </button>
  );
}

function Wizard({ isStyle, query }) {
  const initial = styles.findIndex((s) => s[2] === query.get('style'));
  const [choice, choose] = useState(
    isStyle
      ? Math.max(0, initial)
      : packages.findIndex((p) => p[2] === query.get('mode')) < 0
        ? 1
        : packages.findIndex((p) => p[2] === query.get('mode')),
  );
  const style = styles[initial];
  const mode = packages[choice]?.[2];
  function destination() {
    if (isStyle) return '/showroom/package?style=' + styles[choice][2];
    const groups = collectionsFor(models, mode);
    const group = groups.find((g) => g.collection === style?.[2]) || groups[0];
    return '/showroom/view?mode=' + mode + '&model=' + group.variants[0].id;
  }
  return (
    <section className={'wizard ' + (isStyle ? 'styles' : 'packages')}>
      <header>
        <Brand />
        <nav aria-label="Steps">
          <a href="/showroom/style" aria-current={isStyle ? 'step' : undefined}>
            01　Style
          </a>
          <i />
          <a
            href="/showroom/package"
            aria-current={!isStyle ? 'step' : undefined}
          >
            02　Package
          </a>
        </nav>
      </header>
      <div className="intro">
        <h1>
          {isStyle ? (
            <>
              Find your <em>style.</em>
            </>
          ) : (
            <>
              Build Your Vanity <em>Package</em>
            </>
          )}
        </h1>
        <p>
          {isStyle
            ? 'Choose a look to see a matching vanity first, or explore all styles.'
            : style
              ? style[0] +
                '　·　Start with ' +
                style[2] +
                ' or browse the full collection.'
              : 'Choose how much of your vanity you’d like to bring home.'}
        </p>
      </div>
      <div className="choices">
        {(isStyle ? styles : packages).map((item, i) => (
          <ChoiceCard
            key={item[0]}
            item={item}
            index={i}
            active={choice === i}
            onSelect={() => choose(i)}
            isStyle={isStyle}
          />
        ))}
      </div>
      <footer>
        <a href={isStyle ? '/showroom' : '/showroom/style' + location.search}>
          ←　Back to {isStyle ? 'home' : 'style'}
        </a>
        {isStyle && (
          <a className="under" href="/showroom/package">
            Explore all styles
          </a>
        )}
        <a className="primary" href={destination()}>
          {isStyle ? 'Choose package' : 'Enter showroom'}　→
        </a>
      </footer>
    </section>
  );
}

export default function Showroom() {
  const page = location.pathname.replace(/\/$/, '').split('/').pop();
  const query = new URLSearchParams(location.search);
  useEffect(() => {
    document.title =
      ({
        style: 'Find your style',
        package: 'Build your package',
        view: 'Collections',
      }[page] || 'Discover') + ' | Vanity Showroom';
  }, [page]);
  return (
    <main className="vs">
      {page === 'view' ? (
        <Room query={query} Brand={Brand} />
      ) : ['package', 'style'].includes(page) ? (
        <Wizard isStyle={page === 'style'} query={query} />
      ) : (
        <Hero />
      )}
    </main>
  );
}
