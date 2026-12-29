import * as T from 'three';
import { ARSessionController } from '../../three/arSessionController.js';

function button(parent, label, click) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.onclick = click;
  parent.append(b);
  return b;
}

export function addControls(root, host, actions, changed) {
  root.className = 'arEditor';
  root.innerHTML = '<strong></strong><div class="arColors"></div><div class="arParts"></div>';
  const [label, colors, parts] = root.children;
  const { all, changeParts } = actions;
  const finishes = [...host.querySelectorAll('#sw button')].filter(b => !b.disabled && !b.hidden);
  for (const sw of finishes) {
    const b = button(colors, '', () => { sw.click(); update(); });
    b.setAttribute('aria-label', sw.getAttribute('aria-label') || sw.title);
    b.style.background = sw.style.background;
  }
  function toggle(p) {
    changeParts([p], 1 - p.goal);
    update();
  }
  const group = button(parts, '', () => {
    changeParts(all, Number(!all.every(p => p.goal)));
    update();
  });
  group.hidden = !all.length;
  const buttons = all.map(p => button(parts, p.button?.getAttribute('aria-label') || p.key, () => toggle(p)));
  function update(notify = true) {
    label.textContent = host.querySelector('#finishName').textContent;
    finishes.forEach((sw,i) => colors.children[i].setAttribute('aria-pressed', sw.getAttribute('aria-pressed')));
    group.textContent = all.every(p => p.goal) ? 'Close all' : 'Open all';
    buttons.forEach((b,i) => b.setAttribute('aria-pressed', String(Boolean(all[i].goal))));
    if (notify) changed();
  }
  update(false);
  return key => toggle(all.find(p => p.key === key));
}

export async function startXR(host, build, actions, signal) {
  const overlay = document.createElement('div');
  overlay.className = 'xrStage';
  overlay.innerHTML = '<header><span role="status"></span></header><section><div></div><footer></footer></section>';
  const [header, panel] = overlay.children;
  const [editor, footer] = panel.children;
  document.body.append(overlay);
  let renderer, session, source, controller, stopped = false;
  const end = () => session?.end().catch(() => {});
  function cleanup() {
    if (stopped) return;
    stopped = true;
    signal.removeEventListener('abort', end);
    renderer?.setAnimationLoop(null);
    if (controller) {
      controller.isActive = false;
      controller.dispose();
      actions.setImmersive(false);
    }
    renderer?.dispose();
    overlay.remove();
  }
  try {
    session = await navigator.xr.requestSession('immersive-ar', {
      requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay','local-floor'], domOverlay: {root: overlay}
    });
    session.addEventListener('end', cleanup, {once:true});
    if (signal.aborted) return end();
    signal.addEventListener('abort',end,{once:true});
    renderer = new T.WebGLRenderer({alpha:true,antialias:true});
    renderer.xr.enabled = true;
    renderer.xr.setReferenceSpaceType('local');
    await renderer.xr.setSession(session);
    const floor = await session.requestReferenceSpace('local-floor').catch(() => null);
    if (floor) renderer.xr.setReferenceSpace(floor);
    source = await session.requestHitTestSource({space:await session.requestReferenceSpace('viewer')});
    if (stopped) return;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera();
    const drawerHitMap = new Map();
    let dirty = true, bindings = [];
    const toggleDrawer = addControls(editor,host,actions,() => { dirty = true; });
    controller = new ARSessionController({renderer,camera,drawerHitMap,toggleDrawer,raycaster:new T.Raycaster()});
    const ar = controller;
    ar.isActive = true;
    ar.refSpace = renderer.xr.getReferenceSpace();
    ar.arAnchor.visible = false;
    actions.setImmersive(true);
    const key = new T.DirectionalLight(0xffffff,2);
    key.position.set(2,4,2);
    scene.add(ar.arAnchor,ar.reticle,new T.HemisphereLight(0xffffff,0xffedd8,1.6),key);

    // Share geometry and materials. Rebind visibility at motion boundaries only.
    function rebuild() {
      bindings = [];
      drawerHitMap.clear();
      ar.arAnchor.clear();
      ar.arAnchor.add(build((node,mesh,inverse) => {
        const id = actions.partFor(node);
        if (id) drawerHitMap.set(mesh,id);
        mesh.matrixAutoUpdate = false;
        mesh.updateMatrix();
        bindings.push({node,mesh,inverse});
      }));
      dirty = false;
    }
    const place = () => { if (!ar.isPlaced && ar._hasHit) ar._placeAtLastHit(); };
    button(header,'Exit AR',end);
    const confirm = button(footer,'Place on floor',place);
    // Only offer a manual fallback when the browser supplies a floor origin.
    const ahead = button(footer,'Place 1.5 m ahead',() => {
      if (!floor || ar.isPlaced) return;
      const view = renderer.xr.getCamera();
      const direction = view.getWorldDirection(new T.Vector3());
      direction.y = 0;
      if (direction.lengthSq() < .001) direction.set(0,0,-1);
      const point = view.getWorldPosition(new T.Vector3()).addScaledVector(direction.normalize(),1.5);
      ar._lastHitMatrix.makeTranslation(point.x,0,point.z);
      ar._placeAtLastHit();
    });
    const tools = document.createElement('div');
    footer.append(tools);
    button(tools,'Rotate left',() => ar.rotateBy(-Math.PI/12));
    button(tools,'Rotate right',() => ar.rotateBy(Math.PI/12));
    button(tools,'Reposition',() => { ar._hasHit = false; ar.reposition(); });
    function updateUI() {
      header.firstChild.textContent = ar.isPlaced ? 'Tap a door or drawer' :
        ar._hasHit ? 'Tap the ring to place' : 'Move slowly and aim at the floor';
      ahead.hidden = !floor || ar.isPlaced || ar._hasHit;
      confirm.hidden = ar.isPlaced || !ahead.hidden;
      confirm.disabled = !ar._hasHit;
      tools.hidden = editor.hidden = !ar.isPlaced;
    }
    ar._callbacks.onSessionStateChange = updateUI;
    updateUI();
    if (session.domOverlayState) overlay.classList.add('active');
    overlay.addEventListener('beforexrselect', e => {
      if (e.target.closest('header,section')) e.preventDefault();
    });
    session.addEventListener('select', e => ar._handleXRSelect(e));
    let animating = false;
    renderer.setAnimationLoop((_,frame) => {
      if (!frame || stopped) return;
      if (!ar.isPlaced) {
        let surface;
        for (const hit of frame.getHitTestResults(source)) {
          const matrix = hit.getPose(ar.refSpace)?.transform.matrix;
          if (matrix && matrix[5] > .9 && (!floor || Math.abs(matrix[13]) < .35)) {
            surface = matrix;
            break;
          }
        }
        if (surface) {
          ar._lastHitMatrix.fromArray(surface);
          ar.reticle.matrix.copy(ar._lastHitMatrix);
          ar.reticle.matrixWorldNeedsUpdate = true;
        }
        ar.reticle.visible = Boolean(surface);
        if (ar._hasHit !== ar.reticle.visible) {
          ar._hasHit = ar.reticle.visible;
          updateUI();
        }
      }
      const moving = actions.advance();
      if (dirty || moving !== animating) rebuild();
      else if (moving) {
        for (const {node,mesh,inverse} of bindings) {
          node.updateWorldMatrix(true,false);
          mesh.matrix.multiplyMatrices(inverse,node.matrixWorld);
          mesh.matrixWorldNeedsUpdate = true;
        }
      }
      animating = moving;
      renderer.render(scene,camera);
    });
  } catch (error) {
    if (session) await end();
    cleanup();
    throw error;
  }
}
