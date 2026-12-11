import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  CABINET_FINISHES,
  COUNTERTOP_FINISHES,
  HARDWARE_FINISHES,
  WIDTH_OPTIONS,
} from '../config/productConfig';
import { getCountertopTexture } from '../utils/proceduralTextures';
import { AccessoryBuilder } from './AccessoryBuilder';
import { getSharedAssetLoaders } from './AssetLoaders';
import { BathroomRoomBuilder } from './BathroomRoomBuilder';
import { DimensionOverlay } from './DimensionOverlay';
import { ShowroomLighting } from './ShowroomLighting';
import { WebXRController } from './WebXRController';

const SHOWROOM_GLB_URL = '/models/Showroom_Bathroom_Modern.glb';

// Exact closed rest positions in glTF local millimeter coordinates
const D1_CLOSED_POS = new THREE.Vector3(0, 523.5, 238.075);
const D2_CLOSED_POS = new THREE.Vector3(0, 265.0, 238.075);

const OPPOSITE_DRAWER_ACTIONS = {
  Drawer01_Open: 'Drawer01_Close',
  Drawer01_Close: 'Drawer01_Open',
  Drawer02_Open: 'Drawer02_Close',
  Drawer02_Close: 'Drawer02_Open',
  Drawer_L1_Open: 'Drawer_L1_Close',
  Drawer_L1_Close: 'Drawer_L1_Open',
  Drawer_L2_Open: 'Drawer_L2_Close',
  Drawer_L2_Close: 'Drawer_L2_Open',
  Drawer_R1_Open: 'Drawer_R1_Close',
  Drawer_R1_Close: 'Drawer_R1_Open',
  Drawer_R2_Open: 'Drawer_R2_Close',
  Drawer_R2_Close: 'Drawer_R2_Open',
  All_Drawers_Open: 'All_Drawers_Close',
  All_Drawers_Close: 'All_Drawers_Open',
};

const CAMERA_PRESETS = {
  threeQuarter: { pos: new THREE.Vector3(1.38, 1.46, 2.58), target: new THREE.Vector3(0, 0.86, 0.0), fov: 36 },
  front: { pos: new THREE.Vector3(0, 1.08, 2.68), target: new THREE.Vector3(0, 0.86, 0.0), fov: 36 },
  top: { pos: new THREE.Vector3(0, 1.88, 0.96), target: new THREE.Vector3(0, 0.82, -0.02), fov: 36 },
  drawers: { pos: new THREE.Vector3(1.05, 0.94, 1.72), target: new THREE.Vector3(0, 0.44, 0.22), fov: 36 },
  showroom: { pos: new THREE.Vector3(0.18, 1.52, 3.82), target: new THREE.Vector3(0.0, 0.98, 0.28), fov: 58 },
};

// Interior camera bounds inside Showroom_Bathroom_Modern.glb:
// Floor Y=0.0, Ceiling Y=3.00, Vanity back wall Z=-0.244, Opposite wall Z=+4.356,
// Side walls X=-2.60 / +2.60 (glass walk-in shower starts at X=+1.55).
const CAMERA_AZIMUTH_LIMIT = Math.PI * 0.32;
const CAMERA_POLAR_MIN = 0.38;
const CAMERA_POLAR_MAX = Math.PI / 2 - 0.04;
const CAMERA_DISTANCE_MIN = 0.85;
const CAMERA_DISTANCE_MAX = 3.75;

const TARGET_BOUNDS = {
  min: new THREE.Vector3(-0.75, 0.35, -0.10),
  max: new THREE.Vector3(0.75, 1.45, 0.65),
};

const ROOM_CAMERA_BOUNDS = {
  min: new THREE.Vector3(-2.25, 0.22, 0.18),
  max: new THREE.Vector3(2.25, 2.68, 3.95),
};

/**
 * Clamp camera position and OrbitControls target strictly inside the showroom interior.
 * Scales the target->camera vector cleanly when hitting side walls, ceiling, or opposite
 * wall so damping does not jitter, then enforces a hard interior bounding box clamp.
 */
function clampCameraPoseToShowroom(pos, target) {
  const offset = pos.clone().sub(target);
  target.clamp(TARGET_BOUNDS.min, TARGET_BOUNDS.max);
  pos.copy(target).add(offset);

  let t = 1.0;
  if (pos.x > ROOM_CAMERA_BOUNDS.max.x && offset.x > 1e-5) {
    t = Math.min(t, (ROOM_CAMERA_BOUNDS.max.x - target.x) / offset.x);
  } else if (pos.x < ROOM_CAMERA_BOUNDS.min.x && offset.x < -1e-5) {
    t = Math.min(t, (ROOM_CAMERA_BOUNDS.min.x - target.x) / offset.x);
  }

  if (pos.y > ROOM_CAMERA_BOUNDS.max.y && offset.y > 1e-5) {
    t = Math.min(t, (ROOM_CAMERA_BOUNDS.max.y - target.y) / offset.y);
  } else if (pos.y < ROOM_CAMERA_BOUNDS.min.y && offset.y < -1e-5) {
    t = Math.min(t, (ROOM_CAMERA_BOUNDS.min.y - target.y) / offset.y);
  }

  if (pos.z > ROOM_CAMERA_BOUNDS.max.z && offset.z > 1e-5) {
    t = Math.min(t, (ROOM_CAMERA_BOUNDS.max.z - target.z) / offset.z);
  }

  if (t < 1.0) {
    t = Math.max(0.0, t);
    pos.copy(target).addScaledVector(offset, t);
  }

  pos.clamp(ROOM_CAMERA_BOUNDS.min, ROOM_CAMERA_BOUNDS.max);
}

/**
 * Upgrade a MeshStandardMaterial (or compatible material) to MeshPhysicalMaterial
 * while preserving all existing maps and scalar parameters.
 */
function upgradeToPhysicalMaterial(srcMat, overrides = {}) {
  if (!srcMat) return srcMat;
  if (srcMat.isMeshPhysicalMaterial) {
    Object.assign(srcMat, overrides);
    srcMat.needsUpdate = true;
    return srcMat;
  }

  const phys = new THREE.MeshPhysicalMaterial({
    name: srcMat.name,
    color: srcMat.color ? srcMat.color.clone() : new THREE.Color('#ffffff'),
    roughness: srcMat.roughness ?? 0.5,
    metalness: srcMat.metalness ?? 0.0,
    map: srcMat.map || null,
    normalMap: srcMat.normalMap || null,
    normalScale: srcMat.normalScale ? srcMat.normalScale.clone() : new THREE.Vector2(1, 1),
    roughnessMap: srcMat.roughnessMap || null,
    metalnessMap: srcMat.metalnessMap || null,
    aoMap: srcMat.aoMap || null,
    aoMapIntensity: srcMat.aoMapIntensity ?? 1.0,
    emissive: srcMat.emissive ? srcMat.emissive.clone() : new THREE.Color('#000000'),
    emissiveMap: srcMat.emissiveMap || null,
    emissiveIntensity: srcMat.emissiveIntensity ?? 1.0,
    envMapIntensity: srcMat.envMapIntensity ?? 1.0,
    transparent: Boolean(srcMat.transparent),
    opacity: srcMat.opacity ?? 1.0,
    vertexColors: Boolean(srcMat.vertexColors),
    side: srcMat.side ?? THREE.FrontSide,
    ...overrides,
  });

  if (srcMat.alphaMap) phys.alphaMap = srcMat.alphaMap;
  if (srcMat.bumpMap) {
    phys.bumpMap = srcMat.bumpMap;
    phys.bumpScale = srcMat.bumpScale ?? 1.0;
  }
  return phys;
}

export class VanitySceneManager {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#e8e6e1');

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    this.camera = new THREE.PerspectiveCamera(36, width / height, 0.05, 35);
    this.camera.position.copy(CAMERA_PRESETS.threeQuarter.pos);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    // Shared GLTF/DRACO/KTX2/Meshopt/HDR asset loader
    this.assetLoaders = getSharedAssetLoaders(this.renderer);

    // PMREM Studio Environment for physically-based brass & mirror reflections
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    pmremGenerator.compileEquirectangularShader();
    this.defaultEnv = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.defaultEnv;

    this.hdrMaps = { studio: null, warm: null };
    this._loadHdrEnvironments(pmremGenerator);

    // Smooth constrained OrbitControls (keep camera strictly inside enclosed 4-wall showroom)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.target.copy(CAMERA_PRESETS.threeQuarter.target);
    this.controls.minDistance = CAMERA_DISTANCE_MIN;
    this.controls.maxDistance = CAMERA_DISTANCE_MAX;
    this.controls.minPolarAngle = CAMERA_POLAR_MIN;
    this.controls.maxPolarAngle = CAMERA_POLAR_MAX;
    this.controls.minAzimuthAngle = -CAMERA_AZIMUTH_LIMIT;
    this.controls.maxAzimuthAngle = CAMERA_AZIMUTH_LIMIT;
    this._autoRotateDir = 1;
    this.controls.update();
    this._clampCameraAndTarget();

    this.lastInteractionTime = performance.now();
    this.activeWidthId = '31';
    this.isDisposed = false;

    // Sub-builders
    this.roomBuilder = new BathroomRoomBuilder();
    this.scene.add(this.roomBuilder.root);

    this.accessoryBuilder = new AccessoryBuilder();
    this.scene.add(this.accessoryBuilder.root);

    this.dimensionOverlay = new DimensionOverlay();
    this.scene.add(this.dimensionOverlay.root);

    // Architectural Showroom Lighting & N8AO + Bloom + Output EffectComposer
    this.showroomLighting = new ShowroomLighting(this.scene, this.camera, this.renderer, {
      width,
      height,
      roomBuilder: this.roomBuilder,
    });
    this.composer = this.showroomLighting.composer;

    // WebXR VR Controller (local-floor 1:1 meter camera rig, teleportation, snap turn, drawer interaction)
    this.webXR = new WebXRController(this.scene, this.camera, this.renderer, {
      controls: this.controls,
      getDrawerHitMap: () => this.drawerHitMap,
      onToggleDrawer: (id) => this.toggleDrawer(id),
      onSessionChange: (presenting) => {
        if (this.callbacks.onVRSessionChange) {
          this.callbacks.onVRSessionChange(presenting);
        }
      },
    });

    // Model & Animation state
    this.showroomRoot = null;
    this.modelRoot = null;
    this.mixer = null;
    this.actions = {};
    this.d1Node = null;
    this.d2Node = null;
    this.backsplashMesh = null;
    this.tray1Node = null;
    this.tray2Node = null;

    this.materials = {
      cabinet: null,
      legs: null,
      hardware: null,
      countertop: null,
      sink: null,
    };
    this.materialSlots = {
      cabinet: [],
      legs: [],
      hardware: [],
      sink: [],
    };

    this.drawerState = {
      d1Open: false,
      d2Open: false,
      l1Open: false,
      l2Open: false,
      r1Open: false,
      r2Open: false,
    };
    this.drawerHitMap = new Map();
    this.dL1Node = null;
    this.dL2Node = null;
    this.dR1Node = null;
    this.dR2Node = null;

    this.cameraTween = null;

    this.raycaster = new THREE.Raycaster();
    this.pointerDownPos = new THREE.Vector2();
    this._bindEvents();

    this.clock = new THREE.Clock();

    // Load Option A Blender showroom GLB if available (falls back seamlessly to 4-wall BathroomRoomBuilder)
    this._loadShowroomEnvironment();

    // Use WebXR-compatible animation loop
    this.renderer.setAnimationLoop(() => this._renderFrame());
  }

  async _loadHdrEnvironments(pmremGenerator) {
    try {
      const [studioTex, warmTex] = await Promise.all([
        this.assetLoaders.loadHDR('/textures/studio_small_09_1k.hdr').catch(() => null),
        this.assetLoaders.loadHDR('/textures/warm_studio_1k.hdr').catch(() => null),
      ]);
      if (this.isDisposed) return;
      this.hdrMaps.studio = studioTex ? pmremGenerator.fromEquirectangular(studioTex).texture : null;
      this.hdrMaps.warm = warmTex ? pmremGenerator.fromEquirectangular(warmTex).texture : null;
      this.showroomLighting.setHdrMaps(this.hdrMaps);
    } finally {
      pmremGenerator.dispose();
    }
  }

  async _loadShowroomEnvironment() {
    const exists = await this.assetLoaders.assetExists(SHOWROOM_GLB_URL);
    if (!exists || this.isDisposed) return;

    try {
      const gltf = await this.assetLoaders.loadGLTF(SHOWROOM_GLB_URL);
      if (this.isDisposed) return;

      this.showroomRoot = gltf.scene;
      this.showroomRoot.name = 'Showroom_Bathroom_Modern';

      let hasRugInShowroom = false;
      const glbLights = [];
      this.showroomRoot.traverse((child) => {
        if (child.isLight) {
          glbLights.push(child);
          return;
        }
        if (!child.isMesh) return;

        const nameLower = (child.name || '').toLowerCase();
        const isGlass = nameLower.includes('glass') || nameLower.includes('window') || nameLower.includes('shower_panel');
        const isRugOrTextile = nameLower.includes('rug') || nameLower.includes('towel') || nameLower.includes('mat') || nameLower.includes('linen');
        const isCeramic = nameLower.includes('ceramic') || nameLower.includes('porcelain') || nameLower.includes('planter') || nameLower.includes('tile');

        if (nameLower.includes('rug') || nameLower.includes('mat')) {
          hasRugInShowroom = true;
        }

        child.castShadow = !isGlass;
        child.receiveShadow = true;

        if (child.material) {
          if (isGlass) {
            child.castShadow = false;
            child.material.envMapIntensity = 1.25;
            if (!child.material.transparent) {
              child.material.transparent = true;
              child.material.opacity = 0.28;
            }
          } else if (isRugOrTextile) {
            child.material = upgradeToPhysicalMaterial(child.material, {
              roughness: Math.max(child.material.roughness ?? 0.9, 0.85),
              sheen: 0.85,
              sheenRoughness: 0.7,
              sheenColor: new THREE.Color('#f4efe6'),
            });
          } else if (isCeramic) {
            child.material = upgradeToPhysicalMaterial(child.material, {
              clearcoat: 0.42,
              clearcoatRoughness: 0.18,
              envMapIntensity: 1.05,
            });
          } else {
            child.material.envMapIntensity = 1.0;
          }
        }
      });

      // Align window bounce RectAreaLight with GLB Anchor_Window_Portal if present
      const windowAnchor = this.showroomRoot.getObjectByName('Anchor_Window_Portal');
      if (windowAnchor && this.showroomLighting?.windowBounceLight) {
        const wp = new THREE.Vector3();
        windowAnchor.getWorldPosition(wp);
        this.showroomLighting.windowBounceLight.position.copy(wp);
        this.showroomLighting.windowBounceLight.lookAt(0, 0.85, 0.05);
      }

      this.webXR.setFloorBounds({
        minX: -2.35,
        maxX: 2.35,
        minZ: 0.62,
        maxZ: 3.72,
        exclusions: [
          { minX: 1.48, maxX: 2.6, minZ: -0.25, maxZ: 1.26 },
          { minX: 1.98, maxX: 2.6, minZ: 1.72, maxZ: 2.38 },
          { minX: -2.48, maxX: -1.25, minZ: 3.65, maxZ: 4.36 },
        ],
      });

      this.scene.add(this.showroomRoot);
      this.roomBuilder.setShowroomLoaded(true, { hasRugInShowroom });
      this.showroomLighting.setShowroomLights(glbLights);
      this.showroomLighting.refreshAOTransparency();
    } catch (err) {
      console.warn('Showroom GLB failed to load, using 4-wall architectural fallback:', err);
    }
  }

  _bindEvents() {
    this._onResize = () => {
      if (!this.container || this.isDisposed) return;
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      if (w === 0 || h === 0) return;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.showroomLighting.setSize(w, h);
    };

    this.resizeObserver = new ResizeObserver(this._onResize);
    this.resizeObserver.observe(this.container);

    const dom = this.renderer.domElement;

    this._onPointerDown = (e) => {
      this.lastInteractionTime = performance.now();
      this.controls.autoRotate = false;
      this.pointerDownPos.set(e.clientX, e.clientY);
      this.cameraTween = null;
    };

    this._onPointerMove = (e) => {
      this.lastInteractionTime = performance.now();
      if (!this.modelRoot) return;
      const hit = this._raycastDrawer(e);
      dom.style.cursor = hit ? 'pointer' : 'grab';
    };

    this._onPointerUp = (e) => {
      this.lastInteractionTime = performance.now();
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      if (Math.hypot(dx, dy) > 5) return;

      const hit = this._raycastDrawer(e);
      if (hit) {
        this.toggleDrawer(hit);
      }
    };

    this._onWheel = () => {
      this.lastInteractionTime = performance.now();
      this.controls.autoRotate = false;
    };

    dom.addEventListener('pointerdown', this._onPointerDown);
    dom.addEventListener('pointermove', this._onPointerMove);
    dom.addEventListener('pointerup', this._onPointerUp);
    dom.addEventListener('wheel', this._onWheel, { passive: true });
  }

  _raycastDrawer(event) {
    if (!this.drawerHitMap || this.drawerHitMap.size === 0) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);

    const targets = Array.from(this.drawerHitMap.keys());
    if (targets.length === 0) return null;

    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length === 0) return null;

    return this.drawerHitMap.get(hits[0].object);
  }

  _applyLoadedVanity(gltf, url, { initialConfig = null, isInitialLoad = false } = {}) {
    if (this.modelRoot) {
      this.scene.remove(this.modelRoot);
      if (this.mixer) this.mixer.stopAllAction();
      this.actions = {};
    }

    this.modelRoot = gltf.scene;
    this.currentModelFile = url;

    // Shared dedicated countertop PhysicalMaterial with clearcoat sheen
    const countertopMat = new THREE.MeshPhysicalMaterial({
      color: '#f4f3ef',
      roughness: 0.18,
      metalness: 0.0,
      clearcoat: 0.55,
      clearcoatRoughness: 0.14,
      ior: 1.54,
      envMapIntensity: 0.95,
    });
    this.materials.countertop = countertopMat;

    this.materials.cabinet = null;
    this.materials.legs = null;
    this.materials.hardware = null;
    this.materials.sink = null;
    this.materialSlots = {
      cabinet: [],
      legs: [],
      hardware: [],
      sink: [],
    };

    const upgradedBySrc = new Map();
    const registerSlotMaterial = (slot, srcMat, overrides) => {
      let upgraded = upgradedBySrc.get(srcMat);
      if (!upgraded) {
        upgraded = upgradeToPhysicalMaterial(srcMat, overrides);
        upgradedBySrc.set(srcMat, upgraded);
      }
      if (!this.materialSlots[slot].includes(upgraded)) {
        this.materialSlots[slot].push(upgraded);
      }
      if (!this.materials[slot]) {
        this.materials[slot] = upgraded;
      }
      return upgraded;
    };

    this.modelRoot.traverse((child) => {
      if (!child.isMesh) return;
      child.castShadow = true;
      child.receiveShadow = true;

      if (child.name === 'Stone_Top' || child.name === 'Backsplash') {
        child.material = countertopMat;
      } else if (child.material) {
        const matName = child.material.name;
        if (matName === 'MAT_Evergreen_Fog') {
          child.material = registerSlotMaterial('cabinet', child.material, {
            clearcoat: 0.28,
            clearcoatRoughness: 0.28,
            envMapIntensity: 1.05,
          });
        } else if (matName === 'MAT_Solid_Wood_Legs') {
          child.material = registerSlotMaterial('legs', child.material, {
            clearcoat: 0.16,
            clearcoatRoughness: 0.36,
            envMapIntensity: 1.0,
          });
        } else if (matName === 'MAT_Antique_Brass') {
          child.material = registerSlotMaterial('hardware', child.material, {
            clearcoat: 0.15,
            clearcoatRoughness: 0.2,
            envMapIntensity: 1.15,
          });
        } else if (matName === 'MAT_Engineered_Stone_White') {
          child.material = registerSlotMaterial('sink', child.material, {
            clearcoat: 0.78,
            clearcoatRoughness: 0.1,
            ior: 1.52,
            envMapIntensity: 1.1,
          });
        } else {
          child.material.envMapIntensity = 1.0;
        }
      }
    });

    this.scene.add(this.modelRoot);

    // Locate functional nodes
    this.dL1Node = this.modelRoot.getObjectByName('Drawer_L1_Root');
    this.dL2Node = this.modelRoot.getObjectByName('Drawer_L2_Root');
    this.dR1Node = this.modelRoot.getObjectByName('Drawer_R1_Root');
    this.dR2Node = this.modelRoot.getObjectByName('Drawer_R2_Root');
    this.d1Node = this.modelRoot.getObjectByName('Drawer_01_Root') || this.dL1Node;
    this.d2Node = this.modelRoot.getObjectByName('Drawer_02_Root') || this.dL2Node;
    this.backsplashMesh = this.modelRoot.getObjectByName('Backsplash');
    this.tray1Node = this.modelRoot.getObjectByName('Accessory_Tray_01');
    this.tray2Node = this.modelRoot.getObjectByName('Accessory_Tray_02');

    this.drawerHitMap.clear();
    const registerHits = (node, id) => {
      if (!node) return;
      node.traverse((obj) => {
        if (obj.isMesh) this.drawerHitMap.set(obj, id);
      });
    };

    if (this.dL1Node && this.dR1Node) {
      registerHits(this.dL1Node, 'L1');
      registerHits(this.dL2Node, 'L2');
      registerHits(this.dR1Node, 'R1');
      registerHits(this.dR2Node, 'R2');
    } else {
      registerHits(this.d1Node, 'd1');
      registerHits(this.d2Node, 'd2');
    }

    this._setupAnimationMixer(gltf);
    this.resetDrawers();
    this.showroomLighting.refreshAOTransparency();

    if (initialConfig) {
      this.applyConfig(initialConfig);
    }

    if (isInitialLoad && this.callbacks.onLoaded) {
      this.callbacks.onLoaded();
    }
  }

  loadModel(url, initialConfig) {
    this._loadingUrl = url;
    this.assetLoaders
      .loadGLTF(url, {
        onProgress: (pct) => {
          if (this.callbacks.onProgress) {
            this.callbacks.onProgress(pct);
          }
        },
      })
      .then((gltf) => {
        this._loadingUrl = null;
        if (this.isDisposed) return;
        this._applyLoadedVanity(gltf, url, { initialConfig, isInitialLoad: true });
      })
      .catch((error) => {
        this._loadingUrl = null;
        console.warn(`Model not available yet: ${url}. Retaining active model.`, error);
        if (this.callbacks.onError) {
          this.callbacks.onError(error);
        }
      });
  }

  switchModel(url, config) {
    if (this._loadingUrl === url) return;
    this._loadingUrl = url;

    this.assetLoaders
      .loadGLTF(url)
      .then((gltf) => {
        this._loadingUrl = null;
        if (this.isDisposed) return;
        this._applyLoadedVanity(gltf, url, { initialConfig: config, isInitialLoad: false });
      })
      .catch((error) => {
        this._loadingUrl = null;
        console.warn(`Model file ${url} not found or failed to load. Retaining active model.`, error);
      });
  }

  applyConfig(config) {
    if (!config) return;

    const widthOpt = WIDTH_OPTIONS.find((w) => w.id === config.width) || WIDTH_OPTIONS[1];
    if (
      widthOpt.modelFile &&
      this.currentModelFile &&
      this.currentModelFile !== widthOpt.modelFile &&
      this._loadingUrl !== widthOpt.modelFile
    ) {
      this.switchModel(widthOpt.modelFile, config);
    }

    // Adaptive camera reframing when vanity size changes
    if (config.width && config.width !== this.activeWidthId) {
      this.activeWidthId = config.width;
      const widthDists = { '24': 0.94, '31': 1.0, '37': 1.05, '49': 1.15, '61': 1.26 };
      const factor = widthDists[config.width] || 1.0;
      const basePreset = CAMERA_PRESETS.threeQuarter;
      const baseOffset = basePreset.pos.clone().sub(basePreset.target);
      const targetPos = basePreset.target.clone().add(baseOffset.multiplyScalar(factor));
      this._setCameraTween(targetPos, basePreset.target, basePreset.fov || 36);
    }

    // 1. Cabinet & Wood Legs Finish (apply to all matching materials across body, drawers, false front, legs)
    const cabFinish = CABINET_FINISHES.find((f) => f.id === config.finish) || CABINET_FINISHES[0];
    this.materialSlots.cabinet.forEach((mat) => {
      mat.color.set(cabFinish.hex);
      mat.roughness = cabFinish.roughness;
      mat.needsUpdate = true;
    });
    this.materialSlots.legs.forEach((mat) => {
      mat.color.set(cabFinish.legHex || cabFinish.hex);
      mat.roughness = cabFinish.roughness + 0.04;
      mat.needsUpdate = true;
    });

    // 2. Hardware Finish (all drawer handles & false front pulls)
    const hwFinish = HARDWARE_FINISHES.find((h) => h.id === config.hardware) || HARDWARE_FINISHES[0];
    this.materialSlots.hardware.forEach((mat) => {
      mat.color.set(hwFinish.hex);
      mat.metalness = hwFinish.metalness;
      mat.roughness = hwFinish.roughness;
      mat.needsUpdate = true;
    });

    // 3. Countertop Finish & Backsplash Visibility
    const ctFinish = COUNTERTOP_FINISHES.find((c) => c.id === config.countertop) || COUNTERTOP_FINISHES[0];
    if (this.materials.countertop) {
      this.materials.countertop.map = getCountertopTexture(ctFinish.textureType);
      this.materials.countertop.color.set('#ffffff');
      this.materials.countertop.roughness = ctFinish.roughness;
      this.materials.countertop.needsUpdate = true;
    }
    if (this.backsplashMesh) {
      this.backsplashMesh.visible = config.backsplash === 'included';
    }

    // 4. Interior Accessory Trays Toggle
    const showTrays = Boolean(config.showTrays);
    if (this.tray1Node) this.tray1Node.visible = showTrays;
    if (this.tray2Node) this.tray2Node.visible = showTrays;

    // 5. Procedural Accessories (Faucet & Mirror)
    this.accessoryBuilder.update(config);

    // 6. Bathroom Room Staging
    this.roomBuilder.update(config, hwFinish);

    // 7. Showroom Lighting Preset & Mirror LED wash
    this.showroomLighting.updateMirrorLighting(config);
    if (config.lighting && config.lighting !== this._lastConfigLighting) {
      this._lastConfigLighting = config.lighting;
      this.showroomLighting.applyPreset(config.lighting);
    }

    // 8. 3D Dimension Lines
    this.dimensionOverlay.update(config);
  }

  /**
   * Switch architectural lighting between Day and Night modes.
   * @param {'day' | 'night'} mode
   * @returns {'day' | 'night'}
   */
  setDayNightMode(mode) {
    return this.showroomLighting.setLightingMode(mode);
  }

  /**
   * Check whether WebXR immersive-vr is supported in the current browser.
   * @returns {Promise<boolean>}
   */
  isVRSupported() {
    return this.webXR.isVRSupported();
  }

  /**
   * Enter immersive WebXR VR mode at 1:1 meter local-floor scale.
   * @returns {Promise<boolean>}
   */
  enterVR() {
    return this.webXR.enterVR();
  }

  /**
   * Exit active WebXR VR session.
   * @returns {Promise<void>}
   */
  exitVR() {
    return this.webXR.exitVR();
  }

  _setupAnimationMixer(gltf) {
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer.uncacheRoot(this.modelRoot);
    }
    this.actions = {};
    if (!gltf.animations || gltf.animations.length === 0) return;

    this.mixer = new THREE.AnimationMixer(this.modelRoot);
    gltf.animations.forEach((clip) => {
      const action = this.mixer.clipAction(clip);
      action.clampWhenFinished = true;
      action.loop = THREE.LoopOnce;
      this.actions[clip.name] = action;
    });

    this.mixer.addEventListener('finished', (e) => {
      const clipName = e.action.getClip().name;
      if (clipName.endsWith('_Close')) {
        e.action.stop();
        if (clipName === 'Drawer01_Close' && this.d1Node) this.d1Node.position.copy(D1_CLOSED_POS);
        if (clipName === 'Drawer02_Close' && this.d2Node) this.d2Node.position.copy(D2_CLOSED_POS);
        if (clipName === 'Drawer_L1_Close' && this.dL1Node) this.dL1Node.position.set(-381.0, 523.5, 238.075);
        if (clipName === 'Drawer_L2_Close' && this.dL2Node) this.dL2Node.position.set(-381.0, 265.0, 238.075);
        if (clipName === 'Drawer_R1_Close' && this.dR1Node) this.dR1Node.position.set(381.0, 523.5, 238.075);
        if (clipName === 'Drawer_R2_Close' && this.dR2Node) this.dR2Node.position.set(381.0, 265.0, 238.075);
      }
    });
  }

  playDrawerAction(name) {
    if (!this.actions || !this.actions[name]) return;
    const action = this.actions[name];
    const clip = action.getClip();
    const oppositeName = OPPOSITE_DRAWER_ACTIONS[name];

    let startTime = 0;
    if (oppositeName && this.actions[oppositeName]) {
      const oppAction = this.actions[oppositeName];
      if (oppAction.isRunning()) {
        const oppClip = oppAction.getClip();
        const progress = Math.min(Math.max(oppAction.time / oppClip.duration, 0), 1);
        startTime = (1 - progress) * clip.duration;
      }
      oppAction.stop();
    }

    action.reset();
    if (startTime > 0) {
      action.time = startTime;
    }
    action.setLoop(THREE.LoopOnce);
    action.clampWhenFinished = true;
    action.play();
    if (this.mixer) {
      this.mixer.update(0);
    }
    this._notifyDrawerState();
  }

  _setSingleDrawer(id, open) {
    const map = {
      d1: ['d1Open', 'Drawer01_Open', 'Drawer01_Close'],
      d2: ['d2Open', 'Drawer02_Open', 'Drawer02_Close'],
      L1: ['l1Open', 'Drawer_L1_Open', 'Drawer_L1_Close'],
      L2: ['l2Open', 'Drawer_L2_Open', 'Drawer_L2_Close'],
      R1: ['r1Open', 'Drawer_R1_Open', 'Drawer_R1_Close'],
      R2: ['r2Open', 'Drawer_R2_Open', 'Drawer_R2_Close'],
    };
    const entry = map[id];
    if (!entry) return;
    const [prop, openClip, closeClip] = entry;
    const nextState = typeof open === 'boolean' ? open : !this.drawerState[prop];
    if (this.drawerState[prop] === nextState && typeof open === 'boolean') return;
    this.drawerState[prop] = nextState;
    this.playDrawerAction(nextState ? openClip : closeClip);
  }

  /**
   * Explicitly open, close, or toggle drawer(s).
   * @param {'top' | 'bottom' | 'all' | 'd1' | 'd2' | 'L1' | 'L2' | 'R1' | 'R2' | 1 | 2} target
   * @param {boolean} [open] - If omitted, toggles target drawer(s)
   */
  setDrawerState(target = 'top', open) {
    const isDouble = Boolean(this.dL1Node && this.dR1Node);
    const norm = typeof target === 'number' ? String(target) : String(target || 'top').toLowerCase();

    if (norm === 'all') {
      if (isDouble) {
        ['L1', 'L2', 'R1', 'R2'].forEach((id) => this._setSingleDrawer(id, open));
      } else {
        ['d1', 'd2'].forEach((id) => this._setSingleDrawer(id, open));
      }
    } else if (norm === 'top' || norm === 'd1' || norm === 'drawer1' || norm === '1') {
      if (isDouble) {
        this._setSingleDrawer('L1', open);
        this._setSingleDrawer('R1', open);
      } else {
        this._setSingleDrawer('d1', open);
      }
    } else if (norm === 'bottom' || norm === 'd2' || norm === 'drawer2' || norm === '2') {
      if (isDouble) {
        this._setSingleDrawer('L2', open);
        this._setSingleDrawer('R2', open);
      } else {
        this._setSingleDrawer('d2', open);
      }
    } else if (norm === 'l1') {
      this._setSingleDrawer('L1', open);
    } else if (norm === 'l2') {
      this._setSingleDrawer('L2', open);
    } else if (norm === 'r1') {
      this._setSingleDrawer('R1', open);
    } else if (norm === 'r2') {
      this._setSingleDrawer('R2', open);
    }

    return { ...this.drawerState };
  }

  toggleDrawer(id) {
    return this.setDrawerState(id);
  }

  resetDrawers() {
    if (this.mixer) {
      this.mixer.stopAllAction();
    }
    if (this.actions) {
      Object.values(this.actions).forEach((a) => {
        a.stop();
        a.reset();
      });
    }

    if (this.d1Node) this.d1Node.position.copy(D1_CLOSED_POS);
    if (this.d2Node) this.d2Node.position.copy(D2_CLOSED_POS);
    if (this.dL1Node) this.dL1Node.position.set(-381.0, 523.5, 238.075);
    if (this.dL2Node) this.dL2Node.position.set(-381.0, 265.0, 238.075);
    if (this.dR1Node) this.dR1Node.position.set(381.0, 523.5, 238.075);
    if (this.dR2Node) this.dR2Node.position.set(381.0, 265.0, 238.075);

    this.drawerState = {
      d1Open: false,
      d2Open: false,
      l1Open: false,
      l2Open: false,
      r1Open: false,
      r2Open: false,
    };
    this._notifyDrawerState();
  }

  _notifyDrawerState() {
    if (this.callbacks.onDrawerStateChange) {
      this.callbacks.onDrawerStateChange({ ...this.drawerState });
    }
  }

  _clampCameraAndTarget() {
    clampCameraPoseToShowroom(this.camera.position, this.controls.target);
    this.camera.lookAt(this.controls.target);
  }

  _setCameraTween(targetPos, targetLook, targetFov = 36) {
    const pos = targetPos.clone();
    const look = targetLook.clone();
    look.clamp(TARGET_BOUNDS.min, TARGET_BOUNDS.max);
    const offset = pos.sub(look);
    const dist = offset.length();
    if (dist > 1e-5) {
      offset.setLength(THREE.MathUtils.clamp(dist, CAMERA_DISTANCE_MIN, CAMERA_DISTANCE_MAX));
    }
    pos.copy(look).add(offset);
    clampCameraPoseToShowroom(pos, look);
    this.cameraTween = {
      targetPos: pos,
      targetLook: look,
      targetFov,
    };
  }

  setCameraPreset(presetName) {
    const preset = CAMERA_PRESETS[presetName] || CAMERA_PRESETS.threeQuarter;
    this._setCameraTween(preset.pos, preset.target, preset.fov || 36);
  }

  zoom(factor) {
    const offset = this.camera.position.clone().sub(this.controls.target);
    const currentDist = offset.length();
    const nextDist = THREE.MathUtils.clamp(
      currentDist * factor,
      this.controls.minDistance,
      this.controls.maxDistance
    );
    offset.setLength(nextDist);
    this._setCameraTween(
      this.controls.target.clone().add(offset),
      this.controls.target,
      this.camera.fov
    );
  }

  captureSnapshot() {
    if (this.renderer.xr.isPresenting) {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.showroomLighting.render();
    }
    return this.renderer.domElement.toDataURL('image/png');
  }

  _renderFrame() {
    if (this.isDisposed) return;

    const delta = Math.min(this.clock.getDelta(), 0.1);
    if (this.mixer) {
      this.mixer.update(delta);
    }

    if (this.renderer.xr.isPresenting) {
      this.webXR.update(delta);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // Desktop idle turntable auto-rotation after 6.5s inactivity, oscillating within azimuth bounds
    const now = performance.now();
    if (now - this.lastInteractionTime > 6500 && !this.cameraTween) {
      const azimuth = this.controls.getAzimuthalAngle();
      const margin = 0.02;
      if (this._autoRotateDir > 0 && azimuth <= this.controls.minAzimuthAngle + margin) {
        this._autoRotateDir = -1;
      } else if (this._autoRotateDir < 0 && azimuth >= this.controls.maxAzimuthAngle - margin) {
        this._autoRotateDir = 1;
      }
      this.controls.autoRotate = true;
      this.controls.autoRotateSpeed = 0.55 * this._autoRotateDir;
    } else {
      this.controls.autoRotate = false;
    }

    if (this.cameraTween) {
      this.camera.position.lerp(this.cameraTween.targetPos, 0.08);
      this.controls.target.lerp(this.cameraTween.targetLook, 0.08);
      const targetFov = this.cameraTween.targetFov ?? 36;
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 0.08);
        this.camera.updateProjectionMatrix();
      }
      if (
        this.camera.position.distanceTo(this.cameraTween.targetPos) < 0.003 &&
        this.controls.target.distanceTo(this.cameraTween.targetLook) < 0.003 &&
        Math.abs(this.camera.fov - targetFov) < 0.1
      ) {
        this.camera.fov = targetFov;
        this.camera.updateProjectionMatrix();
        this.cameraTween = null;
      }
    }

    this.controls.update();
    this._clampCameraAndTarget();
    this.showroomLighting.render();
  }

  dispose() {
    this.isDisposed = true;
    this.renderer.setAnimationLoop(null);
    this.resizeObserver?.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this._onPointerDown);
    dom.removeEventListener('pointermove', this._onPointerMove);
    dom.removeEventListener('pointerup', this._onPointerUp);
    dom.removeEventListener('wheel', this._onWheel);
    this.webXR?.dispose();
    this.showroomLighting?.dispose();
    this.controls.dispose();
    this.defaultEnv?.dispose();
    if (this.hdrMaps) {
      this.hdrMaps.studio?.dispose();
      this.hdrMaps.warm?.dispose();
    }
    this.renderer.dispose();
    if (dom.parentNode) {
      dom.parentNode.removeChild(dom);
    }
  }
}
