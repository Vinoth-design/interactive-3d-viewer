import * as THREE from 'three';
import { getVariantById, WIDTH_OPTIONS } from '../config/productConfig';

/**
 * Architectural 3D Dimension Lines & High-DPI Floating Callout Badges
 * dynamically anchored to the active vanity variant (overall top vs cabinet body).
 */
export class DimensionOverlay {
  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'Dimensions_3D_Overlay';
    this.root.visible = false;

    this.lineMat = new THREE.LineBasicMaterial({
      color: '#1b2b25',
      transparent: true,
      opacity: 0.90,
      depthTest: false,
    });

    this._lastKey = null;
    this._rebuild(true, '31', 'everdale-vanity', true);
  }

  _createLabelSprite(text, subtext = '') {
    const canvas = document.createElement('canvas');
    const w = 340;
    const h = 94;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    const r = 18;
    ctx.fillStyle = 'rgba(20, 28, 25, 0.92)';
    ctx.beginPath();
    ctx.moveTo(r, 8);
    ctx.lineTo(w - r, 8);
    ctx.quadraticCurveTo(w - 8, 8, w - 8, r + 8);
    ctx.lineTo(w - 8, h - r - 8);
    ctx.quadraticCurveTo(w - 8, h - 8, w - r, h - 8);
    ctx.lineTo(r, h - 8);
    ctx.quadraticCurveTo(8, h - 8, 8, h - r - 8);
    ctx.lineTo(8, r + 8);
    ctx.quadraticCurveTo(8, 8, r, 8);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 30px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, subtext ? 36 : h / 2);

    if (subtext) {
      ctx.fillStyle = '#c5d6cd';
      ctx.font = '500 19px Inter, sans-serif';
      ctx.fillText(subtext, w / 2, 66);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const spriteMat = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(0.25, 0.069, 1);
    sprite.renderOrder = 999;
    return sprite;
  }

  _addDimensionSegment(p1, p2, tickDir, labelText, subText, labelOffset) {
    const lineGeo = new THREE.BufferGeometry().setFromPoints([p1, p2]);
    const line = new THREE.Line(lineGeo, this.lineMat);
    line.renderOrder = 998;
    this.root.add(line);

    const tickLen = 0.025;
    [p1, p2].forEach((pt) => {
      const a = pt.clone().addScaledVector(tickDir, -tickLen);
      const b = pt.clone().addScaledVector(tickDir, tickLen);
      const tGeo = new THREE.BufferGeometry().setFromPoints([a, b]);
      const tick = new THREE.Line(tGeo, this.lineMat);
      tick.renderOrder = 998;
      this.root.add(tick);
    });

    const mid = p1.clone().add(p2).multiplyScalar(0.5).add(labelOffset);
    const label = this._createLabelSprite(labelText, subText);
    label.position.copy(mid);
    this.root.add(label);
  }

  _clear() {
    while (this.root.children.length > 0) {
      const child = this.root.children[0];
      if (child.geometry) child.geometry.dispose();
      if (child.material && child.material.map) child.material.map.dispose();
      if (child.material && child.material !== this.lineMat) child.material.dispose();
      this.root.remove(child);
    }
  }

  _rebuild(hasBacksplash, widthId = '31', productId = 'everdale-vanity', hasTop = true) {
    this._clear();

    const widthOpt = getVariantById(widthId, productId) || WIDTH_OPTIONS[1];
    const isRoslin = productId === 'roslin-series';
    const wMm = !hasTop && isRoslin ? widthOpt.baseWidthMm : widthOpt.topWidthMm;
    const halfW = (wMm / 1000.0) / 2.0;
    const dMm = !hasTop && isRoslin ? widthOpt.bodyDepthMm : widthOpt.depthMm;
    const backZ = -0.2413;
    const frontZ = backZ + dMm / 1000.0;
    const topY = isRoslin ? (hasTop ? 0.889 : 0.864) : 0.8636;
    const bsTopY = topY + 0.1016;

    // 1. Overall Top / Cabinet Width
    this._addDimensionSegment(
      new THREE.Vector3(-halfW, 0.02, frontZ + 0.095),
      new THREE.Vector3(halfW, 0.02, frontZ + 0.095),
      new THREE.Vector3(0, 0, 1),
      isRoslin && !hasTop
        ? `${widthOpt.baseWidthIn}″ Cabinet`
        : `${widthOpt.topWidthIn}″ Top (${widthOpt.baseWidthIn}″ Base)`,
      `${wMm} mm overall`,
      new THREE.Vector3(0, 0.04, 0.02)
    );

    // 2. Overall Depth along right edge
    this._addDimensionSegment(
      new THREE.Vector3(halfW + 0.085, topY + 0.01, backZ),
      new THREE.Vector3(halfW + 0.085, topY + 0.01, frontZ),
      new THREE.Vector3(1, 0, 0),
      isRoslin ? `${!hasTop ? '21.73″' : '22″'} D` : '19″ D',
      `${dMm} mm`,
      new THREE.Vector3(0.08, 0.04, 0)
    );

    // 3. Vanity Height along left side
    this._addDimensionSegment(
      new THREE.Vector3(-halfW - 0.085, 0, frontZ),
      new THREE.Vector3(-halfW - 0.085, topY, frontZ),
      new THREE.Vector3(1, 0, 0),
      isRoslin ? (hasTop ? '35″ H (Top)' : '34.02″ H') : '34″ H',
      `${Math.round(topY * 1000 * 10) / 10} mm`,
      new THREE.Vector3(-0.08, 0, 0.02)
    );

    // 4. Backsplash Height callout (+4") when countertop + backsplash are active
    if (hasTop && hasBacksplash) {
      this._addDimensionSegment(
        new THREE.Vector3(-halfW - 0.085, topY, backZ + 0.01),
        new THREE.Vector3(-halfW - 0.085, bsTopY, backZ + 0.01),
        new THREE.Vector3(1, 0, 0),
        '+4″ BS',
        `${Math.round(bsTopY * 1000 * 10) / 10} mm`,
        new THREE.Vector3(-0.095, 0.02, 0.02)
      );
    }

    this._lastKey = `${productId}_${widthId}_${hasBacksplash}_${hasTop}`;
  }

  update(config) {
    this.root.visible = Boolean(config.showDimensions);
    const hasBs = config.backsplash === 'included';
    const hasTop = config.countertop !== 'none';
    const widthId = config.width || '31';
    const productId = config.product || 'everdale-vanity';
    const key = `${productId}_${widthId}_${hasBs}_${hasTop}`;
    if (this._lastKey !== key) {
      this._rebuild(hasBs, widthId, productId, hasTop);
    }
  }

  dispose() {
    this._clear();
    this.lineMat.dispose();
  }
}
