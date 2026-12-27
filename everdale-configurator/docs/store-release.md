# Store View handoff

## What's included

The source builds on the showroom integration branch at `81501e0`. The opening page offers a film and a guided path through style and package selection. Existing product query links can still open the earlier configurator in the full repository. The application lives in `everdale-configurator`. Run all commands below from that folder.

| Package | Initial experience | Configuration |
| --- | --- | --- |
| Cabinet Only | Six adjacent product displays | Cabinet width, finish, hardware and compatible storage |
| Vanity Combo | Four adjacent displays with a backdrop selector | Cabinet plus vanity top, sink and backsplash |
| Complete Vanity Setup | Individual lifestyle room | Combo with faucet and mirror options |

Select the active product to see it from the front. Return to the showroom to restore the previous camera angle. The controls use the same 3D scene throughout. The individually rendered films show the original finish and styling. Stock, prices and availability are simulated. Hardware and storage are available for compatible special orders.

## Project map

| Location | Purpose |
| --- | --- |
| `src/main.jsx` | Homepage and showroom routing, including the previous product experience |
| `src/showroom` | Guided flow, grid and filters, package cards, media and store navigation |
| `src/showroom/studio` | Camera, geometry, lighting, compatibility, controls and estimate calculations |
| `public/assets/showroom` | Interface photography, graphics, font files and licenses |
| `public/models/studio38` | Cabinet meshes, mobile levels of detail, fallback GLBs, room images and WebM clips |
| `server/index.js` and `api/[...route].js` | Hono server and the hosted API handler |
| `preview-build` and `preview.mjs` | Prebuilt browser code and a local server for quick review |
| `film` and `atelier` | Remotion compositions, reference frames and asset preparation tools |
| `scripts` and `qa` | File integrity checks and Chromium interaction tests |

## Rebuild and verify

```sh
npm ci
npm test
npm run verify:assets
npm run verify:rooms
npm run build
npm run showroom
```

The local preview prefers a freshly built `dist/index.html` and falls back to the included `preview-build/index.html`. The two directories are separate so local development can rebuild without changing the snapshot. The preview shares the media under `public`. Use `npm run dev` for live editing. Use `npm run offline` to write the single-file showroom into the parent directory, replacing a previous export at that path.

With the preview running, optional browser checks use Python 3, Playwright and Chromium in another terminal. The `CHROMIUM` environment variable can point to an installed browser.

```sh
python qa/package_cards.py
python qa/store.py
python qa/flows.py
python qa/matrix.py
python qa/rooms.py
```

The package check compares all three crops at six viewport widths. The store and flow checks cover product travel, grid, filters and return motion. The matrix checks cabinet sizes on a narrow viewport. The room test covers each package and product combination.

## Hosting and data

The configured application root is `everdale-configurator`. The Vite build outputs `dist`. Preserve the SPA rewrite and the server handler when hosting. The showroom calls `POST /api/showroom/estimate` to validate selections and recalculate demo totals. The Vite middleware, the local preview and the repository API use the same calculation. The standalone HTML calculates locally. The new endpoint does not place orders or store customer records.

The separate review ZIP contains the current showroom project and a portable HTML file. It omits the historical media for the earlier storefront and the old repository archives. Use the full GitHub branch for legacy product pages. The current native Blender masters, local quote records, credentials and dependency installations are outside this delivery. A production launch still needs approved catalog data, live order handling and device testing.
