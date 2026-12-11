import * as THREE from 'three';
import { XRControllerModelFactory } from 'three/examples/jsm/webxr/XRControllerModelFactory.js';

const DEFAULT_FLOOR_BOUNDS = {
  minX: -2.35,
  maxX: 2.35,
  minZ: 0.62,
  maxZ: 3.72,
  exclusions: [
    { minX: 1.48, maxX: 2.6, minZ: -0.25, maxZ: 1.26 }, // Walk-in shower
    { minX: 1.98, maxX: 2.6, minZ: 1.72, maxZ: 2.38 },  // Planter
    { minX: -2.48, maxX: -1.25, minZ: 3.65, maxZ: 4.36 }, // Spa bench
  ],
};

const SNAP_ANGLE_RAD = THREE.MathUtils.degToRad(30); // 30-degree snap turning
const TELEPORT_SPEED = 5.6;
const TELEPORT_GRAVITY = -9.8;
const ARC_SEGMENTS = 28;

/**
 * Manages WebXR VR sessions (1:1 meter local-floor scale), camera rig,
 * XRControllerModelFactory hand meshes, parabolic floor teleportation,
 * 30-deg thumbstick snap turning, and trigger raycasting onto vanity drawers.
 */
export class WebXRController {
  constructor(scene, camera, renderer, options = {}) {
    this.scene = scene;
    this.camera = camera;
    this.renderer = renderer;
    this.controls = options.controls || null;
    this.onSessionChange = options.onSessionChange || null;
    this.onToggleDrawer = options.onToggleDrawer || null;
    this.getDrawerHitMap = options.getDrawerHitMap || (() => null);

    this.floorBounds = { ...DEFAULT_FLOOR_BOUNDS, ...(options.floorBounds || {}) };
    this.activeSession = null;
    this._savedDesktopPose = null;
    this._snapReady = [true, true];
    this._teleportAimController = null;
    this._teleportTarget = new THREE.Vector3();
    this._teleportValid = false;

    // Configure Three.js WebXR
    this.renderer.xr.enabled = true;
    this.renderer.xr.setReferenceSpaceType('local-floor');

    // 1:1 meter scale camera rig wrapping the PerspectiveCamera
    this.cameraRig = new THREE.Group();
    this.cameraRig.name = 'XR_Camera_Rig';
    this.scene.add(this.cameraRig);
    this.cameraRig.add(this.camera);

    this.raycaster = new THREE.Raycaster();
    this._tempMatrix = new THREE.Matrix4();
    this._rayOrigin = new THREE.Vector3();
    this._rayDir = new THREE.Vector3();

    this._setupControllers();
    this._setupTeleportVisuals();
    this._bindXREvents();
  }

  _setupControllers() {
    const controllerModelFactory = new XRControllerModelFactory();
    this.controllers = [];
    this.controllerGrips = [];
    this.pointerLines = [];

    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -3.5),
    ]);

    for (let i = 0; i < 2; i++) {
      const controller = this.renderer.xr.getController(i);
      controller.userData.index = i;

      const lineMat = new THREE.LineBasicMaterial({
        color: '#b8e0d2',
        transparent: true,
        opacity: 0.75,
      });
      const pointerLine = new THREE.Line(lineGeo.clone(), lineMat);
      pointerLine.name = `XR_Pointer_${i}`;
      pointerLine.scale.z = 1;
      pointerLine.visible = false;
      controller.add(pointerLine);

      controller.addEventListener('connected', () => {
        pointerLine.visible = true;
      });
      controller.addEventListener('disconnected', () => {
        pointerLine.visible = false;
        if (this._teleportAimController === controller) {
          this._teleportAimController = null;
          this._hideTeleportVisuals();
        }
      });

      controller.addEventListener('selectstart', () => this._onSelectStart(controller));
      controller.addEventListener('selectend', () => this._onSelectEnd(controller));
      controller.addEventListener('squeezestart', () => this._onSqueezeStart(controller));
      controller.addEventListener('squeezeend', () => this._onSqueezeEnd(controller));

      this.cameraRig.add(controller);
      this.controllers.push(controller);
      this.pointerLines.push(pointerLine);

      const grip = this.renderer.xr.getControllerGrip(i);
      grip.add(controllerModelFactory.createControllerModel(grip));
      this.cameraRig.add(grip);
      this.controllerGrips.push(grip);
    }
  }

  _setupTeleportVisuals() {
    // Parabolic teleport arc
    const positions = new Float32Array((ARC_SEGMENTS + 1) * 3);
    const arcGeo = new THREE.BufferGeometry();
    arcGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const arcMat = new THREE.LineBasicMaterial({
      color: '#5ad2a8',
      transparent: true,
      opacity: 0.9,
    });
    this.teleportArc = new THREE.Line(arcGeo, arcMat);
    this.teleportArc.frustumCulled = false;
    this.teleportArc.visible = false;
    this.scene.add(this.teleportArc);

    // Floor teleport reticle
    this.teleportReticle = new THREE.Group();
    this.teleportReticle.name = 'XR_Teleport_Reticle';
    this.teleportReticle.visible = false;

    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.16, 0.21, 32),
      new THREE.MeshBasicMaterial({
        color: '#5ad2a8',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      })
    );
    outerRing.rotation.x = -Math.PI / 2;

    const innerDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.08, 24),
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
      })
    );
    innerDisc.rotation.x = -Math.PI / 2;
    innerDisc.position.y = 0.001;

    this.teleportReticle.add(outerRing, innerDisc);
    this.scene.add(this.teleportReticle);
  }

  _bindXREvents() {
    this._onSessionStart = () => {
      // Save desktop OrbitControls view so exiting VR restores it cleanly
      this._savedDesktopPose = {
        camPos: this.camera.position.clone(),
        camQuat: this.camera.quaternion.clone(),
        target: this.controls ? this.controls.target.clone() : new THREE.Vector3(0, 0.86, 0),
      };

      if (this.controls) {
        this.controls.enabled = false;
      }

      // Position user 1.55m in front of the vanity in 1:1 local-floor scale
      this.cameraRig.position.set(0, 0, 1.55);
      this.cameraRig.rotation.set(0, 0, 0);
      this.camera.position.set(0, 0, 0);
      this.camera.rotation.set(0, 0, 0);

      this.onSessionChange?.(true);
    };

    this._onSessionEnd = () => {
      this.activeSession = null;
      this._teleportAimController = null;
      this._hideTeleportVisuals();

      // Restore desktop rig & OrbitControls
      this.cameraRig.position.set(0, 0, 0);
      this.cameraRig.rotation.set(0, 0, 0);

      if (this._savedDesktopPose) {
        this.camera.position.copy(this._savedDesktopPose.camPos);
        this.camera.quaternion.copy(this._savedDesktopPose.camQuat);
        if (this.controls) {
          this.controls.target.copy(this._savedDesktopPose.target);
        }
      }

      if (this.controls) {
        this.controls.enabled = true;
        this.controls.update();
      }

      this.onSessionChange?.(false);
    };

    this.renderer.xr.addEventListener('sessionstart', this._onSessionStart);
    this.renderer.xr.addEventListener('sessionend', this._onSessionEnd);
  }

  setFloorBounds(bounds) {
    if (!bounds) return;
    this.floorBounds = {
      ...this.floorBounds,
      ...bounds,
    };
  }

  /**
   * Check whether WebXR immersive-vr is supported in the current browser.
   * @returns {Promise<boolean>}
   */
  async isVRSupported() {
    if (typeof navigator === 'undefined' || !navigator.xr) {
      return false;
    }
    try {
      return await navigator.xr.isSessionSupported('immersive-vr');
    } catch {
      return false;
    }
  }

  /**
   * Enter an immersive WebXR VR session at 1:1 meter local-floor scale.
   * @returns {Promise<boolean>}
   */
  async enterVR() {
    if (this.renderer.xr.isPresenting) return true;
    const supported = await this.isVRSupported();
    if (!supported) {
      throw new Error('WebXR immersive-vr is not supported in this browser or device.');
    }

    const session = await navigator.xr.requestSession('immersive-vr', {
      optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
    });
    this.activeSession = session;
    await this.renderer.xr.setSession(session);
    return true;
  }

  /**
   * Exit the active WebXR VR session if presenting.
   * @returns {Promise<void>}
   */
  async exitVR() {
    const session = this.renderer.xr.getSession?.() || this.activeSession;
    if (session) {
      await session.end();
    }
  }

  _raycastDrawerFromController(controller) {
    const drawerHitMap = this.getDrawerHitMap?.();
    if (!drawerHitMap || drawerHitMap.size === 0) return null;

    this._tempMatrix.identity().extractRotation(controller.matrixWorld);
    this._rayOrigin.setFromMatrixPosition(controller.matrixWorld);
    this._rayDir.set(0, 0, -1).applyMatrix4(this._tempMatrix).normalize();

    this.raycaster.set(this._rayOrigin, this._rayDir);
    const targets = Array.from(drawerHitMap.keys());
    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length === 0) return null;

    return {
      drawerId: drawerHitMap.get(hits[0].object),
      distance: hits[0].distance,
      point: hits[0].point,
    };
  }

  _onSelectStart(controller) {
    // 1. Trigger prioritizes vanity drawer interaction
    const hit = this._raycastDrawerFromController(controller);
    if (hit && hit.drawerId) {
      this.onToggleDrawer?.(hit.drawerId);
      return;
    }
    // 2. Otherwise begin parabolic floor teleport aim
    this._teleportAimController = controller;
  }

  _onSelectEnd(controller) {
    if (this._teleportAimController === controller) {
      this._commitTeleport();
      this._teleportAimController = null;
      this._hideTeleportVisuals();
    }
  }

  _onSqueezeStart(controller) {
    this._teleportAimController = controller;
  }

  _onSqueezeEnd(controller) {
    if (this._teleportAimController === controller) {
      this._commitTeleport();
      this._teleportAimController = null;
      this._hideTeleportVisuals();
    }
  }

  _hideTeleportVisuals() {
    this.teleportArc.visible = false;
    this.teleportReticle.visible = false;
    this._teleportValid = false;
  }

  _isWalkableFloorPoint(x, z) {
    const { minX, maxX, minZ, maxZ, exclusions = [] } = this.floorBounds;
    if (x < minX || x > maxX || z < minZ || z > maxZ) return false;
    // Keep user out of the vanity cabinet footprint
    if (Math.abs(x) < 0.85 && z < 0.36) return false;
    for (const box of exclusions) {
      if (x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ) {
        return false;
      }
    }
    return true;
  }

  _updateTeleportArc(controller) {
    controller.getWorldPosition(this._rayOrigin);
    this._tempMatrix.identity().extractRotation(controller.matrixWorld);
    this._rayDir.set(0, 0, -1).applyMatrix4(this._tempMatrix).normalize();

    const v0 = this._rayDir.clone().multiplyScalar(TELEPORT_SPEED);
    const posAttr = this.teleportArc.geometry.attributes.position;

    let hitFloor = false;
    const hitPos = new THREE.Vector3();
    const prev = this._rayOrigin.clone();
    const curr = new THREE.Vector3();

    const maxTime = 1.4;
    const dtStep = maxTime / ARC_SEGMENTS;

    for (let i = 0; i <= ARC_SEGMENTS; i++) {
      const t = i * dtStep;
      curr.set(
        this._rayOrigin.x + v0.x * t,
        this._rayOrigin.y + v0.y * t + 0.5 * TELEPORT_GRAVITY * t * t,
        this._rayOrigin.z + v0.z * t
      );

      if (!hitFloor && i > 0 && curr.y <= 0 && prev.y > 0) {
        const frac = prev.y / (prev.y - curr.y);
        hitPos.lerpVectors(prev, curr, frac);
        hitPos.y = 0;
        hitFloor = true;
      }

      if (hitFloor) {
        posAttr.setXYZ(i, hitPos.x, hitPos.y + 0.01, hitPos.z);
      } else {
        posAttr.setXYZ(i, curr.x, curr.y, curr.z);
      }
      prev.copy(curr);
    }

    posAttr.needsUpdate = true;
    this.teleportArc.visible = true;

    const valid = hitFloor && this._isWalkableFloorPoint(hitPos.x, hitPos.z);
    this._teleportValid = valid;
    if (valid) {
      this._teleportTarget.copy(hitPos);
      this.teleportReticle.position.set(hitPos.x, 0.005, hitPos.z);
      this.teleportReticle.visible = true;
      this.teleportArc.material.color.set('#5ad2a8');
    } else {
      this.teleportReticle.visible = false;
      this.teleportArc.material.color.set('#e56b6f');
    }
  }

  _commitTeleport() {
    if (!this._teleportValid) return;

    // Offset rig so the user's HMD XZ lands directly on the teleport reticle
    const xrCam = this.renderer.xr.getCamera();
    const headWorld = new THREE.Vector3();
    xrCam.getWorldPosition(headWorld);

    const dx = this._teleportTarget.x - headWorld.x;
    const dz = this._teleportTarget.z - headWorld.z;

    this.cameraRig.position.x = THREE.MathUtils.clamp(
      this.cameraRig.position.x + dx,
      this.floorBounds.minX,
      this.floorBounds.maxX
    );
    this.cameraRig.position.z = THREE.MathUtils.clamp(
      this.cameraRig.position.z + dz,
      this.floorBounds.minZ,
      this.floorBounds.maxZ
    );
  }

  _updateSnapTurn() {
    const session = this.renderer.xr.getSession?.();
    if (!session || !session.inputSources) return;

    let idx = 0;
    for (const source of session.inputSources) {
      const gp = source.gamepad;
      if (!gp || !gp.axes || gp.axes.length === 0) {
        idx++;
        continue;
      }

      // Standard xr-standard mapping uses axes[2] for thumbstick X, fallback axes[0]
      const axisX = gp.axes.length >= 3 ? gp.axes[2] : gp.axes[0];
      const slot = idx % 2;

      if (Math.abs(axisX) < 0.25) {
        this._snapReady[slot] = true;
      } else if (this._snapReady[slot] && Math.abs(axisX) > 0.65) {
        this._snapReady[slot] = false;
        const dir = axisX > 0 ? -1 : 1; // Push right -> turn right (-Y)
        this._snapRotateRig(dir * SNAP_ANGLE_RAD);
      }
      idx++;
    }
  }

  _snapRotateRig(angleRad) {
    const xrCam = this.renderer.xr.getCamera();
    const headBefore = new THREE.Vector3();
    xrCam.getWorldPosition(headBefore);

    this.cameraRig.rotateY(angleRad);
    this.cameraRig.updateMatrixWorld(true);

    const headAfter = new THREE.Vector3();
    xrCam.getWorldPosition(headAfter);

    // Keep user's feet planted on the same world spot during snap turn
    this.cameraRig.position.x += headBefore.x - headAfter.x;
    this.cameraRig.position.z += headBefore.z - headAfter.z;
  }

  _updatePointerHover() {
    this.controllers.forEach((controller, idx) => {
      const line = this.pointerLines[idx];
      if (!line || !line.visible) return;
      const hit = this._raycastDrawerFromController(controller);
      if (hit) {
        line.material.color.set('#f5c97b');
        line.scale.z = Math.max(0.08, hit.distance / 3.5);
      } else {
        line.material.color.set('#b8e0d2');
        line.scale.z = 1;
      }
    });
  }

  update() {
    if (!this.renderer.xr.isPresenting) return;

    this._updateSnapTurn();
    this._updatePointerHover();

    if (this._teleportAimController) {
      this._updateTeleportArc(this._teleportAimController);
    }
  }

  dispose() {
    this.renderer.xr.removeEventListener('sessionstart', this._onSessionStart);
    this.renderer.xr.removeEventListener('sessionend', this._onSessionEnd);
    this._hideTeleportVisuals();
    this.scene.remove(this.teleportArc);
    this.scene.remove(this.teleportReticle);
    this.teleportArc?.geometry?.dispose();
    this.teleportArc?.material?.dispose();
    this.pointerLines.forEach((line) => {
      line.geometry?.dispose();
      line.material?.dispose();
    });
  }
}
