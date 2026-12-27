import * as T from 'three';
import { image } from '../design';
export async function backdrops() {
  const atlas = await new T.TextureLoader().loadAsync(
    image('04b77a64d9a41e0a'),
  );
  atlas.colorSpace = T.SRGBColorSpace;
  atlas.anisotropy = 4;
  atlas.repeat.set(0.47, 0.47);
  const panel = new T.Mesh(
    new T.PlaneGeometry(1.846, 1.936),
    new T.MeshStandardMaterial({ map: atlas, roughness: 0.47 }),
  );
  panel.position.set(0, 1.862, -0.522);
  panel.receiveShadow = true;
  panel.visible = false;
  return {
    group: panel,
    setSurface(i) {
      panel.visible = i !== 4;
      atlas.offset.set((i % 2) * 0.5 + 0.015, i < 2 ? 0.515 : 0.015);
    },
  };
}

// The room GLBs end just outside the head-on view. Side walls close the
// visible edges when the lens is offset or the visitor orbits on a wide screen.
// Front faces point inward, so orbiting outside never blocks the product.
export function encloseRoom(bath) {
  const architecture = bath.getObjectByName('ENV_Architecture');
  let plaster, stone;
  architecture.traverse((o) => {
    if (!o.isMesh) return;
    if (o.material.name.startsWith('Plaster')) plaster = o.material;
    if (o.material.name.startsWith('Limestone')) stone = o.material;
  });
  if (!plaster || !stone) return;
  const sideMaterial = plaster.clone();
  sideMaterial.side = T.FrontSide;
  function plane(m, w, h, x, y, z, rx, ry) {
    const face = new T.Mesh(new T.PlaneGeometry(w, h), m);
    face.position.set(x, y, z);
    face.rotation.set(rx, ry, 0);
    face.receiveShadow = true;
    bath.add(face);
  }
  for (const dir of [-1, 1]) {
    plane(
      sideMaterial,
      18,
      3.05,
      dir * 2.497,
      1.5,
      8.38,
      0,
      (-dir * Math.PI) / 2,
    );
    const base = stone.clone();
    base.side = T.FrontSide;
    plane(base, 18, 0.088, dir * 2.49, 0.043, 8.38, 0, (-dir * Math.PI) / 2);
  }
  plane(sideMaterial, 5.05, 18, 0, 2.925, 8.38, Math.PI / 2, 0);
  const extension = stone.clone();
  extension.side = T.FrontSide;
  plane(extension, 5.05, 18, 0, -0.001, 8.38, -Math.PI / 2, 0);
}
