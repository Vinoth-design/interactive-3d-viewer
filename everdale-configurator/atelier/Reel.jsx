import React from 'react';
import {
  AbsoluteFill,
  Composition,
  Easing,
  Img,
  interpolate,
  registerRoot,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import database from '../src/showroom/studio/data.json';
const order = [
  'cottage-48',
  'cambridge-30',
  'craye-60',
  'hampton-24',
  'stafford-48',
  'hamlet-30',
  'cambridge-48',
  'cottage-30',
  'craye-48',
  'stafford-24',
  'hampton-30',
  'cambridge-24',
  'cottage-60',
];
const labels = ['Cabinet Only', 'Vanity Combo', 'Complete Vanity Setup'];
const packages = ['cabinet', 'combo', 'complete'];
const length = 54;
const block = length * 3;
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
function Catalogue({ id }) {
  const frame = useCurrentFrame();
  const model = database.rows.find((m) => m.id === id);
  const j = Math.floor(frame / length);
  const f = frame % length;
  // Alternate directions so the end pose of every shot lines up with
  // the next package. Each sampled frame is a newly rasterized 3D view.
  const tick = Math.max(0, Math.min(30, f - 10));
  const pathIndex = 2 * (j === 1 ? 30 - tick : tick);
  const target =
    id + '-' + packages[j] + '/' + String(pathIndex).padStart(2, '0') + '.jpg';
  const title = interpolate(
    frame,
    [0, 13, block - 10, block - 1],
    [0, 1, 1, 0],
    { ...clamp, easing: Easing.out(Easing.cubic) },
  );
  const step = interpolate(f, [0, 6, 46, 53], [0, 1, 1, 0], clamp);
  const reveal = interpolate(
    frame,
    [0, 6, block - 6, block - 1],
    [0.25, 1, 1, 0.25],
    clamp,
  );
  const x = interpolate(frame, [0, block - 1], [0, 1], clamp);
  return (
    <AbsoluteFill
      style={{ background: '#201813', fontFamily: 'Inter', color: '#fffaf2' }}
    >
      <style>{`@font-face{font-family:Inter;src:url("${staticFile('sans.woff2')}")}@font-face{font-family:SerifV;src:url("${staticFile('serif.woff2')}")}`}</style>
      <AbsoluteFill style={{ overflow: 'hidden', opacity: reveal }}>
        <Img
          src={staticFile(target)}
          style={{
            position: 'absolute',
            top: '-4.8%',
            left: '-4.8%',
            width: '109.6%',
            height: '109.6%',
          }}
        />
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(0deg,rgba(23,14,8,.65),rgba(23,14,8,.22) 13%,transparent 28%)',
        }}
      />
      <div
        style={{ position: 'absolute', left: 58, bottom: 33, opacity: title }}
      >
        <div
          style={{
            letterSpacing: 3,
            fontSize: 12,
            fontWeight: 540,
            marginBottom: 6,
          }}
        >
          VANITY　/　STUDIO
        </div>
        <div
          style={{
            fontSize: 47,
            fontWeight: 480,
            fontFamily: 'SerifV',
            lineHeight: 1,
          }}
        >
          {model.collection} {model.width_in}″
        </div>
      </div>
      <div
        style={{
          position: 'absolute',
          bottom: 44,
          right: 58,
          width: 324,
          textAlign: 'right',
          fontSize: 20,
          opacity: step * title,
        }}
      >
        {labels[j]}
      </div>
      <div
        style={{
          position: 'absolute',
          right: 58,
          bottom: 31,
          width: 220,
          height: 2,
          background: '#ffffff55',
          opacity: title,
        }}
      >
        <div
          style={{
            width: x * 100 + '%',
            height: '100%',
            backgroundColor: '#ffdcab',
          }}
        />
      </div>
    </AbsoluteFill>
  );
}
function Gallery() {
  return (
    <>
      {order.map((id) => (
        <Composition
          key={id}
          id={'Studio-' + id}
          component={Catalogue}
          durationInFrames={block}
          fps={30}
          width={1280}
          height={720}
          defaultProps={{ id }}
        />
      ))}
    </>
  );
}
registerRoot(Gallery);
