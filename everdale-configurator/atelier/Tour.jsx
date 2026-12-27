import React from 'react';
import {
  AbsoluteFill,
  Composition,
  Img,
  interpolate,
  registerRoot,
  staticFile,
  useCurrentFrame,
} from 'remotion';
const length = 154;
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
function Visit() {
  const index = useCurrentFrame();
  const bay = Math.floor(index / length);
  const t = index % length;
  const [code, label, folder] =
    bay === 0
      ? ['04A', 'Cabinet Only', 'hampton-24-cabinet']
      : ['04B', 'Vanity Combo', 'cambridge-24-combo'];
  const frame = Math.round(
    interpolate(
      t,
      [0, 19, 64, 79, 134, length - 1],
      [0, 0, 45, 45, 100, 100],
      clamp,
    ),
  );
  const opacity = interpolate(
    t,
    [0, 7, length - 8, length - 1],
    [0.15, 1, 1, 0.15],
    clamp,
  );
  return (
    <AbsoluteFill style={{ background: '#1f1714' }}>
      <style>{`@font-face{font-family:V;src:url("${staticFile('serif.woff2')}")}@font-face{font-family:I;src:url("${staticFile('sans.woff2')}")}`}</style>
      <AbsoluteFill style={{ opacity }}>
        <Img
          src={staticFile(
            folder + '/' + String(frame).padStart(2, '0') + '.jpg',
          )}
          style={{ width: '100%', height: '100%' }}
        />
        <AbsoluteFill
          style={{
            background: 'linear-gradient(0deg,#20150bd9,transparent 25%)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: 34,
            left: 50,
            color: '#fff9ed',
          }}
        >
          <div
            style={{
              fontFamily: 'I',
              fontSize: 13,
              fontWeight: 560,
              letterSpacing: 3.2,
              marginBottom: 4,
            }}
          >
            VANITY　/　STORE　　　 {code}
          </div>
          <div style={{ fontFamily: 'V', fontSize: 52, lineHeight: 1.08 }}>
            {label}
          </div>
        </div>
        <div
          style={{
            position: 'absolute',
            right: 50,
            bottom: 47,
            display: 'flex',
            gap: 8,
          }}
        >
          {[0, 1].map((i) => (
            <div
              key={i}
              style={{
                width: 74,
                height: 3,
                background: i === bay ? '#ffe3ad' : '#fffcf355',
              }}
            />
          ))}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
}
registerRoot(() => (
  <Composition
    id="Store-Tour"
    component={Visit}
    width={1280}
    height={720}
    durationInFrames={length * 2}
    fps={30}
  />
));
