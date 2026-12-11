import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { N8AOPass } from 'n8ao';

let rectAreaInitialized = false;

/**
 * Architectural lighting & post-processing pipeline for the Everdale showroom.
 * Supports Day / Night modes, existing studio/bath presets, RectAreaLight window
 * bounce & mirror LED panels, and N8AOPass contact shadows in EffectComposer.
 */
export class ShowroomLighting {
  constructor(scene, camera, renderer, options = {}) {
    this.scene = scene;
    this.camera = camera;
    this.renderer = renderer;
    this.roomBuilder = options.roomBuilder || null;

    if (!rectAreaInitialized) {
      RectAreaLightUniformsLib.init();
      rectAreaInitialized = true;
    }

    this.hdrMaps = { studio: null, warm: null };
    this.currentPreset = 'warm-bath';
    this.currentMode = 'day';
    this._lastMirrorType = 'rectangle';
    this._lastWidthId = '31';

    this.group = new THREE.Group();
    this.group.name = 'Showroom_Lighting_Rig';
    this.scene.add(this.group);

    this._setupLights();

    const width = options.width || 800;
    const height = options.height || 600;
    this._setupComposer(width, height);
    this.applyPreset('warm-bath');
  }

  _setupLights() {
    this.hemiLight = new THREE.HemisphereLight('#fff8ec', '#cfc4b4', 0.72);
    this.hemiLight.position.set(0, 3.2, 0);
    this.group.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#fff5ea', 2.25);
    this.keyLight.position.set(2.2, 3.4, 2.5);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.bias = -0.00025;
    this.keyLight.shadow.normalBias = 0.018;
    this.keyLight.shadow.radius = 2.5;
    this.keyLight.shadow.camera.near = 0.4;
    this.keyLight.shadow.camera.far = 10.0;
    this.keyLight.shadow.camera.left = -2.6;
    this.keyLight.shadow.camera.right = 2.6;
    this.keyLight.shadow.camera.top = 2.8;
    this.keyLight.shadow.camera.bottom = -0.8;
    this.group.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight('#eddcc8', 0.7);
    this.fillLight.position.set(-2.5, 2.2, 1.6);
    this.group.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight('#ffffff', 0.55);
    this.rimLight.position.set(0.2, 2.9, -0.6);
    this.group.add(this.rimLight);

    // Architectural window bounce RectAreaLight (left showroom side wall looking in)
    this.windowBounceLight = new THREE.RectAreaLight('#e9f3ff', 2.4, 2.1, 2.3);
    this.windowBounceLight.position.set(-2.35, 1.55, 0.75);
    this.windowBounceLight.lookAt(0, 0.85, 0.05);
    this.group.add(this.windowBounceLight);

    // Mirror LED backlight / soft wash RectAreaLight
    this.mirrorLedLight = new THREE.RectAreaLight('#ffe7c4', 1.1, 0.65, 0.82);
    this.mirrorLedLight.position.set(0, 1.49, -0.19);
    this.mirrorLedLight.lookAt(0, 1.15, 0.8);
    this.group.add(this.mirrorLedLight);

    // Subtle recessed ceiling wash RectAreaLight above vanity zone
    this.ceilingWashLight = new THREE.RectAreaLight('#fff7eb', 1.1, 1.9, 1.1);
    this.ceilingWashLight.position.set(0, 2.85, 0.45);
    this.ceilingWashLight.lookAt(0, 0.85, 0.05);
    this.group.add(this.ceilingWashLight);
  }

  _setupComposer(width, height) {
    this.composer = new EffectComposer(this.renderer);

    // N8AOPass replaces RenderPass and produces deep crevice/contact AO in 1m scale
    this.n8aoPass = new N8AOPass(this.scene, this.camera, width, height);
    this.n8aoPass.configuration.aoRadius = 0.38;
    this.n8aoPass.configuration.distanceFalloff = 0.75;
    this.n8aoPass.configuration.intensity = 2.3;
    this.n8aoPass.configuration.aoSamples = 16;
    this.n8aoPass.configuration.denoiseSamples = 8;
    this.n8aoPass.configuration.denoiseRadius = 10;
    this.n8aoPass.configuration.gammaCorrection = false; // Handled by OutputPass
    this.n8aoPass.configuration.transparencyAware = true;
    this.composer.addPass(this.n8aoPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.26,
      0.42,
      0.86
    );
    this.composer.addPass(this.bloomPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);
  }

  setRoomBuilder(roomBuilder) {
    this.roomBuilder = roomBuilder;
  }

  setHdrMaps(hdrMaps) {
    this.hdrMaps = hdrMaps || { studio: null, warm: null };
    this._applyEnvironmentForPreset(this.currentPreset);
  }

  _applyEnvironmentForPreset(preset) {
    if (preset === 'studio' || preset === 'daylight' || preset === 'day') {
      if (this.hdrMaps?.studio) {
        this.scene.environment = this.hdrMaps.studio;
      }
    } else if (this.hdrMaps?.warm) {
      this.scene.environment = this.hdrMaps.warm;
    }
  }

  /**
   * Toggle between architectural Day and Night lighting modes.
   * @param {'day' | 'night'} mode
   */
  setLightingMode(mode) {
    const normalized = mode === 'night' ? 'night' : 'day';
    this.currentMode = normalized;
    if (normalized === 'night') {
      this.applyPreset('evening');
    } else {
      this.applyPreset('daylight');
    }
    return this.currentMode;
  }

  getLightingMode() {
    return this.currentMode;
  }

  /**
   * Apply a named showroom lighting preset ('studio' | 'daylight' | 'evening' | 'warm-bath' | 'day' | 'night').
   */
  applyPreset(preset) {
    if (!preset) preset = 'warm-bath';
    if (preset === 'day') preset = 'daylight';
    if (preset === 'night') preset = 'evening';

    this.currentPreset = preset;
    this.currentMode = preset === 'evening' ? 'night' : 'day';

    if (preset === 'studio') {
      this.scene.background?.set?.('#d8dce0');
      this.hemiLight.color.set('#f5f8fa');
      this.hemiLight.groundColor.set('#b4b8bd');
      this.hemiLight.intensity = 0.65;
      this.keyLight.color.set('#ffffff');
      this.keyLight.intensity = 2.35;
      this.fillLight.color.set('#d8e6f4');
      this.fillLight.intensity = 0.72;
      this.rimLight.intensity = 0.5;
      this.windowBounceLight.color.set('#f0f6ff');
      this.windowBounceLight.intensity = 2.1;
      this.ceilingWashLight.color.set('#ffffff');
      this.ceilingWashLight.intensity = 1.25;
      this.renderer.toneMappingExposure = 1.06;
      this.n8aoPass.configuration.intensity = 2.2;
      this.n8aoPass.configuration.color.set('#0c1016');
      this.bloomPass.strength = 0.2;
      this.bloomPass.radius = 0.35;
      this.roomBuilder?.setSconceLightIntensity?.(0.35);
    } else if (preset === 'daylight') {
      this.scene.background?.set?.('#e9eff4');
      this.hemiLight.color.set('#eaf3fc');
      this.hemiLight.groundColor.set('#c9c3b8');
      this.hemiLight.intensity = 0.82;
      this.keyLight.color.set('#fffcf2');
      this.keyLight.intensity = 2.95;
      this.fillLight.color.set('#cfe4f8');
      this.fillLight.intensity = 0.62;
      this.rimLight.intensity = 0.6;
      this.windowBounceLight.color.set('#e4f1ff');
      this.windowBounceLight.intensity = 3.2;
      this.ceilingWashLight.color.set('#f7fbff');
      this.ceilingWashLight.intensity = 1.1;
      this.renderer.toneMappingExposure = 1.12;
      this.n8aoPass.configuration.intensity = 2.15;
      this.n8aoPass.configuration.color.set('#14171c');
      this.bloomPass.strength = 0.24;
      this.bloomPass.radius = 0.38;
      this.roomBuilder?.setSconceLightIntensity?.(0.28);
    } else if (preset === 'evening') {
      this.scene.background?.set?.('#171b22');
      this.hemiLight.color.set('#44536a');
      this.hemiLight.groundColor.set('#1c1814');
      this.hemiLight.intensity = 0.4;
      this.keyLight.color.set('#ffdbb0');
      this.keyLight.intensity = 1.35;
      this.fillLight.color.set('#364964');
      this.fillLight.intensity = 0.38;
      this.rimLight.intensity = 0.72;
      this.windowBounceLight.color.set('#31496e');
      this.windowBounceLight.intensity = 0.55;
      this.ceilingWashLight.color.set('#ffd9ac');
      this.ceilingWashLight.intensity = 1.45;
      this.renderer.toneMappingExposure = 1.18;
      this.n8aoPass.configuration.intensity = 2.65;
      this.n8aoPass.configuration.color.set('#050608');
      this.bloomPass.strength = 0.42;
      this.bloomPass.radius = 0.58;
      this.roomBuilder?.setSconceLightIntensity?.(1.75);
    } else {
      // 'warm-bath' default — 2700K architectural residential spa lighting
      this.scene.background?.set?.('#ece8e0');
      this.hemiLight.color.set('#fff8ec');
      this.hemiLight.groundColor.set('#cfc4b4');
      this.hemiLight.intensity = 0.72;
      this.keyLight.color.set('#fff3df');
      this.keyLight.intensity = 2.2;
      this.fillLight.color.set('#eddcc8');
      this.fillLight.intensity = 0.68;
      this.rimLight.intensity = 0.55;
      this.windowBounceLight.color.set('#f5efe4');
      this.windowBounceLight.intensity = 1.8;
      this.ceilingWashLight.color.set('#fff3de');
      this.ceilingWashLight.intensity = 1.2;
      this.renderer.toneMappingExposure = 1.09;
      this.n8aoPass.configuration.intensity = 2.35;
      this.n8aoPass.configuration.color.set('#14110e');
      this.bloomPass.strength = 0.28;
      this.bloomPass.radius = 0.44;
      this.roomBuilder?.setSconceLightIntensity?.(1.0);
    }

    this._applyEnvironmentForPreset(preset);
    this._syncMirrorLedIntensity();
  }

  /**
   * Adjust mirror LED RectAreaLight size and output to match selected mirror & width.
   */
  updateMirrorLighting(config = {}) {
    this._lastMirrorType = config.mirror || this._lastMirrorType;
    this._lastWidthId = config.width || this._lastWidthId;

    const isDouble = this._lastWidthId === '61';
    this.mirrorLedLight.width = isDouble ? 1.25 : 0.65;
    this._syncMirrorLedIntensity();
  }

  _syncMirrorLedIntensity() {
    if (!this.mirrorLedLight) return;
    if (this._lastMirrorType === 'none') {
      this.mirrorLedLight.intensity = 0;
      return;
    }
    const isLedBacklit = this._lastMirrorType === 'led-backlit';
    const isNight = this.currentMode === 'night';
    if (isLedBacklit) {
      this.mirrorLedLight.intensity = isNight ? 3.2 : 1.9;
      this.mirrorLedLight.color.set(isNight ? '#ffdfa8' : '#fff2dc');
    } else {
      this.mirrorLedLight.intensity = isNight ? 1.15 : 0.45;
      this.mirrorLedLight.color.set('#ffe9c8');
    }
  }

  refreshAOTransparency() {
    if (this.n8aoPass && typeof this.n8aoPass.detectTransparency === 'function') {
      this.n8aoPass.detectTransparency();
    }
  }

  setSize(width, height) {
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(width, height);
    }
  }

  render() {
    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  dispose() {
    this.composer?.dispose();
    if (this.group.parent) {
      this.group.parent.remove(this.group);
    }
  }
}
