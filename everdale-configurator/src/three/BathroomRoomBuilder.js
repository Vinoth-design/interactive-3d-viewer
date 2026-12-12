import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  getBathMatPBR,
  getBrushedMetalNormal,
  getFloorPBR,
  getTerryClothPBR,
  getWallPBR,
} from '../utils/proceduralTextures';

/**
 * Builds the architectural 4-wall bathroom showroom fallback (PBR floor, walls, baseboard,
 * ceiling with recessed downlights, left black-steel framed window + courtyard exterior,
 * and contact shadow) and loads real Poly Haven CC0 & Blender-modeled 3D styling props
 * (including wicker_basket_02_1k) positioned adaptively across 24"–61" and Roslin vanities.
 */
export class BathroomRoomBuilder {
  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'Bathroom_Room_Group';
    this.isDisposed = false;
    this.gltfLoader = new GLTFLoader();

    this.wallMat = new THREE.MeshPhysicalMaterial({
      color: '#ded9d0',
      roughness: 0.84,
      metalness: 0.0,
      clearcoat: 0.04,
      clearcoatRoughness: 0.6,
      envMapIntensity: 0.45,
    });

    this.sideWallMat = new THREE.MeshPhysicalMaterial({
      color: '#e5e1da',
      roughness: 0.86,
      metalness: 0.02,
    });

    this.floorMat = new THREE.MeshPhysicalMaterial({
      color: '#f4f2ee',
      roughness: 0.46,
      metalness: 0.02,
      clearcoat: 0.14,
      clearcoatRoughness: 0.35,
      envMapIntensity: 0.65,
    });

    this.sconceMetalMat = new THREE.MeshStandardMaterial({
      color: '#b08b4f',
      metalness: 0.88,
      roughness: 0.28,
      normalMap: getBrushedMetalNormal(),
      normalScale: new THREE.Vector2(0.35, 0.35),
      envMapIntensity: 1.15,
    });

    this.globeMat = new THREE.MeshPhysicalMaterial({
      color: '#fffbf4',
      emissive: '#ffe4b5',
      emissiveIntensity: 0.56,
      roughness: 0.22,
      transmission: 0.25,
      thickness: 0.02,
      ior: 1.48,
      clearcoat: 0.35,
      clearcoatRoughness: 0.15,
    });

    this.courtyardSkyMat = new THREE.MeshBasicMaterial({
      color: '#dce9f4',
    });

    // Shell group can be toggled off cleanly when Showroom_Bathroom_Modern.glb is loaded
    this.shellGroup = new THREE.Group();
    this.shellGroup.name = 'Fallback_Showroom_Shell';
    this.root.add(this.shellGroup);

    this.propsGroup = new THREE.Group();
    this.propsGroup.name = 'Bathroom_Styling_Props';

    this.sconcesGroup = new THREE.Group();
    this.sconcesGroup.name = 'Sconces_Group';
    this.propsGroup.add(this.sconcesGroup);

    this.soapGroup = new THREE.Group();
    this.soapGroup.name = 'Soap_Dispenser_Group';
    this.propsGroup.add(this.soapGroup);

    this.vaseGroup = new THREE.Group();
    this.vaseGroup.name = 'Plant_Vase_Group';
    this.propsGroup.add(this.vaseGroup);

    this.basketGroup = new THREE.Group();
    this.basketGroup.name = 'Stool_And_Basket_Group';
    this.propsGroup.add(this.basketGroup);

    // Dedicated Roslin Coastal-Modern Poly Haven Environment Staging
    this.roslinPropsGroup = new THREE.Group();
    this.roslinPropsGroup.name = 'Roslin_Coastal_Props';
    this.roslinPropsGroup.visible = false;

    this.roslinVaseGroup = new THREE.Group();
    this.roslinVaseGroup.name = 'Roslin_Counter_Vase_Group';
    this.roslinPropsGroup.add(this.roslinVaseGroup);

    this.roslinPlantGroup = new THREE.Group();
    this.roslinPlantGroup.name = 'Roslin_Floor_Plant_Group';
    this.roslinPropsGroup.add(this.roslinPlantGroup);

    this.roslinHamperGroup = new THREE.Group();
    this.roslinHamperGroup.name = 'Roslin_Wicker_Hamper_Group';
    this.roslinPropsGroup.add(this.roslinHamperGroup);

    this.roslinTowelGroup = new THREE.Group();
    this.roslinTowelGroup.name = 'Roslin_Towel_Ring_Group';
    this.roslinPropsGroup.add(this.roslinTowelGroup);

    this.roslinSconcesGroup = new THREE.Group();
    this.roslinSconcesGroup.name = 'Roslin_Modern_Sconces_Group';
    this.roslinPropsGroup.add(this.roslinSconcesGroup);

    this.bathMatGroup = new THREE.Group();
    this.bathMatGroup.name = 'Bath_Mat_Group';
    this.root.add(this.bathMatGroup);

    this.contactShadow = null;
    this.sconcePointLights = [];
    this._loadedProps = [];
    this.recessedTrimMats = [];
    this._showroomLoaded = false;
    this._hasRugInShowroom = false;

    this._lastWidth = null;
    this._lastMirror = null;
    this._lastProduct = null;

    this._buildRoomShell();
    this._loadPhotorealisticProps();
    this._loadRoslinPolyHavenProps();
    this.root.add(this.propsGroup);
    this.root.add(this.roslinPropsGroup);

    this.updateLayout('31', 'rectangle', 'everdale-vanity');
  }

  _buildRoomShell() {
    const roomW = 5.2;
    const roomD = 4.6;
    const roomH = 3.0;
    const backZ = -0.244;
    const frontZ = backZ + roomD; // +4.356
    const centerZ = backZ + roomD / 2; // +2.056

    // 1. Floor plane at Y = 0
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomD), this.floorMat);
    floor.name = 'Room_Floor';
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, centerZ);
    floor.receiveShadow = true;
    this.floorMesh = floor;
    this.shellGroup.add(floor);

    // 2. Back wall cleanly behind vanity/backsplash (Z = -0.244 m)
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomH), this.wallMat);
    backWall.name = 'Room_Back_Wall';
    backWall.position.set(0, roomH / 2, backZ);
    backWall.receiveShadow = true;
    this.wallMesh = backWall;
    this.shellGroup.add(backWall);

    // 3. Right enclosed wall (X = +2.6 m)
    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(roomD, roomH), this.sideWallMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(roomW / 2, roomH / 2, centerZ);
    rightWall.receiveShadow = true;
    this.shellGroup.add(rightWall);

    // 4. Rear enclosed wall (Z = +4.356 m, inward-facing only so desktop orbit never clips)
    const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomH), this.sideWallMat);
    frontWall.rotation.y = Math.PI;
    frontWall.position.set(0, roomH / 2, frontZ);
    frontWall.receiveShadow = true;
    this.shellGroup.add(frontWall);

    // 5. Left wall with architectural black-steel window opening (X = -2.6 m)
    const leftX = -roomW / 2;
    const leftWallGroup = new THREE.Group();
    leftWallGroup.position.set(leftX, 0, 0);

    // Wall segments around window (window Z in [-0.05, 1.75], Y in [0.35, 2.55])
    const leftFrontSeg = new THREE.Mesh(new THREE.PlaneGeometry(roomD - 1.994, roomH), this.sideWallMat);
    leftFrontSeg.rotation.y = Math.PI / 2;
    leftFrontSeg.position.set(0, roomH / 2, 1.75 + (roomD - 1.994) / 2);
    leftFrontSeg.receiveShadow = true;

    const leftBackSeg = new THREE.Mesh(new THREE.PlaneGeometry(0.194, roomH), this.sideWallMat);
    leftBackSeg.rotation.y = Math.PI / 2;
    leftBackSeg.position.set(0, roomH / 2, backZ + 0.194 / 2);
    leftBackSeg.receiveShadow = true;

    const leftBottomSeg = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.35), this.sideWallMat);
    leftBottomSeg.rotation.y = Math.PI / 2;
    leftBottomSeg.position.set(0, 0.175, 0.85);
    leftBottomSeg.receiveShadow = true;

    const leftTopSeg = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.45), this.sideWallMat);
    leftTopSeg.rotation.y = Math.PI / 2;
    leftTopSeg.position.set(0, 2.775, 0.85);
    leftTopSeg.receiveShadow = true;

    leftWallGroup.add(leftFrontSeg, leftBackSeg, leftBottomSeg, leftTopSeg);

    // Black-steel window frame & mullions
    const steelMat = new THREE.MeshStandardMaterial({
      color: '#202226',
      metalness: 0.72,
      roughness: 0.36,
    });
    const frameW = 1.8;
    const frameH = 2.2;
    const frameCenterZ = 0.85;
    const frameCenterY = 1.45;
    const barThick = 0.036;

    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.055, barThick, frameW), steelMat);
    topBar.position.set(0.01, frameCenterY + frameH / 2 - barThick / 2, frameCenterZ);
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(0.055, barThick, frameW), steelMat);
    botBar.position.set(0.01, frameCenterY - frameH / 2 + barThick / 2, frameCenterZ);
    const mullionV1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, frameH, barThick), steelMat);
    mullionV1.position.set(0.01, frameCenterY, frameCenterZ - frameW / 2 + barThick / 2);
    const mullionV2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, frameH, barThick), steelMat);
    mullionV2.position.set(0.01, frameCenterY, frameCenterZ + frameW / 2 - barThick / 2);
    const mullionMid = new THREE.Mesh(new THREE.BoxGeometry(0.032, frameH, 0.024), steelMat);
    mullionMid.position.set(0.01, frameCenterY, frameCenterZ);
    const mullionHoriz = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.024, frameW), steelMat);
    mullionHoriz.position.set(0.01, frameCenterY + 0.18, frameCenterZ);
    leftWallGroup.add(topBar, botBar, mullionV1, mullionV2, mullionMid, mullionHoriz);

    // Subtle glass pane
    const glassPane = new THREE.Mesh(
      new THREE.PlaneGeometry(frameW - 0.06, frameH - 0.06),
      new THREE.MeshPhysicalMaterial({
        color: '#eef6fc',
        roughness: 0.06,
        metalness: 0.05,
        transparent: true,
        opacity: 0.16,
      })
    );
    glassPane.rotation.y = Math.PI / 2;
    glassPane.position.set(0.01, frameCenterY, frameCenterZ);
    leftWallGroup.add(glassPane);

    // Courtyard exterior backdrop & planter greenery outside the window
    const skyBackdrop = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 3.0), this.courtyardSkyMat);
    skyBackdrop.rotation.y = Math.PI / 2;
    skyBackdrop.position.set(-0.75, 1.5, frameCenterZ);
    leftWallGroup.add(skyBackdrop);

    const extWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 1.1, 2.5),
      new THREE.MeshStandardMaterial({ color: '#c4bdb2', roughness: 0.9 })
    );
    extWall.position.set(-0.55, 0.55, frameCenterZ);
    leftWallGroup.add(extWall);

    this.shellGroup.add(leftWallGroup);

    // 6. Ceiling with recessed architectural downlight bezels
    const ceilingMat = new THREE.MeshStandardMaterial({
      color: '#f2f0ec',
      roughness: 0.9,
      metalness: 0.0,
    });
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomD), ceilingMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, roomH, centerZ);
    ceiling.receiveShadow = true;
    this.shellGroup.add(ceiling);

    const bezelMat = new THREE.MeshStandardMaterial({ color: '#2b2d30', roughness: 0.45, metalness: 0.4 });
    const downlightCoords = [
      [-1.1, 0.75],
      [1.1, 0.75],
      [-1.1, 2.35],
      [1.1, 2.35],
    ];
    downlightCoords.forEach(([dx, dz]) => {
      const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.012, 24), bezelMat);
      bezel.position.set(dx, roomH - 0.006, dz);
      const lensMat = new THREE.MeshStandardMaterial({
        color: '#fffbf2',
        emissive: '#ffe9c4',
        emissiveIntensity: 0.7,
        roughness: 0.25,
      });
      this.recessedTrimMats.push(lensMat);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.014, 24), lensMat);
      lens.position.set(dx, roomH - 0.008, dz);
      this.shellGroup.add(bezel, lens);
    });

    // 7. Baseboard trim along back & side walls
    const baseboardMat = new THREE.MeshStandardMaterial({
      color: '#eae7e0',
      roughness: 0.48,
      metalness: 0.0,
      envMapIntensity: 0.45,
    });
    const backBaseboard = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.102, 0.016), baseboardMat);
    backBaseboard.name = 'Room_Baseboard';
    backBaseboard.position.set(0, 0.051, backZ + 0.008);
    backBaseboard.receiveShadow = true;
    this.baseboardMesh = backBaseboard;

    const rightBaseboard = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.102, roomD), baseboardMat);
    rightBaseboard.position.set(roomW / 2 - 0.008, 0.051, centerZ);
    rightBaseboard.receiveShadow = true;

    this.shellGroup.add(backBaseboard, rightBaseboard);

    // 7b. Neutral ShadowCatcher floor disc for calm studio Product view
    const studioFloorMat = new THREE.ShadowMaterial({ opacity: 0.14 });
    const studioFloor = new THREE.Mesh(new THREE.CircleGeometry(4.2, 48), studioFloorMat);
    studioFloor.rotation.x = -Math.PI / 2;
    studioFloor.position.set(0, 0.0005, 0.2);
    studioFloor.receiveShadow = true;
    studioFloor.visible = false;
    this.studioShadowPlane = studioFloor;
    this.root.add(studioFloor);

    // 8. Contact shadow under vanity (stays active even with GLB showroom)
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 512;
    shadowCanvas.height = 256;
    const ctx = shadowCanvas.getContext('2d');
    const grad = ctx.createRadialGradient(256, 128, 18, 256, 128, 240);
    grad.addColorStop(0, 'rgba(18, 20, 22, 0.64)');
    grad.addColorStop(0.45, 'rgba(26, 28, 30, 0.36)');
    grad.addColorStop(0.82, 'rgba(34, 36, 38, 0.10)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.74,
    });
    this.contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.68), shadowMat);
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.set(0, 0.0015, 0.0);
    this.root.add(this.contactShadow);
  }

  /**
   * Centers X/Z, rests bounding-box bottom cleanly at Y = baseOffsetY, and scales to real-world target height.
   */
  _normalizeAndMount(obj, targetGroup, targetHeight, baseOffsetY = 0, onMaterial) {
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const scale = targetHeight && size.y > 0.0001 ? targetHeight / size.y : 1.0;

    const wrapper = new THREE.Group();
    obj.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    obj.scale.multiplyScalar(scale);

    obj.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (onMaterial && child.material) {
          onMaterial(child);
        }
      }
    });

    wrapper.add(obj);
    wrapper.position.y = baseOffsetY;
    targetGroup.add(wrapper);
    this._loadedProps.push(wrapper);
    return wrapper;
  }

  _loadPropAsset(url, targetGroup, targetHeight, baseOffsetY = 0, onMounted = null, onMaterial = null) {
    this.gltfLoader.load(
      url,
      (gltf) => {
        if (this.isDisposed) return;
        const mounted = this._normalizeAndMount(gltf.scene, targetGroup, targetHeight, baseOffsetY, onMaterial);
        if (onMounted) onMounted(mounted);
      },
      undefined,
      (err) => {
        console.warn(`Optional prop ${url} could not be loaded:`, err);
      }
    );
  }

  _loadPhotorealisticProps() {
    const deckY = 0.8636;

    // 1. Sculpted Soap Dispenser with Brushed Brass Pump (from architectural scene)
    this._loadPropAsset('/models/props/arch/arch_soap.glb', this.soapGroup, 0.145, deckY, null, (child) => {
      if (child.name === 'Soap_Pump') {
        child.material = this.sconceMetalMat;
      } else if (child.material) {
        child.material.roughness = 0.42;
        child.material.envMapIntensity = 0.85;
      }
    });

    // 2. Real Poly Haven CC0 Potted Succulent Plant (1K PBR diffuse/normal/ARM)
    this._loadPropAsset(
      '/models/props/potted_plant_04/potted_plant_04.gltf',
      this.vaseGroup,
      0.21,
      deckY
    );

    // 3. Real Poly Haven CC0 Woven Floor Basket (wicker_basket_02_1k)
    this._loadPolyHavenBasket();

    // 5. High-detail Sculpted Cotton Bath Mat (Poly Haven waffle_pique_cotton 1K PBR + bump/disp/AO)
    this._buildPhotorealisticBathMat();
  }

  _loadRoslinPolyHavenProps() {
    const roslinDeckY = 0.889;

    // 1. Poly Haven CC0 Ceramic Vessel on right vanity deck
    this._loadPropAsset(
      '/models/props/ceramic_vase_02/ceramic_vase_02.gltf',
      this.roslinVaseGroup,
      0.175,
      roslinDeckY
    );

    // 2. Poly Haven CC0 Lush Potted Houseplant (floor left framing, wide of slab side)
    this._loadPropAsset(
      '/models/props/potted_plant_02/potted_plant_02.gltf',
      this.roslinPlantGroup,
      0.56,
      0
    );

    // 3. Poly Haven CC0 Woven Floor Hamper Basket (right floor, DoubleSide weave & clear of cabinet)
    this._loadPropAsset(
      '/models/props/wicker_basket_02/wicker_basket_02.gltf',
      this.roslinHamperGroup,
      0.42,
      0,
      (mounted) => {
        mounted.rotation.y = 0.28;
      },
      (child) => {
        if (child.material) {
          child.material.side = THREE.DoubleSide;
          child.material.needsUpdate = true;
        }
      }
    );

    // 4. Sculpted Blender Architectural Wall Towel Ring + Draped Terry Cloth Hand Towel (Poly Haven terry_cloth PBR)
    const terryPBR = getTerryClothPBR(1.8, 3.2);
    this._loadPropAsset(
      '/models/props/roslin/roslin_towel_ring.glb',
      this.roslinTowelGroup,
      0.44,
      -0.28,
      null,
      (child) => {
        if (!child.material) return;
        if (child.material.name === 'MAT_Towel_Ring_Metal') {
          child.material = this.sconceMetalMat;
        } else if (child.material.name === 'MAT_Towel_Fabric') {
          child.material.map = terryPBR.map;
          child.material.normalMap = terryPBR.normalMap;
          child.material.normalScale?.set(0.95, 0.95);
          child.material.roughnessMap = terryPBR.roughnessMap;
          child.material.aoMap = terryPBR.aoMap;
          child.material.color.set('#f4f2ed');
          child.material.roughness = 0.92;
          child.material.sheen = 0.85;
          child.material.sheenColor = new THREE.Color('#ffffff');
          child.material.needsUpdate = true;
        }
      }
    );
  }

  _loadPolyHavenBasket() {
    this.gltfLoader.load(
      '/models/basket/wicker_basket_02_1k.gltf',
      (gltf) => {
        if (this.isDisposed) return;
        const basketScene = gltf.scene;
        basketScene.name = 'PolyHaven_Wicker_Basket_02';

        const lidNode = basketScene.getObjectByName('wicker_basket_02_lid');
        if (lidNode && lidNode.parent) {
          lidNode.parent.remove(lidNode);
        }

        basketScene.traverse((child) => {
          if (!child.isMesh) return;
          child.castShadow = true;
          child.receiveShadow = true;

          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((mat) => {
            if (!mat) return;
            if (mat.roughnessMap && !mat.aoMap) {
              mat.aoMap = mat.roughnessMap;
              mat.aoMapIntensity = 0.8;
            }
            if (mat.map) mat.map.anisotropy = 8;
            if (mat.normalMap) mat.normalMap.anisotropy = 8;
            if (mat.roughnessMap) mat.roughnessMap.anisotropy = 8;
            mat.envMapIntensity = 0.95;
            mat.needsUpdate = true;
          });
        });

        basketScene.rotation.y = -0.35;
        basketScene.updateMatrixWorld(true);

        const rawBox = new THREE.Box3().setFromObject(basketScene);
        const rawSize = new THREE.Vector3();
        rawBox.getSize(rawSize);

        const targetHeight = 0.36;
        const uniformScale = rawSize.y > 0 ? targetHeight / rawSize.y : 1.0;
        basketScene.scale.setScalar(uniformScale);
        basketScene.updateMatrixWorld(true);

        const scaledBox = new THREE.Box3().setFromObject(basketScene);
        const scaledCenter = new THREE.Vector3();
        scaledBox.getCenter(scaledCenter);

        basketScene.position.set(
          -scaledCenter.x,
          -scaledBox.min.y,
          -scaledCenter.z
        );

        this.basketGroup.add(basketScene);
      },
      undefined,
      (err) => {
        console.warn('Failed to load Poly Haven basket model:', err);
      }
    );
  }

  setShowroomLoaded(loaded, { hasRugInShowroom = false, hasWallTowelInShowroom = false } = {}) {
    this._showroomLoaded = Boolean(loaded);
    this._hasRugInShowroom = Boolean(hasRugInShowroom);
    this._hasWallTowelInShowroom = Boolean(hasWallTowelInShowroom);
    if (this.shellGroup) {
      this.shellGroup.visible = !this._showroomLoaded;
    }
    if (this.bathMatGroup && this._hasRugInShowroom) {
      this.bathMatGroup.visible = false;
    }
    if (this.roslinTowelGroup && this._hasWallTowelInShowroom) {
      this.roslinTowelGroup.visible = false;
    }
  }

  /**
   * Builds a dense subdivided rounded-rectangle bath mat with rolled border hem.
   */
  _buildPhotorealisticBathMat() {
    while (this.bathMatGroup.children.length > 0) {
      const child = this.bathMatGroup.children[0];
      child.traverse((obj) => {
        obj.geometry?.dispose?.();
      });
      this.bathMatGroup.remove(child);
    }

    const width = 0.88;
    const depth = 0.56;
    const halfW = width * 0.5;
    const halfD = depth * 0.5;
    const cornerR = 0.048;
    const baseHeight = 0.015;
    const segX = 120;
    const segZ = 80;

    const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
    geo.rotateX(-Math.PI / 2);

    const posAttr = geo.attributes.position;
    const uvAttr = geo.attributes.uv;
    const innerX = halfW - cornerR;
    const innerZ = halfD - cornerR;

    for (let i = 0; i < posAttr.count; i++) {
      let x = posAttr.getX(i);
      let z = posAttr.getZ(i);

      // Clamp outer corners onto rounded-rectangle perimeter
      const ox = Math.max(0, Math.abs(x) - innerX);
      const oz = Math.max(0, Math.abs(z) - innerZ);
      const cDist = Math.hypot(ox, oz);
      if (cDist > cornerR) {
        const s = cornerR / cDist;
        x = Math.sign(x) * (innerX + ox * s);
        z = Math.sign(z) * (innerZ + oz * s);
      }

      // Signed distance inward from rounded border edge
      const qx = Math.abs(x) - innerX;
      const qz = Math.abs(z) - innerZ;
      const sdf =
        Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) +
        Math.min(Math.max(qx, qz), 0) -
        cornerR;
      const edgeIn = Math.max(0, -sdf);

      // Rounded cushion edge bevel + tailored stitched border frame groove
      const bevelRatio = Math.min(1, edgeIn / 0.024);
      let y = baseHeight * Math.sin(bevelRatio * Math.PI * 0.5);

      if (edgeIn > 0.016 && edgeIn < 0.068) {
        const hemPhase = (edgeIn - 0.016) / 0.052;
        y += 0.0038 * Math.sin(hemPhase * Math.PI);
      } else if (edgeIn >= 0.068 && edgeIn < 0.088) {
        const seamPhase = (edgeIn - 0.068) / 0.020;
        y -= 0.0028 * Math.sin(seamPhase * Math.PI);
      }
      if (edgeIn <= 0.0005) {
        y = 0;
      }

      posAttr.setXYZ(i, x, y, z);
      uvAttr.setXY(i, x / width + 0.5, 1.0 - (z / depth + 0.5));
    }

    posAttr.needsUpdate = true;
    uvAttr.needsUpdate = true;
    geo.setAttribute('uv1', uvAttr.clone());
    geo.computeVertexNormals();

    const matPBR = getBathMatPBR(2.5, 1.65);
    const bathMatMaterial = new THREE.MeshPhysicalMaterial({
      map: matPBR.map,
      normalMap: matPBR.normalMap,
      normalScale: new THREE.Vector2(2.4, 2.4),
      bumpMap: matPBR.bumpMap,
      bumpScale: 0.055,
      displacementMap: matPBR.bumpMap,
      displacementScale: 0.0085,
      displacementBias: 0.0005,
      aoMap: matPBR.aoMap,
      aoMapIntensity: 1.65,
      roughnessMap: matPBR.roughnessMap,
      color: new THREE.Color('#ded9ce'),
      roughness: 0.94,
      metalness: 0.0,
      sheen: 0.92,
      sheenRoughness: 0.68,
      sheenColor: new THREE.Color('#faf6ef'),
      envMapIntensity: 0.55,
    });

    const matMesh = new THREE.Mesh(geo, bathMatMaterial);
    matMesh.name = 'Bath_Mat_Mesh';
    matMesh.castShadow = true;
    matMesh.receiveShadow = true;

    // Grounded soft perimeter AO shadow halo underneath the bath mat
    const haloCanvas = document.createElement('canvas');
    haloCanvas.width = 256;
    haloCanvas.height = 192;
    const hctx = haloCanvas.getContext('2d');
    const grad = hctx.createRadialGradient(128, 96, 36, 128, 96, 124);
    grad.addColorStop(0, 'rgba(18, 20, 22, 0.58)');
    grad.addColorStop(0.62, 'rgba(20, 22, 24, 0.36)');
    grad.addColorStop(0.88, 'rgba(20, 22, 24, 0.12)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    hctx.fillStyle = grad;
    hctx.fillRect(0, 0, 256, 192);

    const haloTex = new THREE.CanvasTexture(haloCanvas);
    const haloMat = new THREE.MeshBasicMaterial({
      map: haloTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    const haloMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.66), haloMat);
    haloMesh.rotation.x = -Math.PI / 2;
    haloMesh.position.y = -0.0006;

    this.bathMatGroup.add(haloMesh, matMesh);
    this.bathMatGroup.position.set(0, 0.0018, 0.58);
  }

  updateLayout(widthId = '31', mirrorType = 'rectangle', productId = 'everdale-vanity') {
    if (this._lastWidth === widthId && this._lastMirror === mirrorType && this._lastProduct === productId) return;
    this._lastWidth = widthId;
    this._lastMirror = mirrorType;
    this._lastProduct = productId;

    const isRoslin = productId === 'roslin-series';
    const wallZ = -0.243;

    // 1. Rebuild Architectural Wall Sconces cleanly with zero mirror overlap
    while (this.sconcesGroup.children.length > 0) {
      const child = this.sconcesGroup.children[0];
      child.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
      });
      this.sconcesGroup.remove(child);
    }
    while (this.roslinSconcesGroup.children.length > 0) {
      const child = this.roslinSconcesGroup.children[0];
      child.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
      });
      this.roslinSconcesGroup.remove(child);
    }
    this.sconcePointLights = [];

    let sconceXPositions = [];
    if (widthId === '24') sconceXPositions = [-0.40, 0.40];
    else if (widthId === '30' || widthId === '31') sconceXPositions = [-0.46, 0.46];
    else if (widthId === '36' || widthId === '37') sconceXPositions = [-0.52, 0.52];
    else if (widthId === '48' || widthId === '49') sconceXPositions = [-0.58, 0.58];
    else if (widthId === '61') sconceXPositions = [-0.76, 0.0, 0.76];

    sconceXPositions.forEach((xPos) => {
      const sconce = new THREE.Group();

      const backplate = new THREE.Mesh(
        new THREE.CylinderGeometry(0.044, 0.046, 0.014, 28),
        this.sconceMetalMat
      );
      backplate.rotation.x = Math.PI / 2;
      backplate.position.set(xPos, 1.52, wallZ + 0.007);
      backplate.castShadow = true;

      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.020, 0.018, 20),
        this.sconceMetalMat
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.set(xPos, 1.52, wallZ + 0.020);

      const arm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.007, 0.007, 0.082, 16),
        this.sconceMetalMat
      );
      arm.rotation.x = Math.PI / 2;
      arm.position.set(xPos, 1.52, wallZ + 0.056);

      const socket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.013, 0.026, 20),
        this.sconceMetalMat
      );
      socket.position.set(xPos, 1.545, wallZ + 0.094);

      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.056, 28, 22), this.globeMat);
      globe.position.set(xPos, 1.608, wallZ + 0.094);
      globe.castShadow = true;

      const light = new THREE.PointLight('#ffe8c6', 0.85, 2.8, 1.8);
      light.position.set(xPos, 1.605, wallZ + 0.12);
      light.castShadow = false;
      this.sconcePointLights.push(light);

      sconce.add(backplate, collar, arm, socket, globe, light);
      (isRoslin ? this.roslinSconcesGroup : this.sconcesGroup).add(sconce);
    });

    if (isRoslin) {
      const halfBaseW = widthId === '48' ? 0.61 : widthId === '36' ? 0.457 : 0.381;
      const vaseX = widthId === '48' ? 0.46 : halfBaseW - 0.12;
      this.roslinVaseGroup.position.set(vaseX, 0, -0.105);
      this.roslinPlantGroup.position.set(-halfBaseW - 0.44, 0, 0.08);
      this.roslinHamperGroup.position.set(halfBaseW + 0.56, 0, 0.10);
      this.roslinTowelGroup.position.set(halfBaseW + 0.32, 0.94, wallZ + 0.032);
      this.bathMatGroup.position.set(0, 0.0018, 0.66);
      this.bathMatGroup.scale.set(widthId === '48' ? 1.32 : widthId === '36' ? 1.08 : 0.96, 1, 1);
      if (this.contactShadow) {
        this.contactShadow.scale.set(widthId === '48' ? 1.48 : widthId === '36' ? 1.15 : 0.98, 1.12, 1);
        this.contactShadow.position.z = 0.045;
      }
      return;
    }

    this.bathMatGroup.position.set(0, 0.0018, 0.58);
    if (this.contactShadow) this.contactShadow.position.z = 0.0;

    if (widthId === '24') {
      this.soapGroup.position.set(-0.26, 0, -0.105);
      this.vaseGroup.position.set(0.255, 0, -0.075);
      this.basketGroup.position.set(0.57, 0, 0.01);
      this.bathMatGroup.scale.set(0.88, 1, 1);
      if (this.contactShadow) this.contactShadow.scale.set(0.85, 0.9, 1);
    } else if (widthId === '31') {
      this.soapGroup.position.set(-0.315, 0, -0.105);
      this.vaseGroup.position.set(0.31, 0, -0.075);
      this.basketGroup.position.set(0.65, 0, 0.01);
      this.bathMatGroup.scale.set(1.0, 1, 1);
      if (this.contactShadow) this.contactShadow.scale.set(1.0, 1.0, 1);
    } else if (widthId === '37') {
      this.soapGroup.position.set(-0.36, 0, -0.105);
      this.vaseGroup.position.set(0.36, 0, -0.075);
      this.basketGroup.position.set(0.73, 0, 0.01);
      this.bathMatGroup.scale.set(1.12, 1, 1);
      if (this.contactShadow) this.contactShadow.scale.set(1.16, 1.0, 1);
    } else if (widthId === '49') {
      this.soapGroup.position.set(-0.42, 0, -0.105);
      this.vaseGroup.position.set(0.42, 0, -0.075);
      this.basketGroup.position.set(0.88, 0, 0.01);
      this.bathMatGroup.scale.set(1.35, 1, 1);
      if (this.contactShadow) this.contactShadow.scale.set(1.48, 1.0, 1);
    } else if (widthId === '61') {
      this.vaseGroup.position.set(0.0, 0, -0.075);
      this.soapGroup.position.set(-0.67, 0, -0.105);
      this.basketGroup.position.set(1.04, 0, 0.01);
      this.bathMatGroup.scale.set(1.58, 1, 1);
      if (this.contactShadow) this.contactShadow.scale.set(1.88, 1.0, 1);
    }
  }

  update(config, hardwareSpec) {
    const productId = config.product || 'everdale-vanity';
    const isRoslin = productId === 'roslin-series';
    this.updateLayout(config.width || (isRoslin ? '30' : '31'), config.mirror || 'rectangle', productId);

    if (this._lastWall !== config.wall) {
      const wallPBR = getWallPBR(config.wall || 'microcement');
      this.wallMat.map = wallPBR.map;
      this.wallMat.normalMap = wallPBR.normalMap || null;
      this.wallMat.normalScale?.set(wallPBR.normalScale || 0.35, wallPBR.normalScale || 0.35);
      this.wallMat.roughnessMap = wallPBR.roughnessMap || null;
      this.wallMat.color.set(wallPBR.tint || '#ffffff');
      this.wallMat.roughness = wallPBR.roughness ?? 0.84;
      this.wallMat.needsUpdate = true;
      this._lastWall = config.wall;
    }

    if (this._lastFloor !== config.floor) {
      const floorPBR = getFloorPBR(config.floor || 'checker');
      this.floorMat.map = floorPBR.map;
      this.floorMat.normalMap = floorPBR.normalMap || null;
      this.floorMat.normalScale?.set(floorPBR.normalScale || 0.5, floorPBR.normalScale || 0.5);
      this.floorMat.roughnessMap = floorPBR.roughnessMap || null;
      this.floorMat.color.set(floorPBR.tint || '#ffffff');
      this.floorMat.roughness = floorPBR.roughness ?? 0.48;
      this.floorMat.needsUpdate = true;
      this._lastFloor = config.floor;
    }

    if (hardwareSpec) {
      this.sconceMetalMat.color.set(hardwareSpec.hex);
      this.sconceMetalMat.metalness = hardwareSpec.metalness;
      this.sconceMetalMat.roughness = hardwareSpec.roughness;
    }

    const isProductView = config.sceneMode === 'product';
    if (this.shellGroup) {
      this.shellGroup.visible = !this._showroomLoaded && !isProductView;
    }
    if (this.studioShadowPlane) this.studioShadowPlane.visible = isProductView;

    const showProps = Boolean(config.showProps) && !isProductView;
    this.propsGroup.visible = showProps && !isRoslin;
    this.roslinPropsGroup.visible = showProps && isRoslin;
    if (isRoslin) {
      this.roslinVaseGroup.visible = config.countertop !== 'none';
      if (this.roslinTowelGroup) {
        this.roslinTowelGroup.visible = showProps && !this._hasWallTowelInShowroom;
      }
    }
    this.bathMatGroup.visible = showProps && !this._hasRugInShowroom;
    this.sconcePointLights.forEach((light) => {
      light.visible = showProps;
    });
  }

  setSconceLightIntensity(intensity) {
    this.sconcePointLights.forEach((light) => {
      light.intensity = intensity;
    });
    this.globeMat.emissiveIntensity = Math.min(intensity * 1.1, 2.0);
    const isNight = intensity >= 1.4;
    this.courtyardSkyMat.color.set(isNight ? '#111a28' : '#dce9f4');
    this.recessedTrimMats.forEach((mat) => {
      mat.emissiveIntensity = isNight ? 1.4 : 0.55;
    });
  }

  dispose() {
    this.isDisposed = true;
    this.root.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }
}
