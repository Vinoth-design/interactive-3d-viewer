# Room production

The current studio uses six collections, 13 cabinet widths, three purchase packages and 39 original room films. The 13 editable Blender scenes travel separately from the website. No Blender file is served from the public folder.

## Scene and filming decisions

Each width reuses its cabinet, room and vanity top meshes from the approved asset library. The architectural details include the timber wall at Cambridge, sea-glass tile at Cottage, fluted wall at Craye, terracotta arch at Hamlet, sage accents at Hampton and framed panels at Stafford. The new shelf, plant, ladder, textiles and sun screen are a shared set design. The product render references supply the style and geometry. There are no measured construction drawings for the surrounding rooms.

The scene includes walls on the far side of the camera for reflections. Camera visibility is disabled on those wall surfaces to let the lens move behind them. The set is intended for the front viewing arc. Cabinet Only and Combo use framed artwork in place of a mirror. No display props are included in a purchase.

Each file contains 183 keyed frames. Frame 1 through 61 show Complete, 62 through 122 show Cabinet Only and 123 through 183 show Combo. Each take starts at an oblique angle and ends square to the product. The cabinet is stationary. Its existing interactive hardware actions are retained in the website GLBs, while Blender freezes the doors and drawers for filming. The purchase packages are switched through keyed visibility. The camera path comes from the same Remotion curve used by the browser.

## What was rendered

Blender 4.3 Cycles produces two physical lighting views per package at 1440 × 810 and eight samples, processed with Open Image Denoise. These views are the source for a pair of depth-tested texture projections. The viewer uses 3D geometry and two visibility buffers to draw the intervening camera angles. The WebGL camera can be interrupted and reversed. Changes to a cabinet, countertop or room release that part to live shading. The unmodified surfaces retain the baked appearance. The source renders in the Studio viewer always show the original product state.

The small clips use the same interactive meshes and 31 camera positions sampled from the 61 Blender keys for each take. The projection can show small edge artifacts, especially on foliage, glass, steep angles and very close views. The mirror uses the reference views and cannot reflect arbitrary new objects. This is a bounded front-facing set. It does not simulate an unrestricted walk through adjacent rooms.

The Remotion catalogue is 1280 × 720 at 30 frames per second. Its three package shots align in alternating directions, with a short hold at the ends. The home film is the first three chapters. The site loads local 960 × 540 VP9 loops on demand for a selected room. The package cards keep their original Figma crops in every selection state. The interactive transition never waits for a video to load.

## Rebuild the website assets

Run commands from the project root. The supplied website works without Blender or a render toolchain. For authoring, use Node 22+, Blender 4.3, Python 3 with Playwright and Chromium, and FFmpeg with WebP and VP9 encoders. Supply CHROMIUM for a custom browser executable. Check [Remotion licensing](https://www.remotion.dev/docs/license) before using the authoring tools in a company workflow.

1. Install project packages with `npm ci`. Run `npm run motion` to generate the portable director curves.
2. For new lighting or set dressing, build the helper `film/denoise.cpp` against Open Image Denoise 1.x. Run `bash atelier/build.sh ../render ../dn` with the output folder and the compiled helper. This script creates private Blender masters, two views per package and the packed scenery. Run in a fresh working copy because asset names are stable across builds.
3. Run `python atelier/record.py ../takes` to sample the real viewer. Add model IDs after the folder to restrict the batch. The script serves public assets on a local loopback port only.
4. Run `bash atelier/browser.sh ../takes cottage-48` for each model ID to update the handoff clips. Run `node atelier/reel.mjs ../takes ../films cottage-48` with all required IDs separated by spaces to generate the corresponding Remotion chapters. The assembly script requires the full set of 13 chapters.
5. Run `python atelier/assemble.py ../films` for the downloadable film. Add `--hero` for the homepage intro. Run `npm run verify:rooms`, `npm test`, `npm run build`, and `npm run offline`.

## Native Cycles mastering

For a full frame-by-frame master, extract the private scenes to a sibling folder and use a fresh output folder. On a system with compatible denoising support, the following example renders the three takes from a single scene.

```sh
blender -b ../Scenes/cottage-48.blend --python-exit-code 2 -P atelier/master.py -- ../native --denoise
```

The default is 3840 × 2160 at up to 256 samples. Add `--frames 1,61,62,122,123,183` to test only the endpoints. Add `--gpu OPTIX` only for a compatible device. Use `--raw16` for 16-bit PNG intermediates with external denoising. Existing frames are skipped, so use a different directory when changing render parameters. The default JPEG output shares the numbered frame convention of the preview takes. Feed it to the browser and Remotion exporters in step 4 in place of the preview takes. The browser loop accepts all 61 frames and the catalogue uses alternate frames. Native cycles sequences are more expensive than the interactive capture and need substantially more storage.

## Render all 13 sizes and rebuild from native frames

Extract the private Scenes folder next to the website folder. From the website folder the first command counts the remaining frames. The second renders both ends of each take. The third finishes all 2,379 frames. A working Blender build with Cycles denoising is required unless you explicitly set `--no-denoise`. Set `--blender` to the executable path if needed. For supported GPUs add the same device option to each render command, for example `--gpu OPTIX`. The Blender executable, storage and render device are local.

```sh
python atelier/batch.py ../Scenes ../native --plan
python atelier/batch.py ../Scenes ../native --proof
python atelier/batch.py ../Scenes ../native
```

Run a single size first with `--model cottage-48`. Rerunning the same command skips finished JPEGs. The batch records the scene, renderer and quality settings to prevent mixing incompatible frames. Use a new directory for changes. Keep that directory private and outside the public web folder. Do not run concurrent writers in the same directory.

For final export, run the following in a fresh copy with npm dependencies installed, Bash, Python, FFmpeg with glob support and the Remotion toolchain. This replaces the local review media, including the HTML and film in the parent directory. It checks for all native frames before starting. Use a separate output directory for chapters.

```sh
bash atelier/export-master.sh ../native ../uhd-chapters
```

This assembles the UHD catalogue, 39 web loops, two 1440 × 810 projections per configuration, the thumbnails and intro. It runs asset checks, tests and both website builds. It does not deploy or publish the results.

## Checks

- `blender -b --python-exit-code 2 -P atelier/check.py -- ../Scenes` checks package visibility, camera motion, resolution and packed resources.
- `npm run verify:rooms` checks the 78 separate views, 39 clips, thumbnails and encoded geometry.
- With the local server running, `python qa/rooms.py films` opens each width and package, checks the controls and plays its studio film. Add `file` for a standalone HTML in the parent directory. On a subset you can append model IDs.
- `python qa/camera.py combo manual` checks that the camera returns to a manually selected pose and that the move makes no extra requests.

## Retail galleries

The Cabinet Only and Vanity Combo browsing paths use the retail set. Complete Vanity Setup retains the individual lifestyle room. Original product films remain in the Studio dialog. Keep authoring files outside public and dist.

The browser shares an aisle, polished floor reflection and one WebGL renderer between browsing and details. An active product uses the original configurable GLB and the precomputed lighting views. Neighboring products use closed Blender meshes, reduced hardware and a front projection. Some side shading, reflections, foliage, props and wood grain differ from native Cycles. A width change can trigger a camera refit. Browser speed depends on the device.

The following commands assume the original 13 product masters are in the sibling folder Scenes. The seven completed retail layouts can also be opened independently in Blender. Each timeline marker starts a view of that product. The front-facing camera is 120 frames after the marker. Each shot returns to the aisle before the next station.

```sh
blender -b --python-exit-code 2 -P atelier/bays.py -- ../Scenes
for take in cabinet cabinet-2 cabinet-3 combo combo-2 combo-3 combo-4
do
  blender -b --python-exit-code 2 -P atelier/store.py -- ../Scenes ../Retail "$take"
done
blender -b --python-exit-code 2 -P atelier/check-store.py -- ../Retail
python atelier/record.py ../storeTakes --store
bash atelier/window.sh ../storeTakes
node atelier/reel.mjs ../storeTakes .. --store
npm run verify:rooms
npm run offline
npm run build
python qa/store.py file
```

For store poster production use the main cabinet and combo scenes. Add `1600 14` after the layout name on the Blender command to create a 16-bit PNG. Convert with the denoising helper, for example `bash atelier/finish.sh ../Retail/combo.png public/models/studio38/combo-aisle.webp ../dn`. The supplied web tour uses two 101-frame sequences from the interactive store and a 30 fps Remotion edit. The native 4K timeline sequences are not pre-rendered.
