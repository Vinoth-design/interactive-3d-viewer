// Bake the director's curves into portable data. No React video player,
// decoder or render server runs on the interactive path.
import { Easing, interpolate } from 'remotion';
import fs from 'node:fs';
const curves = {
  orbit: Easing.bezier(0.32, 0.015, 0.24, 1),
  focus: Easing.bezier(0.22, 0.34, 0.18, 1),
  softClose: Easing.bezier(0.24, 0.055, 0.32, 1),
  reveal: Easing.bezier(0.25, 0.08, 0.22, 1),
  dolly: Easing.bezier(0.42, 0.01, 0.33, 1),
};
const motion = Object.fromEntries(
  Object.entries(curves).map(([name, easing]) => [
    name,
    Array.from(
      { length: 241 },
      (_, i) =>
        Math.round(
          interpolate(i, [0, 240], [0, 1], {
            easing,
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          }) * 1e6,
        ) / 1e6,
    ),
  ]),
);
fs.writeFileSync(
  'src/showroom/studio/director.json',
  JSON.stringify(motion) + '\n',
);
