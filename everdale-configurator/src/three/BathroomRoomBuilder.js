import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { getFloorTexture, getWallTexture } from '../utils/proceduralTextures';

/**
 * Builds the architectural 4-wall bathroom showroom fallback (floor, walls, baseboard,
 * ceiling with recessed downlights, left black-steel framed window + courtyard exterior,
 * and contact shadow) plus dynamically responsive vanity styling props (wall sconces,
 * soap dispenser, candle, eucalyptus vase, woven towel basket, and bath mat) positioned
 * adaptively for 24", 31", 37", 49", and 61" vanities.
 */
export class BathroomRoomBuilder {
  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'Bathroom_Room_Group';

    this.wallMat = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      roughness: 0.84,
      metalness: 0.02,
      clearcoat: 0.04,
      clearcoatRoughness: 0.6,
    });

    this.sideWallMat = new THREE.MeshPhysicalMaterial({
      color: '#e5e1da',
      roughness: 0.86,
      metalness: 0.02,
    });

    this.floorMat = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      roughness: 0.52,
      metalness: 0.03,
      clearcoat: 0.14,
      clearcoatRoughness: 0.35,
    });

    this.sconceMetalMat = new THREE.MeshStandardMaterial({
      color: '#b08b4f',
      metalness: 0.88,
      roughness: 0.30,
    });

    this.globeMat = new THREE.MeshStandardMaterial({
      color: '#fffcf6',
      emissive: '#ffedd1',
      emissiveIntensity: 0.85,
      roughness: 0.22,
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

    this.candleGroup = new THREE.Group();
    this.candleGroup.name = 'Candle_Group';
    this.propsGroup.add(this.candleGroup);

    this.vaseGroup = new THREE.Group();
    this.vaseGroup.name = 'Vase_Group';
    this.propsGroup.add(this.vaseGroup);

    this.basketGroup = new THREE.Group();
    this.basketGroup.name = 'Basket_Group';
    this.propsGroup.add(this.basketGroup);

    this.bathMatGroup = new THREE.Group();
    this.bathMatGroup.name = 'Bath_Mat_Group';
    this.propsGroup.add(this.bathMatGroup);

    this.contactShadow = null;
    this.sconcePointLights = [];
    this.recessedTrimMats = [];

    this._lastWidth = null;
    this._lastMirror = null;

    this._buildRoomShell();
    this._buildStaticModels();
    this.root.add(this.propsGroup);

    this.updateLayout('31', 'rectangle');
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
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, centerZ);
    floor.receiveShadow = true;
    this.shellGroup.add(floor);

    // 2. Back wall cleanly behind vanity/backsplash (Z = -0.244 m)
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomH), this.wallMat);
    backWall.position.set(0, roomH / 2, backZ);
    backWall.receiveShadow = true;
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
      color: '#f1f0ec',
      roughness: 0.48,
      metalness: 0.02,
    });
    const backBaseboard = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.102, 0.016), baseboardMat);
    backBaseboard.position.set(0, 0.051, backZ + 0.008);
    backBaseboard.receiveShadow = true;

    const rightBaseboard = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.102, roomD), baseboardMat);
    rightBaseboard.position.set(roomW / 2 - 0.008, 0.051, centerZ);
    rightBaseboard.receiveShadow = true;

    this.shellGroup.add(backBaseboard, rightBaseboard);

    // 8. Contact shadow under vanity (stays active even with GLB showroom)
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 512;
    shadowCanvas.height = 256;
    const ctx = shadowCanvas.getContext('2d');
    const grad = ctx.createRadialGradient(256, 128, 10, 256, 128, 240);
    grad.addColorStop(0, 'rgba(20, 22, 24, 0.75)');
    grad.addColorStop(0.4, 'rgba(30, 32, 34, 0.45)');
    grad.addColorStop(0.8, 'rgba(40, 42, 44, 0.15)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    this.contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.7), shadowMat);
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.set(0, 0.0015, 0.0);
    this.root.add(this.contactShadow);
  }

  _buildStaticModels() {
    const deckY = 0.8636;

    // --- Soap Dispenser Model (Glazed Ceramic with Physical Clearcoat) ---
    const ceramicMat = new THREE.MeshPhysicalMaterial({
      color: '#e5dfd5',
      roughness: 0.35,
      metalness: 0.02,
      clearcoat: 0.72,
      clearcoatRoughness: 0.14,
    });
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.030, 0.11, 24), ceramicMat);
    bottle.position.y = deckY + 0.055;
    bottle.castShadow = true;
    bottle.receiveShadow = true;

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.013, 0.020, 16), this.sconceMetalMat);
    neck.position.y = deckY + 0.12;

    const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.022, 12), this.sconceMetalMat);
    pump.position.y = deckY + 0.14;

    const spout = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.006, 0.028), this.sconceMetalMat);
    spout.position.set(0, deckY + 0.148, 0.012);

    this.soapGroup.add(bottle, neck, pump, spout);

    // --- Amber Glass Candle ---
    const candleJar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.024, 0.062, 24),
      new THREE.MeshPhysicalMaterial({
        color: '#6b472a',
        roughness: 0.14,
        metalness: 0.05,
        clearcoat: 0.85,
        clearcoatRoughness: 0.08,
      })
    );
    candleJar.position.y = deckY + 0.031;
    candleJar.castShadow = true;

    const wax = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.005, 20),
      new THREE.MeshStandardMaterial({ color: '#f4efe6', roughness: 0.85 })
    );
    wax.position.y = deckY + 0.06;
    this.candleGroup.add(candleJar, wax);

    // --- Sculpted Ceramic Vase with Botanical Eucalyptus ---
    const vaseMat = new THREE.MeshPhysicalMaterial({
      color: '#dcd5cb',
      roughness: 0.42,
      clearcoat: 0.45,
      clearcoatRoughness: 0.22,
    });
    const vaseProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.026, 0.0),
      new THREE.Vector2(0.034, 0.042),
      new THREE.Vector2(0.028, 0.090),
      new THREE.Vector2(0.016, 0.118),
      new THREE.Vector2(0.019, 0.130),
    ];
    const vase = new THREE.Mesh(new THREE.LatheGeometry(vaseProfile, 24), vaseMat);
    vase.position.y = deckY;
    vase.castShadow = true;
    this.vaseGroup.add(vase);

    const stemMat = new THREE.MeshStandardMaterial({ color: '#4d6149', roughness: 0.72 });
    const leafMat = new THREE.MeshStandardMaterial({ color: '#677d61', roughness: 0.65, side: THREE.DoubleSide });
    const leafGeo = new THREE.CircleGeometry(0.015, 12);

    const stemAngles = [
      { rx: 0.14, rz: -0.18, h: 0.23 },
      { rx: -0.12, rz: 0.14, h: 0.26 },
      { rx: 0.08, rz: 0.22, h: 0.20 },
    ];
    stemAngles.forEach((st) => {
      const branch = new THREE.Group();
      branch.position.set(0, deckY + 0.085, 0);
      branch.rotation.set(st.rx, 0, st.rz);

      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.002, st.h, 8), stemMat);
      stalk.position.y = st.h / 2;
      branch.add(stalk);

      for (let i = 1; i <= 5; i++) {
        const ly = 0.05 + (st.h - 0.06) * (i / 5);
        [-1, 1].forEach((side) => {
          const leaf = new THREE.Mesh(leafGeo, leafMat);
          leaf.position.set(side * 0.015, ly, (i % 2 === 0 ? 1 : -1) * 0.007);
          leaf.rotation.set(0.4, side * 0.5, side * 0.35);
          leaf.castShadow = true;
          branch.add(leaf);
        });
      }
      this.vaseGroup.add(branch);
    });

    // --- High-Detail Poly Haven Woven Rattan Basket (CC0: wicker_basket_02) ---
    this._loadPolyHavenBasket();

    // --- Woven Bath Mat with Physical Fabric Sheen ---
    const bathMat = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.011, 0.46),
      new THREE.MeshPhysicalMaterial({
        color: '#e6e0d5',
        roughness: 0.94,
        metalness: 0,
        sheen: 0.9,
        sheenRoughness: 0.68,
        sheenColor: new THREE.Color('#f7f3eb'),
      })
    );
    bathMat.position.set(0, 0.0055, 0.56);
    bathMat.receiveShadow = true;
    bathMat.castShadow = true;
    this.bathMatGroup.add(bathMat);
  }

  _loadPolyHavenBasket() {
    const loader = new GLTFLoader();
    loader.load(
      '/models/basket/wicker_basket_02_1k.gltf',
      (gltf) => {
        const basketScene = gltf.scene;
        basketScene.name = 'PolyHaven_Wicker_Basket_02';

        // Remove the separate leaning lid so the basket reads as a compact open
        // woven floor basket with clean clearance beside all vanity widths (24"-61").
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
            // Poly Haven exports ARM (AO/Roughness/Metalness) on metallicRoughnessTexture;
            // bind it to aoMap too so woven crevices stay crisp under HDRI + N8AOPass.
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

        // Apply slight organic orientation before bounding-box normalization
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

  /**
   * Hide procedural 4-wall fallback shell when Option A Blender showroom GLB is loaded,
   * avoiding any Z-fighting while retaining vanity-adaptive sconces and props.
   */
  setShowroomLoaded(loaded, { hasRugInShowroom = false } = {}) {
    if (this.shellGroup) {
      this.shellGroup.visible = !loaded;
    }
    if (this.bathMatGroup && hasRugInShowroom) {
      this.bathMatGroup.visible = false;
    }
  }

  updateLayout(widthId = '31', mirrorType = 'rectangle') {
    if (this._lastWidth === widthId && this._lastMirror === mirrorType) return;
    this._lastWidth = widthId;
    this._lastMirror = mirrorType;

    const wallZ = -0.243;

    while (this.sconcesGroup.children.length > 0) {
      const child = this.sconcesGroup.children[0];
      this.sconcesGroup.remove(child);
    }
    this.sconcePointLights = [];

    let sconceXPositions = [];
    if (widthId === '24') {
      sconceXPositions = [-0.38, 0.38];
    } else if (widthId === '31') {
      sconceXPositions = [-0.45, 0.45];
    } else if (widthId === '37') {
      sconceXPositions = [-0.48, 0.48];
    } else if (widthId === '49') {
      sconceXPositions = [-0.52, 0.52];
    } else if (widthId === '61') {
      sconceXPositions = [-0.74, 0.0, 0.74];
    }

    sconceXPositions.forEach((xPos) => {
      const sconce = new THREE.Group();
      const plate = new THREE.Mesh(
        new THREE.CylinderGeometry(0.040, 0.040, 0.012, 24),
        this.sconceMetalMat
      );
      plate.rotation.x = Math.PI / 2;
      plate.position.set(xPos, 1.52, wallZ + 0.006);

      const arm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.007, 0.007, 0.082, 14),
        this.sconceMetalMat
      );
      arm.rotation.x = Math.PI / 2;
      arm.position.set(xPos, 1.52, wallZ + 0.046);

      const socket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.012, 0.024, 16),
        this.sconceMetalMat
      );
      socket.position.set(xPos, 1.545, wallZ + 0.084);

      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.055, 24, 18), this.globeMat);
      globe.position.set(xPos, 1.605, wallZ + 0.084);
      globe.castShadow = true;

      const light = new THREE.PointLight('#ffe8c6', 0.85, 2.8, 1.8);
      light.position.set(xPos, 1.605, wallZ + 0.12);
      light.castShadow = false;
      this.sconcePointLights.push(light);

      sconce.add(plate, arm, socket, globe, light);
      this.sconcesGroup.add(sconce);
    });

    if (widthId === '24') {
      this.soapGroup.position.set(-0.275, 0, -0.115);
      this.candleGroup.position.set(-0.275, 0, 0.055);
      this.vaseGroup.position.set(0.275, 0, -0.095);
      this.basketGroup.position.set(0.57, 0, 0.01);
      if (this.contactShadow) {
        this.contactShadow.scale.set(0.85, 0.9, 1);
      }
    } else if (widthId === '31') {
      this.soapGroup.position.set(-0.325, 0, -0.115);
      this.candleGroup.position.set(-0.318, 0, 0.055);
      this.vaseGroup.position.set(0.325, 0, -0.095);
      this.basketGroup.position.set(0.65, 0, 0.01);
      if (this.contactShadow) {
        this.contactShadow.scale.set(1.0, 1.0, 1);
      }
    } else if (widthId === '37') {
      this.soapGroup.position.set(-0.365, 0, -0.115);
      this.candleGroup.position.set(-0.365, 0, 0.055);
      this.vaseGroup.position.set(0.365, 0, -0.095);
      this.basketGroup.position.set(0.73, 0, 0.01);
      if (this.contactShadow) {
        this.contactShadow.scale.set(1.15, 1.0, 1);
      }
    } else if (widthId === '49') {
      this.soapGroup.position.set(-0.42, 0, -0.115);
      this.candleGroup.position.set(-0.42, 0, 0.055);
      this.vaseGroup.position.set(0.42, 0, -0.095);
      this.basketGroup.position.set(0.88, 0, 0.01);
      if (this.contactShadow) {
        this.contactShadow.scale.set(1.45, 1.0, 1);
      }
    } else if (widthId === '61') {
      this.vaseGroup.position.set(0.0, 0, -0.095);
      this.soapGroup.position.set(-0.68, 0, -0.115);
      this.candleGroup.position.set(0.68, 0, -0.115);
      this.basketGroup.position.set(1.04, 0, 0.01);
      if (this.contactShadow) {
        this.contactShadow.scale.set(1.85, 1.0, 1);
      }
    }
  }

  update(config, hardwareSpec) {
    this.updateLayout(config.width || '31', config.mirror || 'rectangle');

    if (this._lastWall !== config.wall) {
      this.wallMat.map = getWallTexture(config.wall);
      this.wallMat.roughness = config.wall === 'marble' ? 0.28 : 0.84;
      this.wallMat.clearcoat = config.wall === 'marble' ? 0.35 : 0.04;
      this.wallMat.needsUpdate = true;
      this._lastWall = config.wall;
    }

    if (this._lastFloor !== config.floor) {
      this.floorMat.map = getFloorTexture(config.floor);
      this.floorMat.roughness = config.floor === 'marble-hex' ? 0.28 : 0.54;
      this.floorMat.clearcoat = config.floor === 'marble-hex' ? 0.35 : 0.14;
      this.floorMat.needsUpdate = true;
      this._lastFloor = config.floor;
    }

    if (hardwareSpec) {
      this.sconceMetalMat.color.set(hardwareSpec.hex);
      this.sconceMetalMat.metalness = hardwareSpec.metalness;
      this.sconceMetalMat.roughness = hardwareSpec.roughness;
    }

    const showProps = Boolean(config.showProps);
    this.propsGroup.visible = showProps;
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
}
