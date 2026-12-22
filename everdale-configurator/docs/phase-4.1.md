# Phase 4.1 · Showroom integration audit

22 December 2026 · Based on main at 727d31d · Application root `everdale-configurator/`

Keep React 18, Vite 6 and Three.js 0.170. Introduce a separate showroom entry under /showroom before mounting the current App. This protects existing product links, URL defaults and saved bags. The work on this branch adds pure selection helpers and an offline library check. It leaves the current entry point and live UI unchanged.

## Screen and asset decisions

[Figma, Page 2](https://www.figma.com/design/DE2bgL1gP6ItK8uC2y3KSu/Interactive-3d-viewer?node-id=30-2) supplies the high fidelity flow. The Page 1 responsive collections are useful layout references. Do not assume those breakpoints fully specify the new showroom.

| Screen | Figma nodes | Proposed application behavior |
| --- | --- | --- |
| Foundations | 32:23 | Scope tokens, type, spacing, panel contrast and focus styles to the new shell. |
| 01 | 39:185, 43:186, 43:210, 43:234 | Four hero images. Load the first before the rest. Support pause, keyboard and reduced motion. |
| 02 | 111:199 | Four style choices plus all styles. The frame title says Find your style, while its heading repeats the package heading. Use Find your style pending copy review. |
| 03 | 49:190–192 | Carry style into the three package cards. Keep package separate from order channel. |
| 04A | 53:196–201 | Cabinet only. Six collections, 13 sizes across them. |
| 04B | 104:404, 104:1451, 104:2418, 104:3385 | Cabinet with top and basin. Four collections, nine variants. Several 04B frames return no child metadata. Inspect visuals before styling controls. |
| 04C | 88:248, 88:1001, 88:1674, 88:2352 | Complete setup. Same four collections. Group top, faucet, mirror and lighting options. |

Show collection navigation along the bottom, product on the left and details on the right at desktop sizes. Use a separate scrollable details section on small screens. Preserve the current camera when changing a finish. Enter front view on product selection.

| Approved collection | Widths in inches | Package visibility |
| --- | --- | --- |
| Hampton | 24, 30 | Cabinet |
| Craye | 48, 60 | All |
| Cambridge | 24, 30, 48 | All |
| Hamlet | 30 | All |
| Stafford | 24, 48 | Cabinet |
| Cottage | 30, 48, 60 | All |

The 36-inch labels in Figma are unsupported. Derive filters from available variants. If a link specifies an unavailable size, show available choices and wait for selection. Never relabel a 30-inch model. Package visibility follows the prototype and still needs separate SKU and inventory approval.

## Integration boundaries

1. **Entry and navigation.** In src/main.jsx select a lazy showroom route before legacy App mounts. Use /showroom, /showroom/style, /showroom/package and /showroom/view?mode=combo&model=cambridge-48. Add history navigation and refresh tests. App.jsx currently syncs its URL and src/utils/urlState.js defaults to Everdale. Keep its series and combo semantics intact. Use cabinet, combo and complete in the new route. Store new user designs under a versioned key separate from everdale_saved_designs_v2.
2. **Catalog.** Use src/showroom/catalog.js with a public projection of manifest38.json. Keep product identity as collection plus width. Recompute valid choices on model or package changes. Hide pull and drawer options for the seven door-only models. Exclude unused parts from quotes. The legacy compatibility and pricing modules encode different products. Reuse their interface patterns only.
3. **Rendering.** Reuse src/three/AssetLoaders.js for Meshopt and HDR, plus Viewport3D's mount/dispose pattern. Its fallback points to Everdale and VanitySceneManager.js selects legacy rooms. Keep both out of the new import path. Port the 3.8 Studio motion37.mjs and curves37.json together to preserve synchronized clips. Keep one active canvas, ignore superseded loads, release old material instances and bound the shared GLTF cache. Never dispose a texture still owned by a cached scene.
4. **Assets.** Stage only approved runtime files under /models/vanities/3.8/ so the existing vercel.json rewrite excludes them. Strip Studio/dist/vanities/ during import. Keep the Blender files, SQLite database, QA files and standalone viewer private. Include room and top transforms from Blender/manifest.json after projection. Separate static room props from purchased items. Generate alternative tops using the reviewed runtime logic. Load a single cabinet tier at a time, using stage width below 760 CSS px for mobile where available. Retry primary then fallback. Avoid preloading every GLB.
5. **Commerce.** Existing src/catalog/options.js uses in-stock and quickship. Confirm business mapping before treating quickship as Special Order. Use Add to cart for verified stock and Request a quote for special orders. The Hono quote store uses local files. Confirm persistence and API hosting before enabling submissions. Keep simulated inventory, pricing and unapproved documentation out of production.

## Verification and limits

From the application root, run `npm ci`, `npm run build`, `npm test` and `node scripts/check-showroom.mjs "/path/to/extracted-library"`. The final argument contains manifest38.json and SHA256SUMS.txt. The check reads local assets without uploading any.

- The production build on the fetched entry point and its import graph passed. Public media were not mirrored. This checks compilation only. The main JS chunk was 1,546 kB minified and 511 kB gzip. Three.js was 577 kB minified. Split 3D, PDF and AR imports away from the hero. Verify the initial network waterfall after integration.
- 22 tests passed across four retrieved or added suites, including five showroom tests. No claim of complete repository test coverage.
- Library checks passed on 86 web files totaling 81,044,144 bytes. These include 32 cabinet GLBs, 26 top and room GLBs, 26 images and two shared resources. Files remain in the approved archive.
- Before launch test physical Android and iOS, cold starts, touch, repeated navigation, memory, keyboard focus, contrast, real pricing and engineering fit. Visual approval covers the supplied 3.8 review.

## Phase 4.2 acceptance

Implement the scoped design system and lazy route shell. Verify the four hero sources, responsive typography, navigation controls and visible focus at 390, 768 and 1440 px. Check that existing PDP links still restore their original products, showroom URLs survive reload, and the new landing route requests no legacy product assets or 3D downloads.
