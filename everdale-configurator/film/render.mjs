import { bundle } from '@remotion/bundler';
import {
  selectComposition,
  renderMedia,
  renderStill,
} from '@remotion/renderer';
import { resolve, join } from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
const publicDir = fs.mkdtempSync(join(os.tmpdir(), 'vanity-frames-'));
const output = resolve(process.argv[3] || '../Cottage_Studio_export.mp4');
const still = process.argv.includes('--test');
try {
  for (let i = 0; i <= (still ? 0 : 60); i++) {
    const f = 'f' + String(i).padStart(3, '0') + '.png';
    fs.copyFileSync(join(process.argv[2] || 'film/frames', f), join(publicDir, f));
  }
  const serveUrl = await bundle({
    entryPoint: resolve('film/index.jsx'),
    publicDir,
  });
  const opts = { serveUrl, browserExecutable: process.env.CHROMIUM || null };
  const composition = await selectComposition({ ...opts, id: 'CottageStudio' });
  if (still) await renderStill({ ...opts, composition, output, frame: 0 });
  else
    await renderMedia({
      ...opts,
      composition,
      codec: 'h264',
      imageFormat: 'png',
      crf: 16,
      concurrency: 3,
      outputLocation: output,
      muted: true,
      onProgress: ({ renderedFrames: r }) => {
        if (r % 30 === 0) console.log(r);
      },
    });
} finally {
  fs.rmSync(publicDir, { recursive: true, force: true });
}
