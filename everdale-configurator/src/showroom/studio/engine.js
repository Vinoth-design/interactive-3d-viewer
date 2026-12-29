import { stockViewer } from './stock';
import { easeAt, duration, resolution } from './director.js';
import { frameMeter } from './meter.js';
import { bounceFor, roomCodec } from './radiance.js';
import { coatingTexture, applySurface, detailBox } from './surfaces.js';
import { lightRoom, affordableLight } from './lighting.js';
import { framing, capturePose, facingFront } from './camera.js';
import { encloseRoom, backdrops } from './gallery.js';
import { loadSet, captureSet } from './atelier.js';
import { createShop } from './shop.js';
import { aislePose, spacing } from './aisle.js';
import { surfaces } from '../design';
import { schema } from './options.js';
import { wire } from './product.js';
import { alignClips } from './motion.js';
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import dataset from './data.json';

import { url, geometryReader } from './geometry';
const layouts = {
  'cambridge-24': {
    model: 'Cambridge_24',
    top_mm: 647.6,
    sink_x_mm: 0,
    door_center_mm: 0,
    parts: ['ENV_Architecture', 'ENV_BasinTap', 'ENV_StoneTop'],
    actions: 14,
    top: 'Cambridge_24_top.glb',
    room: 'Cambridge_24_room.glb',
  },
  'cambridge-30': {
    model: 'Cambridge_30',
    top_mm: 800,
    sink_x_mm: 0,
    door_center_mm: 0,
    parts: ['ENV_Architecture', 'ENV_BasinTap', 'ENV_StoneTop'],
    actions: 14,
    top: 'Cambridge_30_top.glb',
    room: 'Cambridge_30_room.glb',
  },
  'cambridge-48': {
    model: 'Cambridge_48',
    top_mm: 1257.2,
    sink_x_mm: 0,
    door_center_mm: 0,
    parts: ['ENV_Architecture', 'ENV_BasinTap', 'ENV_StoneTop'],
    actions: 26,
    top: 'Cambridge_48_top.glb',
    room: 'Cambridge_48_room.glb',
  },
  'cottage-30': {
    model: 'Cottage_30',
    top_mm: 800,
    sink_x_mm: 0,
    door_center_mm: 0,
    parts: ['ENV_Architecture', 'ENV_Soap', 'ENV_BasinTap', 'ENV_StoneTop'],
    actions: 14,
    top: 'Cottage_30_top.glb',
    room: 'Cottage_30_room.glb',
  },
  'cottage-48': {
    model: 'Cottage_48',
    top_mm: 1257.2,
    sink_x_mm: 0,
    door_center_mm: 0,
    parts: [
      'ENV_Architecture',
      'ENV_Soap',
      'ENV_Tray',
      'ENV_Vase',
      'ENV_BasinTap',
      'ENV_StoneTop',
    ],
    actions: 26,
    top: 'Cottage_48_top.glb',
    room: 'Cottage_48_room.glb',
  },
  'cottage-60': {
    model: 'Cottage_60',
    top_mm: 1562,
    sink_x_mm: 0,
    door_center_mm: 0,
    parts: [
      'ENV_Architecture',
      'ENV_Soap',
      'ENV_Tray',
      'ENV_Vase',
      'ENV_BasinTap',
      'ENV_StoneTop',
    ],
    actions: 26,
    top: 'Cottage_60_top.glb',
    room: 'Cottage_60_room.glb',
  },
  'craye-48': {
    model: 'Craye_48',
    top_mm: 1257.2,
    sink_x_mm: 0,
    door_center_mm: 0,
    parts: [
      'ENV_Architecture',
      'ENV_Soap',
      'ENV_Tray',
      'ENV_Vase',
      'ENV_BasinTap',
      'ENV_StoneTop',
    ],
    actions: 26,
    top: 'Craye_48_top.glb',
    room: 'Craye_48_room.glb',
  },
  'craye-60': {
    model: 'Craye_60',
    top_mm: 1562,
    sink_x_mm: 0,
    door_center_mm: 0,
    parts: [
      'ENV_Architecture',
      'ENV_Soap',
      'ENV_Tray',
      'ENV_Vase',
      'ENV_BasinTap',
      'ENV_StoneTop',
    ],
    actions: 26,
    top: 'Craye_60_top.glb',
    room: 'Craye_60_room.glb',
  },
  'hamlet-30': {
    model: 'Hamlet_30',
    top_mm: 800,
    sink_x_mm: 0,
    door_center_mm: 0,
    parts: ['ENV_Architecture', 'ENV_Soap', 'ENV_BasinTap', 'ENV_StoneTop'],
    actions: 14,
    top: 'Hamlet_30_top.glb',
    room: 'Hamlet_30_room.glb',
  },
  'hampton-24': {
    model: 'Hampton_24',
    top_mm: 647.6,
    sink_x_mm: 0,
    door_center_mm: 0,
    parts: ['ENV_Architecture', 'ENV_Soap', 'ENV_BasinTap', 'ENV_StoneTop'],
    actions: 14,
    top: 'Hampton_24_top.glb',
    room: 'Hampton_24_room.glb',
  },
  'hampton-30': {
    model: 'Hampton_30',
    top_mm: 800,
    sink_x_mm: 0,
    door_center_mm: 0,
    parts: ['ENV_Architecture', 'ENV_Soap', 'ENV_BasinTap', 'ENV_StoneTop'],
    actions: 14,
    top: 'Hampton_30_top.glb',
    room: 'Hampton_30_room.glb',
  },
  'stafford-24': {
    model: 'Stafford_24',
    top_mm: 647.6,
    sink_x_mm: 0,
    door_center_mm: 0,
    parts: ['ENV_Architecture', 'ENV_Soap', 'ENV_BasinTap', 'ENV_StoneTop'],
    actions: 14,
    top: 'Stafford_24_top.glb',
    room: 'Stafford_24_room.glb',
  },
  'stafford-48': {
    model: 'Stafford_48',
    top_mm: 1257.2,
    sink_x_mm: 0,
    door_center_mm: 0,
    parts: [
      'ENV_Architecture',
      'ENV_Soap',
      'ENV_Tray',
      'ENV_Vase',
      'ENV_BasinTap',
      'ENV_StoneTop',
    ],
    actions: 26,
    top: 'Stafford_48_top.glb',
    room: 'Stafford_48_room.glb',
  },
};
export function mount(host, initialId, initialMode, lifetime, report, fail) {
  const find = (id) => host.querySelector('#' + id);
  let modeIndexForLoad = ['complete', 'combo', 'cabinet'].indexOf(initialMode);
  const el = (id) => find(id),
    family = el('family'),
    size = el('size'),
    status = el('status'),
    toggle = el('toggle'),
    stage = el('stage');
  const recordFrame = location.hash === '#fps' ? frameMeter(lifetime) : null;

  const pins = Array.from(
    host.closest('.continuous')?.querySelectorAll('button.spot[data-sign]') ||
      [],
  );
  const pinned = new T.Vector3();
  function updatePins() {
    if (!shop || !pins.length) return;
    cam.updateMatrixWorld();
    const w = stage.clientWidth,
      h = stage.clientHeight;
    const rightEdge = w <= 850 ? w - 23 : w - Math.max(255, w * 0.235) - 34;
    for (const button of pins) {
      const station = shop.active + Number(button.dataset.sign);
      const show =
        browsing() &&
        station >= shop.layout.start &&
        station < shop.layout.start + shop.layout.count;
      if (show) {
        pinned
          .set(
            station * spacing,
            initialMode === 'cabinet' ? 1.08 : 1.28,
            -0.24,
          )
          .add(shop.hall.position)
          .project(cam);
        const x = (pinned.x * 0.5 + 0.5) * w,
          y = (0.5 - pinned.y * 0.5) * h;
        if (
          x > 24 &&
          x < rightEdge &&
          y > 95 &&
          y < h * 0.79 &&
          Math.abs(pinned.z) < 1
        ) {
          button.style.visibility = 'visible';
          button.style.transform =
            'translate3d(' + (x - 18) + 'px,' + (y - 18) + 'px,0)';
          continue;
        }
      }
      button.style.visibility = 'hidden';
    }
  }
  const params = new URLSearchParams();
  const entries = dataset.demo;
  let pending = host.dataset.design;
  const product = wire(host, initialMode, lifetime);
  let controlLife = new AbortController();

  let rows = dataset.rows.filter(
    (r) =>
      r.collection === dataset.rows.find((x) => x.id === initialId).collection,
  );
  // Keep a single WebGL surface through every interaction.
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(32, 1, 0.06, 50),
    renderer = new T.WebGLRenderer({
      antialias: false, // Settled frames use supersampling. Keep the moving buffer single-sampled.
      alpha: false,
      powerPreference: 'high-performance',
    });
  stage.append(renderer.domElement);
  const software = /swiftshader|llvmpipe|software/i.test(
    renderer
      .getContext()
      .getParameter(
        renderer.getContext().getExtension('WEBGL_debug_renderer_info')
          ?.UNMASKED_RENDERER_WEBGL || renderer.getContext().RENDERER,
      ),
  );
  const codec = software ? null : roomCodec(renderer,lifetime);
  const retail =
    initialMode !== 'complete' && !host.hasAttribute('data-studio-take');
  let shop,
    departure = null;
  const buildShop = retail
    ? createShop(initialMode, lifetime, software).then((value) => {
        if (lifetime.aborted) {
          value?.dispose();
          return null;
        }
        shop = value;
        return value;
      })
    : Promise.resolve(null);
  host.dataset.renderer = software ? 'portable' : 'gpu';
  renderer.setPixelRatio(1);
  // Generate a neutral environment only if the real HDR cannot be read.
  let neutral;
  function fallbackLight() {
    if (!neutral) {
      const room = new RoomEnvironment(),
        pm = new T.PMREMGenerator(renderer);
      neutral = pm.fromScene(room);
      room.dispose();
      pm.dispose();
    }
    return neutral.texture;
  }
  const controls = new OrbitControls(cam, renderer.domElement);
  controls.enablePan = false;
  controls.addEventListener('start', () => (moving = true));
  controls.addEventListener('end', () => {
    moving = false;
    render();
  });
  controls.maxPolarAngle = Math.PI / 2;
  class LightAverage extends Pass {
    constructor() {
      super();
      this.target = new T.WebGLRenderTarget(1, 1, {
        type: T.HalfFloatType,
        depthBuffer: false,
      });
      this.mix = new FullScreenQuad(
        new T.ShaderMaterial({
          uniforms: { inputMap: { value: null }, amount: { value: 1 } },
          transparent: true,
          depthTest: false,
          depthWrite: false,
          vertexShader:
            'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',
          fragmentShader:
            'varying vec2 q;uniform sampler2D inputMap;uniform float amount;void main(){gl_FragColor=vec4(texture2D(inputMap,q).rgb,amount);}',
        }),
      );
    }
    setSize(w, h) {
      this.target.setSize(w, h);
    }
    render(r, write, read) {
      const quad = this.mix,
        mat = quad.material,
        clear = r.autoClear;
      r.autoClear = false;
      mat.uniforms.inputMap.value = read.texture;
      mat.uniforms.amount.value = 1 / (sample + 1);
      r.setRenderTarget(this.target);
      if (!sample) r.clear();
      quad.render(r);
      mat.uniforms.inputMap.value = this.target.texture;
      mat.uniforms.amount.value = 1;
      r.setRenderTarget(write);
      quad.render(r);
      r.autoClear = clear;
    }
  }
  let sample = 0,
    refine = 0,
    delay = 0,
    shadowTime = 0,
    lastSubmission = 0,
    moving = false,
    inMotion = false;
  const enhanced =
    !software &&
    renderer.extensions.has('EXT_color_buffer_float') &&
    renderer.capabilities.isWebGL2;
  let composer = null,
    atlas = null;
  const narrow = () => stage.clientWidth < 760;
  const gl = renderer.getContext();
  let constrained = software || narrow(),
    fences = [],
    dirtyShadow = true,
    inFrame = false;
  let appearance = null,
    pickTimer = 0,
    selection = initialId;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const density = (active = false) =>
    resolution({
      baked: !!atlas,
      pixels: stage.clientWidth * stage.clientHeight,
      software,
      narrow: narrow(),
      active,
      constrained,
    });
  // Change only the visual layer. Controls, focus and WebGL remain live.
  function dissolve(callback) {
    if (
      !document.startViewTransition ||
      reduceMotion.matches ||
      moving ||
      software ||
      !stage.isConnected
    )
      return callback();
    appearance?.skipTransition();
    const owner = serial;
    const tx = document.startViewTransition(() => {
      if (owner !== serial || lifetime.aborted) return;
      callback();
      if (draw) {
        cancelAnimationFrame(draw);
        draw = 0;
        paint();
      }
    });
    appearance = tx;
    tx.ready.catch(() => {});
    tx.finished.finally(() => {
      if (appearance === tx) appearance = null;
    });
  }
  if (enhanced) {
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(density());
    composer.addPass(new RenderPass(scene, cam));
    const ao = new GTAOPass(scene, cam, 1, 1);
    ao.updateGtaoMaterial({
      radius: 0.145,
      thickness: 0.088,
      samples: 16,
      distanceExponent: 1.65,
    });
    ao.blendIntensity = 0.96;
    composer.addPass(ao);
    composer.addPass(new LightAverage());
    composer.addPass(new OutputPass());
  }
  // Coalesce state changes, camera events and layout passes into one draw per frame.
  let draw = 0;
  const render = () => {
    if (
      draw ||
      inFrame ||
      lifetime.aborted ||
      host.dataset.photo === 'true' ||
      host.dataset.ready !== 'true'
    )
      return;
    draw = requestAnimationFrame(() => {
      draw = 0;
      paint();
    });
  };
  let framingState;
  function lens(x = 0, y = 0) {
    const w = stage.clientWidth,
      h = stage.clientHeight;
    cam.setViewOffset(
      w,
      h,
      (0.5 - framingState.cx) * w + x,
      (0.5 - framingState.cy) * h + y,
      w,
      h,
    );
  }

  const paint = (scheduled = false) => {
    if (lifetime.aborted || host.dataset.photo === 'true') return;
    if (software && dirtyShadow) affordableLight(scene);
    clearTimeout(delay);
    cancelAnimationFrame(refine);
    // Poll without waiting. Superseded poses never pile up in a slow GPU queue.
    // Allow overlap between CPU and GPU, with at most two frames in flight.
    while (fences.length) {
      const result = gl.clientWaitSync(fences[0], 0, 0);
      if (moving && result === gl.TIMEOUT_EXPIRED &&
          performance.now() - lastSubmission < (software ? 63 : 40)) {
        constrained = true;
        if (!software && fences.length === 1) break;
        if (!scheduled) render();
        return;
      }
      gl.deleteSync(fences.shift());
    }
    renderer.shadowMap.autoUpdate = false;
    if (
      dirtyShadow &&
      (!moving ||
        performance.now() - shadowTime > (software ? 108 : narrow() ? 60 : 34))
    ) {
      shadowTime = performance.now();
      renderer.shadowMap.needsUpdate = true;
      dirtyShadow = false;
    }
    if (inMotion !== moving || (moving && constrained && renderer.getPixelRatio() > density(true) + .02)) {
      inMotion = moving;
      const ratio = density(moving);
      if (Math.abs(renderer.getPixelRatio() - ratio) > 0.02)
        renderer.setPixelRatio(ratio);
    }
    sample = 0;
    if (
      moving ||
      atlas ||
      !composer ||
      !stage.clientWidth ||
      !stage.clientHeight ||
      !current?.userData.rig
    ) {
      const lens = browsing() && bathMode && !reduceMotion.matches ? 1 : 0;
      shop?.faceCamera(cam,lens);
      updatePins();
      current?.userData.measure?.();
      const staticLight = atlas?.before(controls.getAzimuthalAngle(),moving,controls.getDistance(),lens);
      const shadows = renderer.shadowMap.enabled;
      if (staticLight) renderer.shadowMap.enabled = false;
      try {
        renderer.render(scene, cam);
      } finally {
        renderer.shadowMap.enabled = shadows;
        atlas?.after();
      }
      if (moving) {
        recordFrame?.(renderer.domElement);
        lastSubmission = performance.now();
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) fences.push(sync);
        gl.flush();
      }
      stage.dataset.quality = moving ? 'interactive' : 'settled';
      return;
    }
    const key = current.userData.rig.userData.key;
    const base = key.position.clone();
    const count = narrow() || constrained ? 4 : 8;
    const step = () => {
      const angle = sample * 2.39996323,
        spread = 0.46 * Math.sqrt(sample / count);
      key.position
        .copy(base)
        .add(
          new T.Vector3(
            spread * Math.cos(angle),
            spread * Math.sin(angle),
            spread * 0.45 * Math.cos(angle),
          ),
        );
      lens(
        ((sample * 0.754877666) % 1) - 0.5,
        ((sample * 0.569840291) % 1) - 0.5,
      );
      renderer.shadowMap.needsUpdate = true;
      composer.render();
      lens();
      key.position.copy(base);
      if (++sample < count) refine = requestAnimationFrame(step);
      else {
        // Restore the true key, never reuse a jittered shadow on the next drag.
        dirtyShadow = true;
        stage.dataset.quality = 'settled';
      }
    };
    stage.dataset.quality = 'refining';
    composer.render();
    sample = 1;
    delay = setTimeout(() => {
      refine = requestAnimationFrame(step);
    }, 320);
  };
  const still = document.createElement('button'),
    dialog = document.createElement('dialog');
  still.id = 'studioRender';
  still.textContent = 'Studio render';
  still.style.cssText =
    'position:fixed;right:16px;top:68px;z-index:5;border-radius:24px;padding:10px 16px;width:auto;font-size:13px;color:white;background:#273c34;box-shadow:0 2px 10px #0002';
  dialog.style.cssText =
    'padding:0;border:0;background:#1d211f;color:white;max-width:100vw;max-height:100dvh;width:100vw;height:100dvh;margin:auto';
  dialog.innerHTML =
    '<img style="display:block;width:100%;height:calc(100% - 64px);object-fit:contain"><footer style="display:flex;align-items:center;justify-content:center;gap:16px;height:64px;font:14px system-ui"><span></span><button style="margin:0;width:auto;padding:10px 16px;border-radius:24px;color:#24382f;background:white">Back to 3D</button></footer>';
  dialog.setAttribute(
    'aria-label',
    'Blender studio render in the original room',
  );
  dialog.querySelector('button').onclick = () => dialog.close();
  host.append(still, dialog);
  still.hidden = true;

  const grain = coatingTexture();
  const anisotropy = Math.min(narrow() ? 2 : 4, renderer.capabilities.getMaxAnisotropy() || 1);
  let hdr;

  controls.addEventListener('change', render);
  let rowWidth = 1;
  let bathMode = false;
  let current,
    mixer,
    homeDistance = 4.6,
    stopFlight = () => {},
    opened = false,
    serial = 0,
    frame,
    radius;
  let previousPose = null;
  const browsing = () => host.dataset.details !== 'true';
  const selectedMode = () => (bathMode ? initialMode : 'cabinet');
  function fit() {
    stopFlight();
    controls.minPolarAngle = bathMode || initialMode === 'cabinet' ? 0.95 : 0;
    const w = stage.clientWidth,
      h = stage.clientHeight;
    if (!w || !h) return;

    const panelWidth = host.querySelector('.workbench').clientWidth;
    framingState = framing(w, h, rowWidth, selectedMode(), w - panelWidth - 18);
    if (retail && bathMode && shop?.layout) {
      const wide = aislePose(w, h, framingState, shop.layout);
      framingState.azimuth = wide.azimuth;
      framingState.polar = wide.polar;
      framingState.radius = Math.max(
        framingState.radius,
        Math.min(wide.radius, w < h ? 10.9 : 5.75),
      );
      framingState.target = wide.target;
      if (w >= 980) framingState.cx = wide.cx;
    }
    const ratio = density();
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    if (
      renderer.domElement.width !== Math.floor(w * ratio) ||
      renderer.domElement.height !== Math.floor(h * ratio)
    )
      renderer.setSize(w, h);
    dirtyShadow = true;
    inMotion = false;
    lens();
    composer?.setPixelRatio(density());
    composer?.setSize(w, h);
    if (radius) {
      moving = false;
      controls.target.set(0, framingState.target, 0);
      const overview = browsing();
      homeDistance = framingState.radius;
      controls.minDistance = bathMode ? 1.25 : radius * 1.2;
      controls.maxDistance = homeDistance * 2;
      cam.position
        .setFromSphericalCoords(
          homeDistance,
          overview ? framingState.polar : Math.PI / 2,
          overview ? framingState.azimuth : 0,
        )
        .add(controls.target);
      stage.dataset.camera = overview ? 'showroom' : 'front';
      controls.update();
    }
    render();
  }
  const observer = new ResizeObserver(() => {
    previousPose = null;
    fit();
  });
  observer.observe(stage);
  lifetime.addEventListener(
    'abort',
    () => {
      serial++;
      controlLife.abort();
      observer.disconnect();
      cancelAnimationFrame(draw);
      clearTimeout(delay);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(refine);
      cleanupOptions?.();
      controls.dispose();
      composer?.passes.forEach((p) => p.dispose?.());
      composer?.dispose();
      neutral?.dispose();
      if (scene.environment !== neutral?.texture) scene.environment?.dispose();
      while (fences.length) gl.deleteSync(fences.shift());
      clearTimeout(pickTimer);
      appearance?.skipTransition?.();
      if (current?.userData.rig) {
        current.userData.rig.traverse((o) => o.shadow?.dispose());
        release(current.userData.rig);
      }
      shop?.dispose();
      grain.dispose();
      if (current) release(current);
      renderer.dispose();
      renderer.forceContextLoss();
    },
    { once: true },
  );
  function release(obj) {
    const textures = new Set();
    obj.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        for (const mat of [].concat(o.material)) {
          for (const v of Object.values(mat))
            if (v?.isTexture && v !== grain) textures.add(v);
          mat.dispose();
        }
      }
    });
    textures.forEach((t) => {
      t.dispose();
      t.image?.close?.();
    });
  }
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  // Offline clips, textures and geometry share binary chunks across variants.
  const load37 = geometryReader(loader, lifetime);
  let cleanupOptions;
  const reviewsKey = 'vanity38review';
  let reviews = {};
  try {
    const saved = JSON.parse(localStorage.getItem(reviewsKey));
    if (saved && typeof saved === 'object' && !Array.isArray(saved))
      reviews = saved;
  } catch {}
  function reviewModel(id) {
    const state = el('reviewState'),
      note = el('note'),
      feedback = el('reviewResult');
    state.value = reviews[id]?.status || 'Pending';
    if (state.selectedIndex < 0) state.selectedIndex = 0;
    note.value = reviews[id]?.note || '';
    feedback.textContent = 'Notes stay on this device until you export them.';
    state.onchange = note.oninput = () => {
      reviews[id] = { status: state.value, note: note.value };
      try {
        localStorage.setItem(reviewsKey, JSON.stringify(reviews));
        feedback.textContent = 'Saved on this device.';
      } catch {
        feedback.textContent =
          'Local storage blocked. Download before leaving.';
      }
    };
  }
  el('exportNotes').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(reviews, null, 2)], {
        type: 'application/json',
      }),
    );
    a.download = 'vanity-reviews.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };
  const embedded = false;
  el('choose').hidden = embedded;
  async function show(row) {
    let styleSelect, dressing;
    if (retail && browsing() && shop?.layout && host.dataset.ready === 'true') {
      departure = capturePose(controls);
      departure.cx = framingState.cx;
    }
    if (shop) shop.hall.visible = false;
    el('tools36').inert = true;
    el('bar').inert = true;
    controlLife.abort();
    stopFlight = () => {};
    controlLife = new AbortController();
    cleanupOptions?.();
    cleanupOptions = null;
    el('options').inert = true;
    el('reset').disabled = true;
    el('focusView').disabled = true;
    el('model').textContent = row.collection + ' ' + row.width_in + '″';
    el('reference').disabled = true;

    still.hidden = true;
    still.onclick = () => {
      const photo = dialog.querySelector('img');
      const label = row.collection + ' ' + row.width_in + '″';
      photo.alt = label + ' in the original room';
      photo.src = url(row.id + '-' + initialMode + '-60.webp');
      dialog.querySelector('span').textContent = label + ' · Front view';
      dialog.showModal();
    };
    const optionsPromise = Promise.resolve([]);
    host.dataset.ready = 'false';
    host.dispatchEvent(new Event('room-busy'));
    clearTimeout(delay);
    cancelAnimationFrame(refine);
    cancelAnimationFrame(draw);
    draw = 0;
    el('panel36').hidden = true;
    find('checkout').disabled = true;
    const request = ++serial;
    selection = row.id;
    host.dataset.model = row.id;
    appearance?.skipTransition();
    if (current) host.dataset.switching = 'true';
    controls.enabled = false;
    while (fences.length) gl.deleteSync(fences.shift());
    const layout = layouts[row.id];
    rowWidth = layout.top_mm / 1000;
    cancelAnimationFrame(frame);
    moving = false;
    toggle.disabled = true;
    toggle.textContent = 'Open cabinet';
    status.textContent = 'Loading ' + row.collection + '…';
    bathMode = false;
    controls.target.set(0, 0, 0);
    controls.minAzimuthAngle = -Infinity;
    controls.maxAzimuthAngle = Infinity;
    controls.minPolarAngle = 0;
    find('styleChoice')?.remove();
    find('bathSwitch')?.remove();
    if (current) {
      previousPose = null;
      if (current.userData.rig) {
        const rig = current.userData.rig;
        rig.traverse((o) => o.shadow?.dispose());
        scene.remove(rig);
        release(rig);
        scene.background = null;
        scene.environmentIntensity = 1;
        renderer.shadowMap.enabled = false;
        renderer.toneMapping = T.NoToneMapping;
        renderer.toneMappingExposure = 1;
      }
      scene.remove(current);
      mixer?.stopAllAction();
      mixer?.uncacheRoot(current);
      mixer = null;
      release(current);
      current = null;
      render();
    }
    const a = row.assets;
    hdr ??= software
      ? Promise.resolve(null)
      : new RGBELoader().loadAsync(url('studio.hdr')).catch(() => null);
    // Preserve full detail for small cabinets. Only load one geometry tier at a time.
    const light =
      a.mobile && (narrow() || software) && params.get('quality') !== 'full';
    const choices = [light && a.mobile, a.primary, a.fallback].filter(Boolean);
    const session = controlLife.signal;
    const dressingTask = loadSet(row.id, initialMode, session, codec)
      .then((set) => {
        if (session.aborted) {
          set.dispose();
          release(set.group);
          return null;
        }
        session.addEventListener(
          'abort',
          () => {
            if (!dressing) {
              set.dispose();
              release(set.group);
            }
          },
          { once: true },
        );
        return set;
      })
      .catch((error) => {
        if (!session.aborted)
          console.warn('Using real-time light for this room', error);
        return null;
      });
    const environment = Promise.all([layout.room, layout.top].map(load37)).then(
      (parts) => ({ parts }),
      (error) => ({ error }),
    );
    let gltf;
    for (const asset of choices) {
      try {
        gltf = await load37(asset.url);
        if (request === serial)
          stage.dataset.lod =
            asset === a.mobile
              ? 'mobile'
              : asset === a.primary
                ? 'primary'
                : 'fallback';
        break;
      } catch (err) {
        if (request !== serial) return;
        console.warn('Cabinet load failed', asset.url, err);
      }
    }
    if (request !== serial) {
      if (gltf) release(gltf.scene);
      return;
    }
    if (!gltf) throw Error('Model unavailable. Select another size or reload.');

    current = new T.Group();
    current.add(gltf.scene);
    const box = new T.Box3().setFromObject(current);
    current.position.copy(box.getCenter(new T.Vector3())).negate();
    radius = box.getBoundingSphere(new T.Sphere()).radius;

    if (layouts[row.id]) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = software ? T.PCFSoftShadowMap : T.PCFShadowMap;
      renderer.toneMapping = T.AgXToneMapping;
      renderer.toneMappingExposure = 1.18;
      scene.environmentIntensity = 0.65;
      scene.background = new T.Color(0xece9e1);
      const rig = new T.Group();
      scene.add(rig);

      current.userData.rig = rig;
      const floor = new T.Mesh(
        new T.PlaneGeometry(50, 50),
        new T.MeshStandardMaterial({ color: 0xd4cfc4, roughness: 0.85 }),
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.y =
        box.min.y - current.position.clone().negate().y - 0.0005;
      floor.receiveShadow = true;
      rig.add(floor);
      const mask = document.createElement('canvas');
      mask.width = mask.height = 256;
      const ctx = mask.getContext('2d');
      const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
      grad.addColorStop(0, 'rgba(38,21,10,0.78)');
      grad.addColorStop(0.54, 'rgba(44,31,17,0.47)');
      grad.addColorStop(1, 'rgba(47,30,22,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
      const shadowTex = new T.CanvasTexture(mask);
      const footprint = new T.Mesh(
        new T.PlaneGeometry(rowWidth * 1.6, 1.15),
        new T.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      footprint.rotation.x = -Math.PI / 2;
      footprint.position.set(0, floor.position.y + 0.002, 0);
      rig.add(footprint);
      for (const dx of [-1, 1])
        for (const dz of [-1, 1]) {
          const foot = new T.Mesh(
            new T.PlaneGeometry(0.175, 0.15),
            footprint.material,
          );
          foot.rotation.x = -Math.PI / 2;
          foot.position.set(
            dx * (rowWidth / 2 - 0.054),
            floor.position.y + 0.0025,
            dz * 0.224 - 0.015,
          );
          rig.add(foot);
        }

      const key = (rig.userData.key = new T.DirectionalLight(0xffebd6, 2.2));
      key.position.set(-3.1, 3.15, 2.85);
      key.castShadow = true;
      const pixels = software ? 1024 : narrow() ? 1536 : 2048;
      key.shadow.mapSize.set(pixels, pixels);
      Object.assign(key.shadow.camera, {
        left: -1.45,
        right: 1.45,
        top: 1.45,
        bottom: -1.45,
        near: 0.2,
        far: 9,
      });
      key.shadow.camera.updateProjectionMatrix();
      key.shadow.normalBias = 0.00085;
      key.shadow.bias = -0.000095;
      key.shadow.radius = 3.2;
      key.shadow.intensity = 0.84;
      rig.add(key);
      const fill = (rig.userData.fill = new T.DirectionalLight(0xe1edff, 0.7));
      fill.position.set(2, 1, 1);
      rig.add(fill);
      const windowBounce = new T.PointLight(0xfff4e6, 3.7, 4.6, 2);
      windowBounce.position.set(-1.45, 1.35, 1.38);
      rig.add(windowBounce);
      const rim = new T.DirectionalLight(0xfff1d9, 0.52);
      rim.position.set(1, 2, -2);
      rig.add(rim);
      current.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = o.receiveShadow = true;
        for (const m of [].concat(o.material)) {
          if (/^(Oak|Lacquer)/.test(m.name) && o.geometry.attributes.uv)
            applySurface(m, m.name.startsWith('Oak'), grain, anisotropy);
          if (m.name.startsWith('Champagne')) {
            m.color.setRGB(0.81, 0.55, 0.29);
            m.metalness = 0.96;
            m.roughness = 0.29;
            m.envMapIntensity = 1.17;
          }
          if (m.name.startsWith('3670')) m.color.setRGB(0.52, 0.53, 0.55);
        }
      });
    }

    scene.add(current);
    if (layouts[row.id]) {
      const rig = current.userData.rig;
      const roomFloor = rig.children[0];
      const probe = software ? null : bounceFor(row.id,initialMode);
      if (probe) rig.add(probe);
      const switcher = document.createElement('button');
      switcher.id = 'bathSwitch';
      switcher.style.cssText =
        'position:fixed;top:16px;right:16px;border-radius:30px;background:#fff;color:#203b31;width:auto;padding:11px 18px;box-shadow:0 2px 12px #0002;z-index:5;font-size:14px';
      switcher.textContent = 'Loading room…';
      switcher.disabled = true;
      el('bar').insertBefore(switcher, el('focusView'));
      switcher.style.cssText = '';
      try {
        const loaded = await environment;
        if (loaded.error) throw loaded.error;
        const [background, top] = loaded.parts;
        const env = { scene: new T.Group() };
        env.scene.add(background.scene, top.scene);
        if (request !== serial) {
          release(env.scene);
          return;
        }
        const bath = env.scene;
        bath.position.copy(current.position);
        rig.add(bath);
        bath.traverse((o) => {
          if (!o.isMesh) return;
          o.receiveShadow = true;
          if (/Porcelain$|Ivory stone/.test(o.material.name)) {
            o.material.roughness = 0.22;
            o.material.envMapIntensity = 1.24;
          }
          o.castShadow =
            !/plaster|grout|travertine|celadon|opal|limestone|mortar|inlay|sea glass/i.test(
              o.material.name,
            );
          if (o.material.name.startsWith('Silver mirror')) {
            o.material.roughness = 0.095;
            o.material.envMapIntensity = 0.8;
          }
        });

        const [set, backdrop] = await Promise.all([
          dressingTask,
          initialMode === 'combo' && !retail ? backdrops() : null,
          buildShop,
        ]);
        if (request !== serial) {
          if (backdrop) release(backdrop.group);
          return;
        }
        dressing = set;
        if (dressing) bath.add(dressing.group);
        if (backdrop) bath.add(backdrop.group);
        if (retail) {
          background.scene.visible = false;
          if (dressing) dressing.group.visible = false;
        } else encloseRoom(bath);
        lightRoom(bath, rowWidth, roomFloor.position.y);
        const strips = [];
        bath.traverse((o) => {
          if (!retail && o.isMesh && o.material.name.startsWith('Celadon'))
            strips.push(o);
        });
        for (const panel of strips)
          for (const dir of [-1, 1]) {
            const dup = panel.clone();
            dup.position.x += dir * 4.455;
            panel.parent.add(dup);
          }
        const bulbs = [
          layout.sink_x_mm / 1000 - 0.47,
          layout.sink_x_mm / 1000 + 0.47,
        ].map((x) => {
          let l = new T.PointLight(0xffcb8a, 0.085, 0.62, 2);
          l.position.set(x, 1.58, -0.36).add(current.position);
          rig.add(l);
          return l;
        });
        const { key, fill } = rig.userData;
        const rooms = {
          Cambridge: 'Oak retreat',
          Cottage: 'Coastal glass',
          Craye: 'Fluted gallery',
          Hamlet: 'Clay arch',
          Hampton: 'Sage spa',
          Stafford: 'Classic panels',
        };
        const styles = [
          'Modern Minimal',
          'Warm Luxury',
          'Scandinavian',
          'Contemporary Dark',
        ];
        const palette = [
          [0xc2c1b7, 0xdedbd1, 0xc1b9aa, 0xf3eee2, 0xc3b89b, 1.22, 0.68],
          [0xa27653, 0xceb39c, 0xb2967e, 0xe7d8c5, 0xd2a05f, 1.19, 0.66],
          [0xb2c6bc, 0xe5e5d9, 0xd6c7ae, 0xeeeeea, 0xceac79, 1.24, 0.73],
          [0x39494e, 0x4c5256, 0x62615f, 0xdadbd8, 0xc59867, 1.03, 0.53],
        ];
        const preferred = {
          Cambridge: 0,
          Cottage: 2,
          Hampton: 2,
          Hamlet: 1,
          Stafford: 0,
          Craye: 3,
        };
        styleSelect = document.createElement('select');
        styleSelect.id = 'styleChoice';
        styleSelect.setAttribute('aria-label', 'Bathroom style');

        if (initialMode === 'combo')
          styles.splice(0, styles.length, ...surfaces, rooms[row.collection]);
        else styles.push(rooms[row.collection]);
        styles.forEach((n, i) => styleSelect.add(new Option(n, i)));
        find('moods').append(styleSelect);

        function tint(i) {
          if (shop && host.dataset.ready === 'true') shop.setMood(i);
          if (backdrop) backdrop.setSurface(i);
          const natural = i === 4;
          if (natural)
            i = row.collection === 'Craye' ? 0 : preferred[row.collection];
          const [tile, wall, floor, stone, metal, exp, env] = palette[i];
          renderer.toneMappingExposure = exp * (software ? 0.99 : 1.02);
          scene.environmentIntensity = env * (probe && !software ? .46 : .58);
          key.color.setHex([0xfff2db, 0xffddb6, 0xfffaf4, 0xe3efff][i]);
          key.intensity = [3.15, 2.95, 3.22, 1.86][i];
          fill.intensity = i === 3 ? 0.27 : 0.41;
          bulbs.forEach((l) => (l.intensity = [0.17, 0.26, 0.13, 0.32][i]));
          bath.traverse((o) => {
            if (!o.isMesh) return;
            const m = o.material,
              n = m.name;
            m.userData.natural ||= m.color.clone();
            m.color.copy(m.userData.natural);
            if (!natural) {
              if (n.startsWith('Plaster')) m.color.setHex(wall);
              if (n.startsWith('Sea glass')) m.color.setHex(tile);
              if (n.startsWith('Mortar'))
                m.color.setHex(floor).multiplyScalar(0.65);
              if (n.startsWith('Limestone')) m.color.setHex(floor);
              if (n.startsWith('Brushed brass')) m.color.setHex(metal);
              if (n.startsWith('Celadon'))
                m.color
                  .setHex(tile)
                  .multiplyScalar(0.94 + 0.03 * Number(n.at(-1)));
              if (n.startsWith('Warm mineral')) m.color.setHex(wall);
              if (n.startsWith('Grout'))
                m.color.setHex(tile).multiplyScalar(0.72);
              if (n.startsWith('Sand travertine')) m.color.setHex(floor);
              if (n.startsWith('Ivory stone')) m.color.setHex(stone);
              if (n.startsWith('Satin brass')) {
                m.color.setHex(metal);
                m.roughness = 0.24;
              }
            }
            if (n.startsWith('Opal glass'))
              m.emissiveIntensity = i === 3 ? 1.65 : 1.28;
            const accessory = /ENV_(Vase|Tray|Soap)/.test(
              o.name + ' ' + o.parent.name,
            );
            if (accessory)
              o.visible = initialMode !== 'cabinet' && (natural || i !== 0);
            if (n.startsWith('Silver mirror')) {
              m.roughness = 0.085;
              m.metalness = 0.94;
              m.envMapIntensity = 0.88;
              m.onBeforeCompile = (shader) => {
                shader.fragmentShader = shader.fragmentShader.replace(
                  '#include <emissivemap_fragment>',
                  [
                    '#include <emissivemap_fragment>',
                    'vec3 direction=reflect(-normalize(vViewPosition),normal);',
                    'vec3 ray=inverseTransformDirection(direction,viewMatrix);',
                    'vec2 uvRoom=ray.xy/max(.03,abs(ray.z));',
                    'float pane=1.-smoothstep(.078,.094,abs(mod(uvRoom.x+.1,.2)-.1));',
                    'float lightMask=(1.-smoothstep(.33,.37,abs(uvRoom.x+.29)))*(1.-smoothstep(.35,.38,abs(uvRoom.y+.06)));',
                    'float falloff=smoothstep(-.45,.36,uvRoom.y);',
                    'totalEmissiveRadiance*=.055+.12*falloff+lightMask*(.095+pane*.22);',
                  ].join(String.fromCharCode(10)),
                );
              };
              m.emissive.setHex([0xd5bb9c, 0xc9ac85, 0xc7bdb0, 0x525864][i]);
            }
          });
          render();
        }
        styleSelect.value = host.dataset.mood || '4';
        styleSelect.onchange = () => {
          host.dataset.mood = styleSelect.value;
          dirtyShadow = true;
          const mood = Number(styleSelect.value);
          if (host.dataset.ready === 'true' && selection === size.value)
            dissolve(() => {
              dirtyShadow = true;
              tint(mood);
            });
          else tint(mood);
          host.dispatchEvent(new Event('room-style'));
          product.sync();
        };
        tint(Number(styleSelect.value));

        function mode(on) {
          find('moods').hidden = !on;
          find('environment').hidden = !on;
          el('bathOptions').hidden = el('set').selectedIndex !== 0;
          bathMode = on;
          bath.visible = on;
          if (shop && host.dataset.ready === 'true') shop.hall.visible = on;
          roomFloor.visible = !on;
          for (const o of rig.children)
            if (o.isMesh && o.material?.transparent)
              o.visible = !on || !dressing;
          bulbs.forEach((l) => (l.visible = on));
          controls.target.set(0, on ? 0.54 : 0, 0);
          controls.minAzimuthAngle =
            on || initialMode === 'cabinet' ? -0.99 : -Infinity;
          controls.maxAzimuthAngle =
            on || initialMode === 'cabinet' ? 0.99 : Infinity;
          controls.minPolarAngle = on ? 0.95 : 0;
          if (retail && on) {
            controls.minAzimuthAngle = -1.23;
            controls.maxAzimuthAngle = 1.23;
          }
          switcher.textContent = on
            ? 'Isolate cabinet'
            : retail
              ? 'Store view'
              : 'Bathroom view';
          fit();
        }
        const tex = await hdr;
        if (request !== serial) return;
        if (tex) {
          tex.mapping = T.EquirectangularReflectionMapping;
          scene.environment = tex;
        } else if (software) {
          scene.environment = null;
          const sky = new T.HemisphereLight(0xfff7eb, 0xc9b6a0, 1.36);
          rig.add(sky);
          fill.intensity = 0.58;
          key.intensity *= 1.14;
        } else scene.environment = fallbackLight();
        switcher.disabled = false;
        switcher.onclick = () => mode(!bathMode);
        mode(true);
      } catch (e) {
        if (request !== serial) return;
        throw new Error('Room assets unavailable. Try again.', { cause: e });
      }
    }

    opened = false;
    el('reference').onclick = still.onclick;
    el('reference').disabled = false;
    toggle.disabled = false;
    status.textContent =
      row.finish +
      ' · ' +
      row.hardware +
      ' · ' +
      row.doors +
      ' doors' +
      (row.drawers ? ' · ' + row.drawers + ' drawers' : '');
    const hasDrawers = row.drawers > 0;
    const painted = row.finish.startsWith('Lacquer');
    const title = row.collection + ' ' + row.width_in + '″';
    el('model').textContent = title;
    el('sw').replaceChildren();
    for (const s of host.querySelectorAll(
      'aside select:not(#reviewState):not(#family):not(#size):not(#styleChoice)',
    ))
      s.selectedIndex = 0;
    for (const id of ['metal', 'tap', 'frameFinish']) el(id).replaceChildren();
    el('set').selectedIndex = modeIndexForLoad;
    el('custom').value = '';
    el('feedback').textContent = '';
    el('pull').closest('.stepField').hidden = !hasDrawers;
    el('storage').closest('.stepField').hidden = !hasDrawers;
    el('focusView').textContent = 'Details';
    const metals = [
      'Champagne bronze',
      'Matte black',
      'Chrome',
      'Brushed nickel',
      'Antique brass',
    ];
    const metalColors = [0xe6bc8f, 0x292928, 0xeeeeee, 0xc0bcb3, 0xb08c55];
    const paints = [
      ['Natural oak', '#d2ac81'],
      ['Walnut tone', '#724930'],
      ['Warm white', '#eeeae0'],
      ['Sage grey', '#858d80'],
      ['Navy', '#263f54'],
      ['Graphite', '#393a39'],
    ];
    for (const id of ['metal', 'tap', 'frameFinish'])
      metals.forEach((n) => el(id).add(new Option(n, n)));
    if (painted)
      paints.push([
        {
          Cottage: 'Coastal blue',
          Craye: 'Deep blue',
          Hamlet: 'Espresso',
          Stafford: 'Taupe',
        }[row.collection],
        '#' + row.finish.split(' ')[1],
      ]);
    const native = painted ? 6 : 0;
    const room = current.userData.rig.children.find((o) =>
      o.getObjectByName('ENV_BasinTap'),
    );
    const ext = new Set(),
      pulls = [],
      knobs = [],
      metalParts = [],
      inserts = [],
      tops = [],
      taps = [],
      bowls = [],
      frames = [];
    const original = new Map();
    let blend = null,
      pick = native,
      custom = null,
      detail = false;
    scene.updateMatrixWorld(true);
    const cabinet = gltf.scene;
    const mounts = [],
      originalScrews = [];
    cabinet.traverse((o) => {
      if (!o.isMesh) return;
      const n = o.material.name;
      if (/^(Oak|Lacquer)/.test(n)) ext.add(o.material);
      if (n.startsWith('Champagne')) mounts.push(o);
      if (n.startsWith('Polished') && o.parent.name.startsWith('WEB_Drawer_'))
        originalScrews.push(o);
    });
    room.traverse((o) => {
      if (!o.isMesh) return;
      const n = o.material.name;
      if (n.startsWith('Ivory')) tops.push(o.material);
      if (n.startsWith('Satin')) taps.push(o.material);
      if (n.startsWith('Porcelain') && o.parent.name.includes('Basin'))
        bowls.push(o.material);
      if (n.startsWith('Brushed')) frames.push(o.material);
    });
    for (const m of [...ext, ...tops]) original.set(m, m.clone());
    const divider = new T.MeshStandardMaterial({
      color: 0xdab181,
      roughness: 0.6,
    });
    const fitting = new T.MeshStandardMaterial({
      metalness: 0.95,
      roughness: 0.26,
    });
    function solid(parent, geo, mat, x, y, z) {
      const obj = new T.Mesh(geo, mat);
      obj.position.set(x, y, z);
      obj.castShadow = obj.receiveShadow = true;
      parent.add(obj);
      return obj;
    }
    function boxAt(g, x, y, z, w, h, d, m = divider) {
      return solid(g, detailBox(w, h, d, m === fitting), m, x, y, z);
    }
    for (const old of mounts) {
      const bounds = new T.Box3().setFromObject(old, true);
      const mid = bounds.getCenter(new T.Vector3()).sub(current.position);
      const knob = old.parent.name.includes('Door');
      const mount = new T.Group();
      old.parent.add(mount);
      mount.matrixAutoUpdate = false;
      mount.matrix
        .copy(old.parent.matrixWorld)
        .invert()
        .multiply(current.matrixWorld);
      const alt = [old, new T.Group(), new T.Group()];
      mount.add(alt[1], alt[2]);
      alt[1].position.set(mid.x, mid.y, 0);
      alt[2].position.copy(alt[1].position);
      metalParts.push(old.material, fitting);
      if (knob) {
        knobs.push(alt);
        for (const g of alt.slice(1))
          solid(
            g,
            new T.CylinderGeometry(0.007, 0.009, 0.019, 28),
            fitting,
            0,
            0,
            0.0095,
          ).rotation.x = Math.PI / 2;
        solid(
          alt[1],
          new T.CylinderGeometry(0.016, 0.015, 0.008, 48),
          fitting,
          0,
          0,
          0.021,
        ).rotation.x = Math.PI / 2;
        boxAt(alt[2], 0, 0, 0.022, 0.03, 0.03, 0.009, fitting);
      } else {
        pulls.push(alt);
        solid(
          alt[1],
          new T.CylinderGeometry(0.0055, 0.0055, 0.187, 32),
          fitting,
          0,
          0,
          0.0295,
        ).rotation.z = Math.PI / 2;
        for (const sign of [-1, 1])
          solid(
            alt[1],
            new T.CylinderGeometry(0.005, 0.005, 0.0295, 28),
            fitting,
            sign * 0.064,
            0,
            0.01475,
          ).rotation.x = Math.PI / 2;
        const curve = new T.CatmullRomCurve3(
          [
            [-0.077, 0.0055],
            [-0.048, 0.008],
            [0, 0.0195],
            [0.048, 0.008],
            [0.077, 0.0055],
          ].map(([x, z]) => new T.Vector3(x, 0, z)),
        );
        solid(
          alt[2],
          new T.TubeGeometry(curve, 40, 0.0055, 16, false),
          fitting,
          0,
          0,
          0,
        );
        for (const sign of [-1, 1])
          solid(
            alt[2],
            new T.CylinderGeometry(0.007, 0.009, 0.008, 28),
            fitting,
            sign * 0.048,
            0,
            0.004,
          ).rotation.x = Math.PI / 2;
        if (/Drawer_[14]$/.test(old.parent.name)) {
          const tray = new T.Group();
          mount.add(tray);
          inserts.push(tray);
          tray.position.set(mid.x, 0.705, -0.244);
          if (row.width_in === 60) tray.scale.x = 350 / 198;
          boxAt(tray, 0, 0, 0, 0.198, 0.006, 0.39);
          for (const d of [-1, 1]) {
            boxAt(tray, d * 0.096, 0.025, 0, 0.006, 0.05, 0.39);
            boxAt(tray, d * 0.032, 0.025, 0, 0.005, 0.05, 0.38);
            boxAt(tray, 0, 0.025, d * 0.192, 0.187, 0.05, 0.006);
          }
          boxAt(tray, 0, 0.025, 0, 0.186, 0.05, 0.005).name = 'split';
        }
      }
    }
    const finishTexture = document.createElement('canvas');
    finishTexture.width = finishTexture.height = 1024;
    const pen = finishTexture.getContext('2d');
    pen.fillStyle = '#f6f4f0';
    pen.fillRect(0, 0, 1024, 1024);
    for (let j = 0; j < 36; j++) {
      pen.beginPath();
      for (let i = 0; i <= 1024; i += 3) {
        const z =
          i * 0.69 +
          j * 186 -
          1200 +
          30 * Math.sin(i / 61 + j) +
          13 * Math.sin(i / 24 + j) +
          2 * Math.sin(i / 3 + j);
        pen.lineTo(i, z);
      }
      pen.strokeStyle = 'rgba(110,115,122,.22)';
      pen.lineWidth = 1 + (j % 4);
      pen.shadowColor = '#999';
      pen.shadowBlur = 15;
      pen.stroke();
    }
    const stoneTex = new T.CanvasTexture(finishTexture);
    stoneTex.colorSpace = T.SRGBColorSpace;
    for (const m of tops)
      m.onBeforeCompile = (shader) => {
        shader.uniforms.vein = { value: stoneTex };
        shader.uniforms.marble = m.userData.mix;
        shader.vertexShader =
          'varying vec3 vp;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\n vp=(modelMatrix*vec4(transformed,1.)).xyz;',
          );
        shader.fragmentShader =
          'uniform sampler2D vein; uniform float marble; varying vec3 vp;\n' +
          shader.fragmentShader.replace(
            '#include <color_fragment>',
            '#include <color_fragment>\n if(marble>1.5){float d=abs(sin(vp.x*8.+vp.z*5.+vp.y*3.+.28*sin(vp.z*17.+vp.x*6.)+.05*sin(vp.x*81.)));diffuseColor.rgb=mix(vec3(.96,.947,.91),vec3(.47,.372,.258),1.-smoothstep(.002,.11,d));}else{diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(vein,vec2(vp.x*.73+.5,vp.z+vp.y*.35+.2)).rgb,marble);}',
          );
      };
    for (const m of tops) {
      m.userData.mix = { value: 0 };
      m.needsUpdate = true;
    }
    function coat(list, id) {
      const i = el(id).selectedIndex;
      for (const m of list) {
        m.color.setHex(metalColors[i]);
        m.metalness = i === 1 ? 0.42 : 0.94;
        m.roughness = [0.295, 0.41, 0.19, 0.35, 0.37][i];
      }
    }
    // All dimensions are metres, in cabinet coordinates.
    const slab = room.getObjectByName('ENV_StoneTop');
    const vessel = room.getObjectByName('ENV_BasinTap');
    const slabBox = new T.Box3()
      .setFromObject(slab, true)
      .translate(current.position.clone().negate());
    const deckY = slabBox.max.y,
      deckDepth = slabBox.max.z - slabBox.min.z;
    const topVariants = [];
    const basinZ = -0.218;
    const tapNode = vessel.children.find(
      (o) => o.isMesh && o.material.name.startsWith('Satin'),
    );
    // The brass primitive includes the vessel's drain. Retain only faucet triangles.
    const faucetOnly = tapNode.geometry.clone();
    const localTap = new T.Matrix4()
      .copy(room.matrixWorld)
      .invert()
      .multiply(tapNode.matrixWorld);
    const xyzTap = faucetOnly.attributes.position;
    const tri =
      faucetOnly.index?.array ||
      Array.from({ length: xyzTap.count }, (_, i) => i);
    const keepTap = [],
      vertex = new T.Vector3();
    for (let i = 0; i < tri.length; i += 3) {
      vertex.fromBufferAttribute(xyzTap, tri[i]).applyMatrix4(localTap);
      if (vertex.z > -0.3 && vertex.y < deckY + 0.07) continue;
      keepTap.push(tri[i], tri[i + 1], tri[i + 2]);
    }
    faucetOnly.setIndex(keepTap);
    const tapMat = taps[0],
      bowlMat = bowls[0],
      stoneMat = tops[0];
    function basinRing(a, b, power, scale) {
      const points = [];
      for (let j = 0; j < 96; j++) {
        const t = (j * Math.PI) / 48;
        const f = (v) => Math.sign(v) * Math.pow(Math.abs(v), power);
        points.push(
          new T.Vector2(
            scale * a * f(Math.cos(t)),
            -basinZ + scale * b * f(Math.sin(t)),
          ),
        );
      }
      return points;
    }
    function newTop(oval) {
      const group = new T.Group();
      room.add(group);
      topVariants.push(group);
      group.name = oval ? 'Integrated oval' : 'Rectangular undermount';
      const a = oval ? 0.213 : 0.219,
        b = oval ? 0.154 : 0.15,
        power = oval ? 1 : 0.24;
      const edge = basinRing(a, b, power, 1);
      const face = new T.Shape();
      const left = slabBox.min.x + 0.0015,
        right = slabBox.max.x - 0.0015,
        front = -slabBox.max.z + 0.0015,
        back = -slabBox.min.z - 0.0015;
      face.moveTo(left, front);
      face.lineTo(right, front);
      face.lineTo(right, back);
      face.lineTo(left, back);
      face.closePath();
      const hole = new T.Path(edge);
      hole.closePath();
      face.holes.push(hole);
      const thick = deckY - slabBox.min.y;
      const deck = new T.ExtrudeGeometry(face, {
        depth: thick - 0.003,
        bevelEnabled: true,
        bevelSize: 0.0015,
        bevelThickness: 0.0015,
        bevelSegments: 3,
      });
      deck.rotateX(-Math.PI / 2);
      solid(group, deck, stoneMat, 0, slabBox.min.y + 0.0015, 0).name =
        'Deck with cutout';
      const profile = oval
        ? [
            [1.014, 0],
            [1, -0.0015],
            [0.979, -0.006],
            [0.943, -0.023],
            [0.855, -0.06],
            [0.72, -0.091],
            [0.56, -0.109],
            [0.36, -0.118],
            [0.14, -0.124],
            [0.01, -0.125],
          ]
        : [
            [1.04, -thick + 0.001],
            [0.996, -thick],
            [0.966, -0.038],
            [0.95, -0.044],
            [0.922, -0.096],
            [0.9, -0.111],
            [0.86, -0.122],
            [0.81, -0.128],
            [0.73, -0.132],
            [0.5, -0.134],
            [0.15, -0.138],
            [0.01, -0.139],
          ];
      const xyz = [],
        indices = [];
      profile.forEach(([scale, y], i) => {
        basinRing(a, b, power, scale).forEach(({ x, y: z }, j) => {
          xyz.push(x, y, -z);
          const k = i * 96 + j,
            next = i * 96 + ((j + 1) % 96);
          if (i) indices.push(k - 96, next - 96, k, k, next - 96, next);
        });
      });
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      const mat = oval ? stoneMat : bowlMat;
      mat.side = T.DoubleSide;
      mat.needsUpdate = true;
      solid(group, geo, mat, 0, deckY, 0).name = 'Recessed bowl';
      solid(
        group,
        new T.CylinderGeometry(0.023, 0.023, 0.005, 48),
        tapMat,
        0,
        deckY + profile.at(-1)[1] + 0.003,
        basinZ,
      ).name = 'Drain';
      const tap = tapNode.clone();
      tap.geometry = faucetOnly;
      tap.matrixAutoUpdate = false;
      tap.matrix.copy(room.matrixWorld).invert().multiply(tapNode.matrixWorld);
      tap.matrix.premultiply(new T.Matrix4().makeTranslation(0, -deckY, 0.46));
      tap.matrix.premultiply(new T.Matrix4().makeScale(1, 0.61, 0.73));
      tap.matrix.premultiply(new T.Matrix4().makeTranslation(0, deckY, -0.46));
      group.add(tap);
    }
    newTop(true);
    newTop(false);
    function changeTop() {
      const i = el('topType').selectedIndex;
      slab.visible = vessel.visible = i === 0;
      topVariants.forEach((g, j) => (g.visible = i === j + 1));
      el('bowl').closest('.stepField').hidden = i === 1;
      el('bowlLabel').textContent = i === 2 ? 'Undermount bowl' : 'Vessel bowl';
      el('topNote').textContent =
        (i === 1
          ? 'Bowl matches the top. '
          : i === 2
            ? 'Recessed bowl. '
            : 'Raised bowl. ') +
        Math.round((slabBox.max.x - slabBox.min.x) * 1000) +
        ' × ' +
        Math.round(deckDepth * 1000) +
        ' mm · Centred';
    }
    function seeTop() {
      view36('top');
    }
    el('topZoom').onclick = seeTop;

    const extra = new T.Group();
    room.add(extra);
    const central = new T.Group();
    current.add(central);
    const bay = Math.min(0.61, row.width_in * 0.0254) - 0.108;
    const shelves = new T.Group(),
      slide = new T.Group();
    central.add(shelves, slide);
    for (const sign of [-1, 1]) {
      const width = (bay - 0.19) / 2;
      boxAt(
        shelves,
        sign * (0.095 + width / 2),
        0,
        -0.277,
        width,
        0.017,
        0.408,
      );
      boxAt(slide, sign * (0.095 + width / 2), 0, -0.267, width, 0.013, 0.39);
      for (const x of [0.098, bay / 2 - 0.004])
        boxAt(slide, sign * x, 0.04, -0.267, 0.008, 0.078, 0.39);
      boxAt(
        slide,
        sign * (0.095 + width / 2),
        0.035,
        -0.457,
        width,
        0.068,
        0.009,
      );
      boxAt(
        slide,
        (sign * bay) / 2,
        0.002,
        -0.267,
        0.007,
        0.019,
        0.39,
        fitting,
      );
    }
    boxAt(slide, 0, 0, -0.106, 0.19, 0.013, 0.068);
    boxAt(slide, 0, 0.03, -0.077, bay, 0.06, 0.01);
    slide.position.y = 0.216;
    const resetRack = () => {
      tray.goal = tray.value = slide.position.z = 0;
      el('extend').textContent = 'Extend tray';
    };
    const trim = frames[0],
      cutouts = [],
      glassNodes = [];
    const inverseRoom = room.matrixWorld.clone().invert();
    const archRoot = room.getObjectByName('ENV_Architecture');
    archRoot.traverse((o) => {
      if (!o.isMesh) return;
      const name = o.material.name;
      if (name.startsWith('Silver')) {
        glassNodes.push(o);
        return;
      }
      const panel = /Brushed brass|Blackened bronze|Smoked oak/.test(name);
      const back =
        name.startsWith('Limestone') &&
        ['Cambridge', 'Hamlet'].includes(row.collection);
      if (!panel && !back) return;
      const g = o.geometry,
        attr = g.attributes.position,
        idx = g.index?.array || Array.from({ length: attr.count }, (_, i) => i);
      const m = inverseRoom.clone().multiply(o.matrixWorld);
      const v = new T.Vector3(),
        marked = [];
      for (let j = 0; j < attr.count; j++) {
        v.fromBufferAttribute(attr, j).applyMatrix4(m);
        marked.push(
          panel
            ? Math.abs(v.x) < 0.364 &&
                v.y > 1.13 &&
                v.y < 2.02 &&
                v.z > -0.537 &&
                v.z < -0.495
            : Math.abs(v.x) < rowWidth / 2 + 0.002 &&
                v.y > 0.897 &&
                v.y < 1.104 &&
                v.z > -0.54 &&
                v.z < -0.525,
        );
      }
      const keep = [];
      for (let i = 0; i < idx.length; i += 3)
        if (!marked[idx[i]] || !marked[idx[i + 1]] || !marked[idx[i + 2]])
          keep.push(idx[i], idx[i + 1], idx[i + 2]);
      if (keep.length !== idx.length) {
        const orig = g.index;
        g.setIndex(keep);
        const filtered = g.index;
        cutouts.push({ geo: g, orig, filtered, panel });
      }
    });
    const splash = boxAt(
      extra,
      0,
      deckY + 0.052,
      -0.515,
      rowWidth,
      0.104,
      0.025,
      stoneMat,
    );
    const mirrorOptions = [];
    function outline(w, h, r, arched, depth) {
      const shape = new T.Shape(),
        a = w / 2,
        b = h / 2,
        d = arched ? 0.005 : r;
      shape.moveTo(-a + d, -b);
      shape.lineTo(a - d, -b);
      shape.quadraticCurveTo(a, -b, a, -b + d);
      shape.lineTo(a, b - r);
      shape.absarc(a - r, b - r, r, 0, Math.PI / 2, false);
      shape.lineTo(-a + r, b);
      shape.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI, false);
      shape.lineTo(-a, -b + d);
      shape.quadraticCurveTo(-a, -b, -a + d, -b);
      return new T.ExtrudeGeometry(shape, {
        depth,
        bevelThickness: 0.001,
        bevelSize: 0.001,
        bevelSegments: 2,
        curveSegments: 32,
      });
    }
    for (const [w, h, r, arch] of [
      [0.68, 0.68, 0.3399, false],
      [0.62, 0.78, 0.034, false],
      [0.616, 0.79, 0.3079, true],
      [0.55, 0.82, 0.2749, false],
    ]) {
      const g = new T.Group();
      extra.add(g);
      mirrorOptions.push(g);
      solid(g, outline(w, h, r, arch, 0.032), trim, 0, 1.575, -0.526);
      solid(
        g,
        outline(w - 0.026, h - 0.026, r - 0.013, arch, 0.003),
        glassNodes[0].material,
        0,
        1.575,
        -0.493,
      );
    }
    const tapStyles = [];
    function cyl(g, x, y, z, r, h, mat = tapMat) {
      return solid(g, new T.CylinderGeometry(r, r, h, 32), mat, x, y, z);
    }
    for (const wide of [false, true]) {
      const g = new T.Group();
      extra.add(g);
      tapStyles.push(g);
      g.position.set(0, deckY, -0.458);
      if (!wide) boxAt(g, 0, 0.005, 0, 0.153, 0.01, 0.051, tapMat);
      for (const side of [-1, 1]) {
        const x = side * (wide ? 0.1016 : 0.0508);
        cyl(g, x, 0.009, 0, 0.021, 0.018);
        cyl(g, x, 0.032, 0, 0.014, 0.04);
        cyl(g, x, 0.053, 0, 0.016, 0.012);
        boxAt(g, x + side * 0.025, 0.055, 0, 0.062, 0.009, 0.012, tapMat);
      }
      cyl(g, 0, 0.008, 0, 0.023, 0.016);
      const curve = new T.CatmullRomCurve3(
        [
          [0, 0],
          [0, 0.1],
          [0.02, 0.173],
          [0.105, 0.204],
          [0.172, 0.164],
          [0.175, 0.137],
        ].map(([z, y]) => new T.Vector3(0, y, z)),
      );
      solid(
        g,
        new T.TubeGeometry(curve, 50, 0.012, 16, false),
        tapMat,
        0,
        0,
        0,
      );
      cyl(g, 0, 0.135, 0.175, 0.014, 0.014);
    }
    const plug = cyl(extra, 0, deckY + 0.021, basinZ, 0.021, 0.004);
    const originalTaps = topVariants.map((g) => g.children.at(-1));
    const groups = { pull: pulls, knob: knobs };
    for (const set of pulls) {
      const anchor = set[1],
        edge = new T.Group(),
        square = new T.Group();
      anchor.parent.add(edge, square);
      set.push(edge, square);
      edge.position.copy(anchor.position);
      square.position.copy(anchor.position);
      const front = anchor.parent.parent.children.find(
        (o) => o.isMesh && /Oak|Lacquer/.test(o.material.name),
      );
      const dy = front
        ? new T.Box3().setFromObject(front, true).max.y -
          current.position.y -
          anchor.position.y
        : 0.08;
      boxAt(edge, 0, dy - 0.011, 0.002, 0.138, 0.022, 0.004, fitting);
      boxAt(edge, 0, dy - 0.002, 0.012, 0.138, 0.004, 0.024, fitting);
      boxAt(edge, 0, dy - 0.006, 0.022, 0.138, 0.011, 0.004, fitting);
      boxAt(square, 0, 0, 0.029, 0.14, 0.011, 0.011, fitting);
      for (const x of [-0.064, 0.064])
        boxAt(square, x, 0, 0.013, 0.012, 0.011, 0.026, fitting);
    }
    for (const set of knobs) {
      const g = new T.Group();
      set[1].parent.add(g);
      set.push(g);
      g.position.copy(set[1].position);
      solid(
        g,
        new T.CylinderGeometry(0.006, 0.011, 0.019, 32),
        fitting,
        0,
        0,
        0.0095,
      ).rotation.x = Math.PI / 2;
      solid(
        g,
        new T.SphereGeometry(0.017, 32, 18),
        fitting,
        0,
        0,
        0.021,
      ).scale.z = 0.53;
      {
        const oval = new T.Group();
        set[1].parent.add(oval);
        set.push(oval);
        oval.position.copy(g.position);
        solid(oval,new T.CylinderGeometry(.006,.009,.019,32),fitting,0,0,.0095).rotation.x=Math.PI/2;
        solid(oval,new T.SphereGeometry(.018,40,20),fitting,0,0,.021).scale.set(1,.68,.42);
      }
    }
    const customParts = [],
      uploadedMaps = new Map(),
      assetErrors = [];
    async function installAsset(setting) {
      const [k, n] = setting.code.split('-'),
        i = Number(n),
        src =
          '/api/options/' + row.id + '/' + setting.code + '?v=' + setting.rev;
      if (setting.mime.startsWith('image/')) {
        const tex = await new T.TextureLoader().loadAsync(src);
        tex.colorSpace = T.SRGBColorSpace;
        tex.flipY = false;
        tex.wrapS = tex.wrapT = T.RepeatWrapping;
        uploadedMaps.set(setting.code, tex);
        return;
      }
      const model = (await loader.loadAsync(src)).scene;
      const bounds = new T.Box3().setFromObject(model, true),
        dims = bounds.getSize(new T.Vector3()),
        mid = bounds.getCenter(new T.Vector3());
      if (Math.min(...dims.toArray()) < 1e-6) throw Error('Empty geometry');
      const place = (parent, x, y, z, w, h, d, align) => {
        const g = new T.Group(),
          copy = model.clone();
        copy.position.sub(mid);
        g.add(copy);
        const scale = Math.min(w / dims.x, h / dims.y, d / dims.z);
        g.scale.setScalar(scale);
        g.position.set(
          x,
          y + (align === 'base' ? (dims.y * scale) / 2 : 0),
          z + (align === 'front' ? (dims.z * scale) / 2 : 0),
        );
        g.traverse((o) => {
          if (o.isMesh) o.castShadow = o.receiveShadow = true;
        });
        parent.add(g);
        g.visible = false;
        customParts.push({ k, i, g });
      };
      if (groups[k])
        for (const a of groups[k]) {
          const anchor = a[1];
          place(
            anchor.parent,
            anchor.position.x,
            anchor.position.y,
            0,
            k === 'pull' ? 0.205 : 0.044,
            0.05,
            0.05,
            'front',
          );
        }
      if (k === 'mirror')
        place(extra, 0, 1.575, -0.53, 0.71, 0.83, 0.07, 'front');
      if (k === 'faucet')
        place(extra, 0, deckY, -0.37, 0.28, 0.29, 0.225, 'base');
      if (k === 'storage')
        for (const t of inserts)
          place(
            t.parent,
            t.position.x,
            0.702,
            -0.244,
            row.width_in === 60 ? 0.35 : 0.198,
            0.08,
            0.39,
            'base',
          );
    }
    const optionsForModel = await optionsPromise;
    if (request !== serial) return;
    await Promise.all(
      optionsForModel
        .filter((s) => s.mime && s.enabled)
        .map(async (s) => {
          try {
            await installAsset(s);
          } catch {
            assetErrors.push(s.code);
          }
        }),
    );
    if (request !== serial) {
      for (const m of uploadedMaps.values()) m.dispose();
      return;
    }
    function adjustFittings() {
      const choice = (k) => el(k).selectedIndex;
      const rack = choice('interior');
      shelves.visible = rack === 1 || rack === 2;
      shelves.position.y = rack === 1 ? 0.39 : 0.54;
      slide.visible = rack === 3;
      el('extend').hidden = !slide.visible;
      if (!slide.visible) resetRack();
      const full = choice('set') === 0,
        deck = choice('topType'),
        mir = choice('mirror'),
        f = choice('faucet');
      const replaced = (k) =>
        customParts.some((p) => p.k === k && p.i === choice(k));
      for (const { k, i, g } of customParts)
        g.visible =
          i === choice(k) && (!['faucet', 'mirror'].includes(k) || full);
      for (const k of ['pull', 'knob'])
        if (replaced(k))
          for (const a of groups[k]) for (const obj of a) obj.visible = false;
      if (replaced('storage')) for (const t of inserts) t.visible = false;
      const origMir = full && !mir && !replaced('mirror');
      for (const c of cutouts)
        c.geo.index = c.panel && origMir ? c.orig : c.filtered;
      glassNodes.forEach((g) => (g.visible = origMir));
      mirrorOptions.forEach(
        (g, i) => (g.visible = full && mir === i + 1 && !replaced('mirror')),
      );
      tapNode.visible = full && !f && !replaced('faucet');
      originalTaps.forEach((t) => (t.visible = tapNode.visible));
      plug.visible = !deck && !tapNode.visible;
      tapStyles.forEach((g, i) => {
        g.visible = full && f === i + 1 && !replaced('faucet');
        g.scale.y = deck ? 0.77 : 1.27;
      });
      splash.visible = choice('splash') === 1;
      const tex = uploadedMaps.get('stone-' + choice('stone'));
      stoneMat.map = tex || null;
      if (tex) {
        stoneMat.color.setHex(0xffffff);
        stoneMat.userData.mix.value = 0;
      }
      stoneMat.needsUpdate = true;
      const woodOverride = uploadedMaps.get('finish-' + pick);
      if (woodOverride)
        for (const m of ext) {
          m.map = woodOverride;
          m.bumpMap = null;
          m.color.setHex(0xffffff);
          m.needsUpdate = true;
        }
    }

    const keys = Object.keys(schema);
    const rec = (k, i) => optionsForModel.find((r) => r.code === k + '-' + i);
    const record = (k, i) =>
      rec(k, i) || {
        price: schema[k][i + 1][1] * 100,
        sku: (k + '-' + i).toUpperCase(),
        enabled: 1,
        stock: 99,
      };
    const valid = (k, i) =>
      Number.isInteger(i) &&
      i >= 0 &&
      i < (k === 'finish' ? paints.length : el(k).options.length) &&
      record(k, i).enabled;
    const getIndex = (k) => (k === 'finish' ? pick : el(k).selectedIndex);
    const assign = (k, i) => {
      if (k === 'finish') pick = i;
      else el(k).selectedIndex = i;
    };
    const baseListing = entries.find(
      (r) => r.model === row.id && r.id === params.get('listing'),
    ) ||
      entries.find((r) => r.model === row.id && r.active) ||
      entries.find((r) => r.model === row.id) || {
        sku: 'DEMO-' + row.id.toUpperCase(),
        price: 0,
        stock: 0,
      };
    const money = (v) =>
      new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
      }).format(v / 100);
    const active = (k) => {
      const set = getIndex('set');
      if (['storage', 'pull'].includes(k)) return hasDrawers;
      if (['topType', 'stone', 'splash', 'bowl'].includes(k))
        return set !== 2 && (k !== 'bowl' || getIndex('topType') !== 1);
      if (['tap', 'faucet', 'mirror', 'frameFinish'].includes(k))
        return set === 0;
      return true;
    };
    function validateChoices() {
      for (const k of keys) {
        if (k === 'finish' && pick === 7) continue;
        if (valid(k, getIndex(k))) continue;
        const next = schema[k].slice(1).findIndex((_, i) => valid(k, i));
        assign(k, next < 0 ? 0 : next);
      }
    }
    function priceNow() {
      const parts = [],
        summary = [],
        issues = [];
      let total = baseListing.price,
        stock = baseListing.active ? baseListing.stock : 0;
      for (const k of keys) {
        if (!active(k)) continue;
        const i = getIndex(k);
        if (k === 'finish' && i === 7) {
          issues.push('Temporary texture. Select a catalogue finish to save.');
          continue;
        }
        const r = record(k, i);
        if (!r.enabled || assetErrors.includes(k + '-' + i))
          issues.push(schema[k][0] + ' unavailable');
        total += r.price;
        stock = Math.min(stock, r.stock);
        parts.push(r.sku);
        const line = document.createElement('div');
        const name = k === 'finish' ? paints[i][0] : el(k).options[i].text;
        line.textContent =
          schema[k][0] +
          ' · ' +
          name +
          '  ' +
          (r.price ? '+' + money(r.price) : 'Included') +
          ' · ' +
          r.sku;
        summary.push(line);
      }
      const sku = baseListing.sku + '/' + parts.join('/');
      const label = !stock
        ? 'Out of stock'
        : stock + (stock === 1 ? ' set available' : ' sets available');
      el('total').textContent = money(total);
      el('availability').textContent = issues.join(' · ') || label;
      el('configSku').textContent = sku;
      el('lines').replaceChildren(
        'Base · ' + money(baseListing.price) + ' · ' + baseListing.sku,
        ...summary,
      );
      el('saveDesign').disabled = el('copyDesign').disabled = !!issues.length;
      modeIndexForLoad = getIndex('set');
      el('jump').textContent =
        getIndex('set') === 2 ? 'Cabinet options' : 'Vanity top';
      el('jump').onclick = () => {
        (getIndex('set') === 2 ? el('sw') : el('topPanel')).scrollIntoView({
          block: 'start',
          behavior: 'smooth',
        });
      };
      el('result').textContent = '';
      el('shared').hidden = true;
      find('checkout').disabled =
        !!issues.length || (!stock && host.dataset.special !== 'true');
      find('packageName').textContent = [
        'Complete setup',
        'Vanity combo',
        'Cabinet only',
      ][getIndex('set')];
      report(row.id, getIndex('set'));
      product.update(row, encode(), issues.length > 0, stock);
    }
    function encode() {
      return [
        'V35',
        row.id,
        ...keys.map((k) => (active(k) ? getIndex(k) : 0)),
      ].join('.');
    }
    function decode(text) {
      const code = text.trim().split('#').at(-1);
      const [version, id, ...values] = code.split('.');
      if (
        version !== 'V35' ||
        !rows.some((r) => r.id === id) ||
        values.length !== keys.length ||
        !values.every(
          (v, j) => /^\d$/.test(v) && Number(v) < schema[keys[j]].length - 1,
        )
      )
        return null;
      return { id, values: values.map(Number) };
    }
    function restore(code) {
      const saved = decode(code);
      if (
        !saved ||
        saved.values[0] !== modeIndexForLoad ||
        (saved.values[1] === 6 && !painted)
      ) {
        el('result').textContent =
          'Use a valid code for this collection and package.';
        return;
      }
      if (saved.id !== row.id) {
        if (embedded) {
          el('result').textContent =
            'Open ' + saved.id + ' to load this design.';
          return;
        }
        pending = code;
        family.value = rows.find((r) => r.id === saved.id).collection;
        populate(rows.find((r) => r.id === saved.id).width_in);
        return;
      }
      if (saved.values.slice(2).some(Boolean)) product.channel(true);
      keys.forEach((k, j) => assign(k, saved.values[j]));
      validateChoices();
      apply();
      if (!bathMode) el('bathSwitch').click();
      if (opened) toggle.click();
      fit();
      el('result').textContent = keys.every(
        (k, j) => getIndex(k) === saved.values[j],
      )
        ? 'Design restored at current pricing.'
        : 'Some unavailable choices were reset.';
    }
    function configure() {
      for (const k of keys) {
        const list = k === 'finish' ? el('sw').children : el(k).options;
        Array.from(list).forEach((o, i) => {
          const r = record(k, i);
          o.disabled = !r.enabled;
          if (k === 'finish') {
            o.title = paints[i][0] + ' · ' + money(r.price);
            o.style.opacity = r.enabled ? 1 : 0.3;
          }
        });
      }
      const selectPreview = params.get('preview');
      if (selectPreview) {
        const [k, i] = selectPreview.split('-');
        if (keys.includes(k) && valid(k, +i)) assign(k, +i);
      }
      validateChoices();
      el('saveDesign').onclick = () => {
        try {
          localStorage.setItem(
            product.key,
            JSON.stringify({
              code: encode(),
              special: host.dataset.special === 'true',
              mood: host.dataset.mood,
            }),
          );
          el('result').textContent = 'Saved on this device for ' + title + '.';
        } catch {
          el('result').textContent =
            'Storage blocked. Copy your design code instead.';
        }
      };
      el('loadDesign').onclick = () => {
        try {
          const stored = JSON.parse(
            localStorage.getItem(product.key) || 'null',
          );
          if (stored) {
            product.channel(stored.special);
            styleSelect.value = stored.mood;
            if (styleSelect.selectedIndex < 0) styleSelect.selectedIndex = 4;
            styleSelect.onchange();
          }
          const value =
            stored?.code || localStorage.getItem('vanity35:' + row.id);
          if (value) restore(value);
          else el('result').textContent = 'No saved design for this model yet.';
        } catch {
          el('result').textContent = 'Storage unavailable.';
        }
      };
      el('restoreDesign').onclick = () =>
        restore(el('code').value.split('design=').pop().split('&')[0]);
      el('copyDesign').onclick = async () => {
        const code = encode();
        const value = location.protocol === 'file:' ? code : product.link();
        el('shared').hidden = false;
        el('shared').value = value;
        el('shared').select();
        try {
          await navigator.clipboard.writeText(value);
          el('result').textContent = 'Design copied.';
        } catch {
          el('result').textContent = 'Copy the selected text to share.';
        }
      };
    }
    function updateOptions() {
      validateChoices();
      const modeIndex = getIndex('set');
      el('camera36').querySelector('[value=top]').disabled = modeIndex === 2;
      el('topPanel').hidden = modeIndex === 2;
      host.querySelector('[data-shot=home]').textContent =
        'Full view';
      el('bathSwitch').hidden = false;

      el('fixtures').hidden = modeIndex !== 0;
      el('frameFinish').parentElement.hidden = modeIndex !== 0;
      el('bathOptions').hidden = modeIndex !== 0;
      el('reference').title = 'Original design only';
    }
    configure();

    function apply() {
      if (host.dataset.special === 'true') {
        if (getIndex('pull') === 3) assign('pull',0);
        if (![4,3,1].includes(getIndex('metal'))) assign('metal',4);
        if (![1,4].includes(getIndex('knob'))) assign('knob',1);
        for (const key of ['storage','interior']) assign(key,0);
      }
      blend = null;
      dirtyShadow = true;
      updateOptions();
      changeTop();
      for (const m of ext) {
        const src = original.get(m);
        m.map = pick < 2 ? src.map || oakTexture() : pick === 7 ? custom : null;
        applySurface(m, pick < 2, grain, anisotropy);
        if (pick === native) m.color.copy(src.color);
        else
          m.color.set(
            pick === 7 || pick === 0
              ? '#ffffff'
              : pick === 1
                ? '#9e765b'
                : paints[pick][1],
          );

      }
      el('finishName').textContent = paints[pick]?.[0] || 'Custom sample';
      Array.from(el('sw').children).forEach((b, i) =>
        b.setAttribute('aria-pressed', String(i === pick)),
      );
      for (const [groups, id] of [
        [pulls, 'pull'],
        [knobs, 'knob'],
      ])
        groups.forEach((g) =>
          g.forEach((o, i) => (o.visible = i === el(id).selectedIndex)),
        );
      coat(metalParts, 'metal');
      coat(taps, 'tap');
      coat(frames, 'frameFinish');
      for (const m of bowls)
        m.color.setHex(el('bowl').selectedIndex ? 0x262728 : 0xfafafa);
      for (const m of tops) {
        m.userData.mix.value = Number(el('stone').selectedIndex === 1);
        m.color.copy(original.get(m).color);
        if (el('stone').selectedIndex === 2) m.color.setHex(0x434346);
        if (el('stone').selectedIndex === 3) m.color.setHex(0xffffff);
        if (el('stone').selectedIndex === 4) m.userData.mix.value = 2;
      }
      for (const g of inserts) {
        g.visible = !!el('storage').selectedIndex;
        g.getObjectByName('split').visible = el('storage').selectedIndex === 2;
      }
      el('drill').hidden = !el('pull').selectedIndex;
      for (const o of originalScrews)
        o.visible = el('pull').selectedIndex === 0;
      adjustFittings();
      if (initialMode === 'cabinet') {
        slab.visible = vessel.visible = plug.visible = splash.visible = false;
        for (const part of topVariants) part.visible = false;
        for (const name of ['ENV_Vase', 'ENV_Tray', 'ENV_Soap']) {
          const prop = room.getObjectByName(name);
          if (prop) prop.visible = false;
        }
      }
      priceNow();
      render();
    }

    let wood = null;
    function oakTexture() {
      if (wood || !painted) return wood;
      wood = painted
        ? new T.TextureLoader().load(url('oak35.jpg'), () => {
            if (request === serial) render();
          })
        : null;
      if (wood) {
        wood.flipY = false;
        wood.colorSpace = T.SRGBColorSpace;
        wood.wrapS = wood.wrapT = T.RepeatWrapping;
      }
      return wood;
    }
    cleanupOptions = () => {
      for (const m of uploadedMaps.values()) m.dispose();
      wood?.dispose();
      custom?.dispose();
      custom?.image?.close?.();
      stoneTex.dispose();
      for (const m of original.values())
        if (m.map && m.map !== grain) {
          m.map.dispose();
          m.map.image?.close?.();
        }
    };
    paints.forEach(([name, color], i) => {
      const b = document.createElement('button');
      b.title = name;
      b.setAttribute('aria-label', name);
      b.style.background = color;
      b.onclick = () => {
        if (pick === i) return;
        const items = Array.from(ext, (material) => ({
          material,
          from: material.color.clone(),
        }));
        const paintedTransition = pick >= 2 && pick < 7 && i >= 2;
        blend = null;
        pick = i;
        if (immersive) return apply();
        if (paintedTransition && !reduceMotion.matches) {
          apply();
          for (const item of items) item.to = item.material.color.clone();
          blend = { items, start: performance.now() };
          tick36(blend.start);
        } else {
          // Apply the new options synchronously and dissolve only the paint.
          apply();
          if (
            draw &&
            !moving &&
            document.startViewTransition &&
            !software &&
            !reduceMotion.matches
          ) {
            cancelAnimationFrame(draw);
            draw = 0;
            dissolve(render);
          }
        }
      };
      el('sw').append(b);
    });
    // Use the first half of each authored cycle, including the matching mechanical parts.
    const parts = new Map(),
      nodes = new Map(),
      signal = controlLife.signal;
    current.updateMatrixWorld(true);
    alignClips(gltf, row.id);
    mixer = new T.AnimationMixer(current);
    opened = false;
    for (const clip of gltf.animations) {
      const name = T.PropertyBinding.parseTrackName(
        clip.tracks[0].name,
      ).nodeName;
      const obj = current.getObjectByName(name);
      const key = name.startsWith('Door_')
        ? name
        : /^(Drawer|Carrier)_/.test(name)
          ? name.replace('Carrier', 'Drawer')
          : obj.getWorldPosition(new T.Vector3()).x < 0
            ? 'Door_L'
            : 'Door_R';
      if (!parts.has(key))
        parts.set(key, { key, value: 0, goal: 0, actions: [] });
      const part = parts.get(key);
      nodes.set(obj, part);
      const a = mixer.clipAction(clip);
      a.play();
      a.paused = true;
      const start = Math.min(...clip.tracks.map((t) => t.times[0]));
      part.actions.push({ a, start, length: (clip.duration - start) / 2 });
    }
    const all = [...parts.values()],
      doors = all.filter((p) => p.key.startsWith('Door'));
    const drawersByLevel = new Map(
      all.filter((p) => !doors.includes(p)).map((p, i) => [p, 1 + (i % 3)]),
    );
    const menu = el('camera36'),
      panel = el('panel36'),
      tray = { goal: 0, value: 0 };
    let flight = null,
      dragging = false;
    const reduce = reduceMotion;
    const ease = (x) => easeAt('softClose', x);
    // Hide only opaque internal hardware while fully closed. All parts are
    // restored before hinge, drawer or storage motion starts.
    const internals = [];
    cabinet.traverse((o) => {
      if (
        o.isMesh &&
        /^(Nickel|Damper|3670 GA|Polished steel|Web Inter)/.test(
          o.material?.name,
        )
      )
        internals.push(o);
    });
    const clipped = new Set();
    function visibleParts(visible) {
      for (const o of clipped) o.visible = true;
      clipped.clear();
      if (!visible && bathMode && initialMode !== 'cabinet')
        for (const o of internals)
          if (o.visible) {
            clipped.add(o);
            o.visible = false;
          }
    }
    visibleParts(false);
    el('bathSwitch').addEventListener(
      'click',
      () => visibleParts(!bathMode || movingParts),
      { signal },
    );
    let movingParts = false, immersive = false;

    function tick36(now) {
      cancelAnimationFrame(frame);
      let busy = false;
      if (blend) {
        const t = reduce.matches
          ? 1
          : Math.min(1, Math.max(0, (now - blend.start) / 210));
        for (const { material, from, to } of blend.items)
          material.color.lerpColors(from, to, easeAt('reveal', t));
        if (t >= 1) blend = null;
        else busy = true;
      }
      let changed = false;
      function advance(p, ms) {
        if (p.value === p.goal) return;
        changed = true;
        const t = reduce.matches
          ? 1
          : T.MathUtils.clamp(
              (now - p.begin) /
                (ms * Math.max(0.27, Math.abs(p.goal - p.from))),
              0,
              1,
            );
        p.value = t === 1 ? p.goal : T.MathUtils.lerp(p.from, p.goal, ease(t));
        if (t < 1) busy = true;
      }
      if (!tray.goal) advance(tray, 380);
      for (const p of all) {
        if (p.goal || !tray.value || !doors.includes(p))
          advance(p, doors.includes(p) ? 810 : 620);
        else p.begin = now;
        for (const { a, start, length } of p.actions)
          a.time = start + p.value * length;
      }
      if (tray.goal) {
        if (doors.every((p) => p.value === 1)) advance(tray, 380);
        else tray.begin = now;
      }
      slide.position.z = tray.value * 0.304;
      if (changed) {
        const active = all.some((p) => p.value > 0 || p.goal > 0);
        if (active !== movingParts) {
          movingParts = active;
          visibleParts(active);
        }
        mixer.update(0);
        dirtyShadow = true;
      }
      if (flight) {
        const f = flight,
          t = reduce.matches
            ? 1
            : T.MathUtils.clamp((now - f.begin) / f.duration, 0, 1),
          v = easeAt(f.curve, t);
        if (f.pan) {
          framingState.cx = T.MathUtils.lerp(f.pan.from, f.pan.to, v);
          lens();
        }
        controls.target.lerpVectors(f.start, f.end, v);
        cam.position
          .setFromSphericalCoords(
            f.r * Math.pow(f.distance / Math.max(.001, f.r), v),
            T.MathUtils.lerp(f.phi, f.polar, v),
            f.theta + f.delta * v,
          )
          .add(controls.target);
        if (t === 1) {
          flight = null;
          stage.dataset.camera = f.name;
        } else busy = true;
      }
      moving = busy || dragging;
      if (immersive) return;
      // Update the actual pose before painting in this very same frame.
      // A single RAF handles camera and all moving mechanical parts.
      inFrame = true;
      controls.update();
      inFrame = false;
      if (draw) {
        cancelAnimationFrame(draw);
        draw = 0;
      }
      if (host.dataset.ready === 'true') paint(busy);
      if (busy) frame = requestAnimationFrame(tick36);
    }
    function aim(p, goal) {
      if (p.goal === goal) return;
      Object.assign(p, { from: p.value, goal, begin: performance.now() });
    }
    function changeParts(list, goal) {
      if (!goal && list.some((p) => doors.includes(p))) {
        aim(tray, 0);
        el('extend').textContent = 'Extend tray';
      }
      for (const p of list) {
        const changed = p.goal !== goal;
        aim(p, goal);
        if (
          changed &&
          list.length > 2 &&
          drawersByLevel.has(p) &&
          !reduce.matches
        )
          p.begin += drawersByLevel.get(p) * 45;
        p.button.setAttribute('aria-pressed', String(!!goal));
      }
      opened = all.some((p) => p.goal);
      toggle.textContent = opened ? 'Close all' : 'Open all';
      tick36(performance.now());
    }

    function displayPanel(show) {
      panel.hidden = !show;
      if (show) el('hide36').focus();
      el('parts36').setAttribute('aria-expanded', String(show));
    }
    el('parts36').onclick = () => displayPanel(panel.hidden);
    el('hide36').onclick = () => {
      displayPanel(false);
      el('parts36').focus();
    };
    host.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape' && !panel.hidden) el('hide36').click();
      },
      { signal },
    );
    const grid = el('grid36');
    grid.replaceChildren();
    for (const [i, k] of [
      'Door_L',
      'Door_R',
      'Drawer_1',
      'Drawer_4',
      'Drawer_2',
      'Drawer_5',
      'Drawer_3',
      'Drawer_6',
    ].entries()) {
      const p = parts.get(k);
      if (!p) continue;
      const b = (p.button = document.createElement('button'));
      b.dataset.part = k;
      b.setAttribute('aria-pressed', 'false');
      b.textContent =
        (i % 2 ? 'Right ' : 'Left ') +
        ['door', 'top', 'middle', 'bottom'][i >> 1];
      b.setAttribute('aria-label', b.textContent + (i >= 2 ? ' drawer' : ''));
      b.onclick = () => changeParts([p], 1 - p.goal);
      grid.append(b);
    }
    toggle.onclick = () => changeParts(all, +!opened);
    el('open36').onclick = () => changeParts(all, 1);
    el('close36').onclick = () => changeParts(all, 0);
    toggle.textContent = 'Open all';
    el('extend').onclick = () => {
      aim(tray, 1 - tray.goal);
      el('extend').textContent = tray.goal ? 'Retract tray' : 'Extend tray';
      if (tray.goal) changeParts(doors, 1);
      else tick36(performance.now());
    };
    function view36(id, pose, wheelScale = 1) {
      displayPanel(false);
      const top = id === 'top',
        storage = id === 'storage' || id === 'organizer';
      if (id === 'storage') {
        if (bathMode) el('bathSwitch').click();
        changeParts(all, 1);
      }
      if (top) {
        if (getIndex('set') === 2) return;
        if (!bathMode) el('bathSwitch').click();
        if (opened) toggle.click();
      }
      const near = storage || top || id === 'detail';
      const target = new T.Vector3(0, framingState.target, 0);
      let distance = homeDistance,
        angle =
          { front: 0, left: -0.73, right: 0.73 }[id] ?? framingState.azimuth,
        polar = id === 'front' ? Math.PI / 2 : framingState.polar;
      if (top) {
        target.set(0, deckY + current.position.y, -0.22 + current.position.z);
        angle = 0.2;
        polar = 0.81;
        distance = Math.max(1.62, (rowWidth + 0.28) / (0.52 * cam.aspect));
      }
      if (storage || id === 'detail') {
        target.set(0, storage ? 0.15 : 0.06, storage ? 0.33 : 0.18);
        angle = 0.18;
        polar = storage ? 0.71 : 1.34;
        distance = Math.max(
          storage ? 2.7 : 1.95,
          (rowWidth + (storage ? 0.36 : 0.12)) / (0.54 * cam.aspect),
        );
      }
      if (id === 'in' || id === 'out') {
        target.copy(controls.target);
        angle = controls.getAzimuthalAngle();
        polar = controls.getPolarAngle();
        distance =
          (flight?.name === 'in' || flight?.name === 'out'
            ? flight.distance
            : controls.getDistance()) *
          (wheelScale !== 1 ? wheelScale : id === 'in' ? 0.8 : 1.25);
      } else {
        controls.minPolarAngle = bathMode ? (top ? 0.68 : 0.95) : 0;
        detail = near;
        el('focusView').textContent = near ? 'Full view' : 'Details';
      }
      if (pose) {
        angle = pose.angle;
        polar = pose.polar;
        distance = pose.distance;
        target.copy(pose.target);
      }
      const theta = controls.getAzimuthalAngle();
      appearance?.skipTransition();
      stage.dataset.camera = 'moving';
      flight = {
        name: id === 'return' ? 'showroom' : id,
        duration: duration(
          id,
          Math.hypot(angle - theta, polar - controls.getPolarAngle()),
        ),
        curve: ['in', 'out', 'detail'].includes(id) ? 'focus' : 'orbit',
        begin: performance.now(),
        start: controls.target.clone(),
        end: target,
        r: controls.getDistance(),
        distance: T.MathUtils.clamp(
          distance,
          controls.minDistance,
          controls.maxDistance,
        ),
        theta,
        delta: Math.atan2(Math.sin(angle - theta), Math.cos(angle - theta)),
        phi: controls.getPolarAngle(),
        polar,
      };
      if (reduce.matches) tick36(performance.now());
      else {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(tick36);
      }
    }
    host.addEventListener(
      'viewchange',
      () => {
        if (host.dataset.ready !== 'true') return;
        if (browsing()) {
          if (!bathMode) el('bathSwitch').click();
          view36('return', previousPose);
        } else {
          const start = capturePose(controls);
          if (retail && flight?.destination) {
            previousPose = flight.destination;
            if (flight.pan) {
              framingState.cx = flight.pan.to;
              lens();
            }
          } else if (stage.dataset.camera !== 'moving' || !previousPose)
            previousPose = start;
          view36(
            'front',
            facingFront(retail && flight?.destination ? previousPose : start),
          );
        }
      },
      { signal },
    );
    // Smooth wheel steps in the same flight as the zoom buttons, without
    // intercepting browser zoom or scrolling inside the options panel.
    renderer.domElement.addEventListener(
      'wheel',
      (event) => {
        if (event.ctrlKey || !event.deltaY || !controls.enabled) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        const delta =
          event.deltaY *
          (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 300 : 1);
        view36(
          delta < 0 ? 'in' : 'out',
          null,
          Math.exp(Math.max(-0.24, Math.min(0.24, delta * 0.0014))),
        );
      },
      { signal, capture: true, passive: false },
    );
    menu.onchange = () => {
      view36(menu.value);
      menu.selectedIndex = 0;
    };
    for (const id of ['home', 'in', 'out'])
      el(id + '36').onclick = () => view36(id);
    el('focusView').onclick = () => view36(detail ? 'home' : 'detail');
    signal.addEventListener('abort', () => {
      flight = null;
      displayPanel(false);
    });
    stopFlight = () => {
      flight = null;
    };
    const onStart = () => {
        stage.dataset.camera = 'orbit';
        stopFlight();
        dragging = true;
      },
      onEnd = () => {
        dragging = false;
      };
    controls.addEventListener('start', onStart);
    controls.addEventListener('end', onEnd);
    signal.addEventListener('abort', () => {
      controls.removeEventListener('start', onStart);
      controls.removeEventListener('end', onEnd);
    });
    const canvas = renderer.domElement,
      ray = new T.Raycaster();
    let press = null;
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        press =
          e.isPrimary && e.button === 0
            ? { id: e.pointerId, x: e.clientX, y: e.clientY }
            : null;
      },
      { signal },
    );
    const moved = (e) =>
      Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6;
    canvas.addEventListener(
      'pointermove',
      (e) => {
        if (press && moved(e)) press = null;
      },
      { signal },
    );
    canvas.addEventListener('pointercancel', () => (press = null), { signal });
    canvas.addEventListener(
      'pointerup',
      (e) => {
        const hit =
          (!browsing() || shop) &&
          press &&
          press.id === e.pointerId &&
          !moved(e);
        press = null;
        if (!hit) return;
        const rect = canvas.getBoundingClientRect();
        ray.setFromCamera(
          new T.Vector2(
            (2 * (e.clientX - rect.left)) / rect.width - 1,
            1 - (2 * (e.clientY - rect.top)) / rect.height,
          ),
          cam,
        );
        if (browsing() && shop) {
          const id = shop.hit(ray.ray);
          if (id)
            host.dispatchEvent(new CustomEvent('store-pick', { detail: id }));
          return;
        }
        const meshes = [];
        for (const root of [current, room])
          root?.traverseVisible((o) => {
            if (o.isMesh && o.material?.visible !== false) meshes.push(o);
          });
        let obj = ray.intersectObjects(meshes, false)[0]?.object;
        while (obj && !nodes.has(obj)) obj = obj.parent;
        const p = nodes.get(obj);
        if (p) changeParts([p], 1 - p.goal);
      },
      { signal },
    );

    el('bathSwitch').addEventListener('click', () => {
      detail = false;
      el('focusView').textContent = 'Details';
    });
    for (const input of host.querySelectorAll(
      'aside select:not(#reviewState):not(#family):not(#size):not(#styleChoice)',
    ))
      input.onchange = () => {
        apply();
        if (input.id === 'set' && input.selectedIndex !== 2 && !bathMode)
          el('bathSwitch').click();
        if (
          ['mirror', 'frameFinish', 'tap', 'faucet', 'bowl'].includes(
            input.id,
          ) &&
          !bathMode
        )
          el('bathSwitch').click();
        if (input.id === 'mirror') {
          detail = false;
          el('focusView').textContent = 'Details';
          fit();
        }
        if (['topType', 'stone', 'splash', 'faucet'].includes(input.id))
          seeTop();
        if (['storage', 'interior'].includes(input.id) && input.selectedIndex) {
          if (bathMode) el('bathSwitch').click();
          changeParts(
            input.id === 'interior'
              ? doors
              : all.filter((p) => /Drawer_[14]$/.test(p.key)),
            1,
          );
          view36(input.id === 'interior' ? 'detail' : 'organizer');
        }
      };
    el('reset').onclick = () => {
      const before = el('set').selectedIndex;
      for (const s of host.querySelectorAll(
        'aside select:not(#reviewState):not(#family):not(#size):not(#styleChoice)',
      ))
        s.selectedIndex = 0;
      el('set').selectedIndex = before;
      styleSelect.selectedIndex = 4;
      styleSelect.onchange();
      pick = native;
      detail = false;
      el('focusView').textContent = 'Details';
      if (!bathMode) el('bathSwitch').click();
      if (opened) toggle.click();
      el('custom').value = '';
      el('feedback').textContent = '';
      custom?.image?.close?.();
      custom?.dispose();
      custom = null;
      apply();
      fit();
    };
    el('custom').onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        if (file.size > 12000000) throw Error();
        const img = await createImageBitmap(file, {
          resizeWidth: 1024,
          resizeHeight: 1024,
        });
        if (request !== serial) {
          img.close();
          return;
        }
        custom?.image?.close?.();
        custom?.dispose();
        custom = new T.Texture(img);
        custom.wrapS = custom.wrapT = T.RepeatWrapping;
        custom.colorSpace = T.SRGBColorSpace;
        custom.needsUpdate = true;
        pick = 7;
        apply();
        el('feedback').textContent = 'Sample applied to exterior panels.';
      } catch {
        el('feedback').textContent = 'Select a valid image under 12 MB.';
      }
    };
    el('status').textContent =
      'Two doors · ' + (hasDrawers ? 'Six drawers · ' : '') + 'Centred sink';
    el('tools36').inert = false;
    el('bar').inert = false;
    el('options').inert = false;
    el('reset').disabled = false;
    el('focusView').disabled = false;
    apply();
    if (pending) {
      const c = pending;
      pending = '';
      restore(c);
    }

    host.addEventListener('capture-catalog', () => paint(), {signal:session});
    const arParts = initialMode === 'cabinet' ? [] : [slab, vessel, ...topVariants, splash, plug, ...tapStyles];
    const arMirrors = initialMode === 'complete' ? [...glassNodes, ...mirrorOptions] : [];

    // XR owns its own frame loop. Drive the same clips and materials as the showroom.
    const interactions = {
      all, changeParts,
      partFor(node) {
        for (; node; node = node.parent) {
          if (nodes.has(node)) return nodes.get(node).key;
        }
      },
      setImmersive(active) {
        immersive = active;
        if (!active && !session.aborted) tick36(performance.now());
      },
      advance(settle = false) {
        if (!moving && !blend && !all.some(p => p.goal !== p.value)) return false;
        tick36(performance.now() + (settle ? 1500 : 0));
        return true;
      },
    };
    current.userData.measure = stockViewer(host, current, box, cam, session, () => paint(), {parts: arParts, mirrors: arMirrors, link: product.link, interactions});
    product.bind(row, () => {
      for (const k of keys.slice(2)) assign(k, 0);
      if (pick === 7) pick = native;
      apply();
    }, box.getSize(new T.Vector3()));
    reviewModel(row.id);
    const present = async () => {
      if (request !== serial) return;
      if (dressing) {
        const changed = (...ids) => ids.some((id) => el(id).selectedIndex > 0);
        const instance = captureSet({
          renderer,
          scene,
          root: current,
          room,
          mode: initialMode,
          set: dressing,
          mirrorRoots: arMirrors,
          diamondFloor: ['Craye','Stafford'].includes(row.collection),
          options: () => ({
            isolated: !bathMode,
            room: styleSelect.value !== '4' || changed('mirror', 'frameFinish'),
            top: changed('topType', 'bowl', 'stone', 'splash', 'tap', 'faucet'),
            cabinet:
              pick !== native ||
              movingParts ||
              !!blend ||
              changed('pull', 'knob', 'metal', 'interior', 'storage'),
          }),
        });
        atlas = instance;
        stage.dataset.texture = dressing.maps.every(m=>m.isCompressedTexture) ? 'ktx2' : 'webp';
        session.addEventListener(
          'abort',
          () => {
            instance.dispose();
            if (atlas === instance) atlas = null;
          },
          { once: true },
        );
      }
      let travel = 0;
      if (shop) {
        travel = await shop.select(row, current.position, styleSelect.value);
        if (request !== serial || lifetime.aborted) return;
        scene.add(shop.hall);
        shop.hall.visible = bathMode;
        stage.dataset.store = initialMode;
        stage.dataset.bays = shop.list().join(' ');
        stage.dataset.station = String(shop.active);
        stage.dataset.visit = String(1 + Number(stage.dataset.visit || 0));
      }
      stage.dataset.lighting = atlas ? 'cycles' : 'live';
      host.dataset.ready = 'true';
      controls.enabled = true;
      fit();
      if (shop && departure && travel && browsing() && !reduceMotion.matches) {
        const destination = capturePose(controls);
        departure.target.x -= travel;
        controls.target.copy(departure.target);
        cam.position
          .setFromSphericalCoords(
            departure.distance,
            departure.polar,
            departure.angle,
          )
          .add(controls.target);
        controls.update();
        const to = framingState.cx;
        framingState.cx = departure.cx;
        lens();
        view36('return', destination);
        flight.pan = { from: departure.cx, to };
        flight.destination = destination;
        flight.duration = Math.min(1480, 750 + Math.abs(travel) * 90);
      }
      departure = null;
      render();
      delete host.dataset.switching;
      host.dispatchEvent(new Event('room-ready'));
    };
    if (!retail && host.dataset.switching) dissolve(present);
    else await present();
    renderer.domElement.setAttribute(
      'aria-label',
      title + ' interactive view. Use Camera and Parts for keyboard controls.',
    );
  }
  // Keep one renderer, orbit controller, decoded buffer cache and HDR for
  // the package. Restrict the size and restore menus to the active family.
  host.addEventListener(
    'productchange',
    (e) => {
      const requested = dataset.rows.find((r) => r.id === e.detail);
      if (!requested) return;
      clearTimeout(pickTimer);
      if (selection === requested.id) {
        if (host.dataset.ready === 'true')
          host.dispatchEvent(new Event('room-ready'));
        return;
      }
      pickTimer = setTimeout(() => {
        if (lifetime.aborted) return;
        const previous = rows[0].collection;
        rows = dataset.rows.filter(
          (r) => r.collection === requested.collection,
        );
        pending = '';
        if (previous !== requested.collection) {
          family.replaceChildren(
            new Option(requested.collection, requested.collection),
          );
          product.channel(false);
          for (const d of host.querySelectorAll('aside details'))
            d.open = false;
        }
        populate(requested.width_in);
      }, 70);
    },
    { signal: lifetime },
  );
  for (const f of new Set(rows.map((r) => r.collection)))
    family.add(new Option(f, f));
  const initial = rows.find((r) => r.id === initialId);
  family.value = initial.collection;
  function populate(width) {
    const list = rows.filter((r) => r.collection === family.value);
    size.replaceChildren(
      ...list.map((r) => new Option(r.width_in + '″', r.id)),
    );
    const row = list.find((r) => r.width_in === width) || list[0];
    size.value = row.id;
    show(row).catch(fail);
  }
  family.onchange = () =>
    populate(rows.find((r) => r.id === size.value)?.width_in);
  size.onchange = () => show(rows.find((r) => r.id === size.value)).catch(fail);
  for (const b of host.querySelectorAll('[data-shot]'))
    b.onclick = () => {
      const menu = find('camera36');
      if (b.dataset.shot === 'home' && !bathMode) find('bathSwitch').click();
      menu.value = b.dataset.shot;
      menu.onchange();
    };
  find('set').options[0].text = 'Complete setup';
  find('set').options[1].text = 'Vanity combo';
  find('set').options[2].text = 'Cabinet only';
  populate(initial.width_in);
}
