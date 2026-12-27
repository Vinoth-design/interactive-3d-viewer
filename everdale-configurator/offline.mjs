import * as esbuild from 'esbuild';
import fs from 'node:fs';
const data = {};
for (const dir of ['assets/showroom', 'models/studio38']) {
  for (const f of fs.readdirSync('public/' + dir)) {
    // The integration branch also has the original full-size Figma PNGs.
    // The showroom uses the WebP copies. Keep the font licenses in the export.
    if (f.endsWith('.glb') || f.endsWith('.png')) continue;
    const path = '/' + dir + '/' + f;
    const mime =
      {
        webp: 'image/webp',
        webm: 'video/webm',
        jpg: 'image/jpeg',
        woff2: 'font/woff2',
        svg: 'image/svg+xml',
      }[f.split('.').at(-1)] || 'application/octet-stream';
    data[path] =
      'data:' +
      mime +
      ';base64,' +
      fs.readFileSync('public' + path).toString('base64');
  }
}
const r = esbuild.buildSync({
  stdin: {
    contents: `import React from 'react';import{createRoot}from'react-dom/client';import{flushSync}from'react-dom';import Page from './src/showroom/Showroom';const root=createRoot(document.getElementById('root'));function draw(){root.render(<Page key={route.href}/>);scrollTo(0,0)}addEventListener('hashchange',()=>{route=parse();if(document.startViewTransition&&!matchMedia('(prefers-reduced-motion: reduce)').matches){document.startViewTransition(()=>flushSync(draw))}else draw()});draw()`,
    resolveDir: process.cwd(),
    loader: 'jsx',
  },
  bundle: true,
  minify: true,
  external: ['/assets/*'],
  format: 'iife',
  write: false,
  outdir: 'out',
  define: {
    'process.env.NODE_ENV': '"production"',
    location: 'route',
    history: 'offlineHistory',
  },
});
const css = r.outputFiles
  .find((x) => x.path.endsWith('.css'))
  .text.replace(/\/assets\/showroom\/[\w.-]+/g, (x) => data[x]);
const js = r.outputFiles.find((x) => x.path.endsWith('.js')).text;
const head = `const media=${JSON.stringify(data)};
function parse(){return new URL(window.location.hash.slice(1)||'/showroom/package','file:///')}
let route=parse();
const offlineHistory={replaceState(a,b,q){window.history.replaceState(null,'','#'+route.pathname+q)}};
document.addEventListener('click',e=>{const a=e.target.closest('a');if(a?.getAttribute('href')?.startsWith('/showroom')){e.preventDefault();window.location.hash=a.getAttribute('href')}});
window.showroomFilm=media['/assets/showroom/atelier.webm'];
window.roomFiles=Object.fromEntries(Object.entries(media).filter(([p])=>p.includes('studio38')).map(([p,x])=>[p.split('/').pop(),x]));
const orig=window.fetch.bind(window);window.fetch=(url,opts)=>orig(media[url]||url,opts);
const attrs=HTMLImageElement.prototype.setAttribute,prop=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
HTMLImageElement.prototype.setAttribute=function(k,v){attrs.call(this,k,k==='src'?(media[v]||v):v)};
Object.defineProperty(HTMLImageElement.prototype,'src',{...prop,set(v){prop.set.call(this,media[v]||v)}});`;
fs.writeFileSync(
  '../Vanity_Store.html',
  '<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Vanity Showroom</title><style>' +
    css +
    '</style><div id=root></div><script>' +
    head +
    js +
    '</script></html>',
);
