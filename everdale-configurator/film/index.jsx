import React from 'react';
import {
  AbsoluteFill,
  Composition,
  Img,
  registerRoot,
  staticFile,
  useCurrentFrame,
  interpolate,
  Easing,
} from 'remotion';

function Studio() {
  const frame = useCurrentFrame();
  // Every changing frame has a distinct ray-traced 3D camera pose. No
  // 2D parallax or zoom is used to create the orbit.
  const n = Math.max(0, Math.min(60, frame - 12, 162 - frame));
  const light = interpolate(frame, [0, 60, 105, 174], [1, 1.025, 1.025, 1], {
    easing: Easing.inOut(Easing.sin),
    extrapolateRight: 'clamp',
  });
  return (
    <AbsoluteFill style={{ background: '#352b25', overflow: 'hidden' }}>
      <Img
        src={staticFile('f' + String(n).padStart(3, '0') + '.png')}
        style={{
          position: 'absolute',
          width: '105%',
          height: '105%',
          left: '-4.5%',
          top: '-5%',
          filter: 'contrast(1.085) saturate(1.10) brightness(' + light + ')',
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(ellipse at 48% 42%, transparent 41%, rgba(42,27,13,.125) 100%)',
        }}
      />
    </AbsoluteFill>
  );
}
const Root = () => (
  <Composition
    id="CottageStudio"
    component={Studio}
    fps={30}
    width={1280}
    height={720}
    durationInFrames={175}
  />
);
registerRoot(Root);
