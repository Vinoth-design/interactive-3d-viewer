// Prepare one source directory, symlink-free, and render the selected chapters.
// The same composition can be opened for any of the 13 cabinet widths.
import { bundle } from '@remotion/bundler';
import { selectComposition, renderMedia } from '@remotion/renderer';
import { resolve, join } from 'node:path';
import fs from 'node:fs';
const source = resolve(process.argv[2]);
const dest = resolve(process.argv[3]);
const tour = process.argv[4] === '--store';
const ids = tour ? ['Tour'] : process.argv.slice(4);
fs.mkdirSync(dest, { recursive: true });
for (const [from, to] of [
  ['inter', 'sans'],
  ['cormorant-garamond', 'serif'],
]) {
  fs.copyFileSync(
    'public/assets/showroom/' + from + '-latin-wght-normal.woff2',
    join(source, to + '.woff2'),
  );
}
const serveUrl = await bundle({
  entryPoint: resolve(tour ? 'atelier/Tour.jsx' : 'atelier/Reel.jsx'),
  publicDir: source,
});
const opts = {
  serveUrl,
  browserExecutable: process.env.CHROMIUM || null,
  timeoutInMilliseconds: 120000,
};
for (const id of ids) {
  const composition = await selectComposition({
    ...opts,
    id: tour ? 'Store-Tour' : 'Studio-' + id,
  });
  const path = join(dest, tour ? 'Vanity_Store_Walkthrough.mp4' : id + '.mp4');
  await renderMedia({
    ...opts,
    composition,
    codec: 'h264',
    imageFormat: 'jpeg',
    jpegQuality: 96,
    crf: 16,
    scale: process.env.ATELIER_UHD === '1' ? 3 : 1,
    concurrency: process.env.ATELIER_UHD === '1' ? 1 : 2,
    outputLocation: path,
    muted: true,
    onProgress: ({ renderedFrames: r }) => {
      if (r > 0 && r % 54 === 0) console.log(id, r);
    },
  });
  console.log('Exported', path);
}
