// Project radiance sampled in Cycles onto the *same* cabinet, room and props.
// Both cameras are fixed in world space. The user's camera is independent.
// Depth tests keep foreground colors off surfaces hidden behind the product.
import * as T from 'three';
import paths from './paths.json';
import { url } from './geometry';

export async function loadSet(id, mode, signal) {
  const path = id + '-' + mode + '-';
  const requests = ['00', '60'].map(async (frame) => {
    const response = await fetch(url(path + frame + '.webp'), { signal });
    if (!response.ok) throw Error('Missing room view');
    return response.blob();
  });
  const packed = await Promise.all([
    fetch(url(id.split('-')[0] + '-decor.bin'), { signal }).then(
      async (response) => {
        if (!response.ok) throw Error('Missing room dressing');
        return new Response(
          response.body.pipeThrough(new DecompressionStream('gzip')),
        ).arrayBuffer();
      },
    ),
    ...requests,
  ]);
  const group = new T.Group();
  const bytes = packed.shift();
  const n = new DataView(bytes).getUint32(0, true);
  const desc = JSON.parse(
    new TextDecoder().decode(new Uint8Array(bytes, 4, n)),
  );
  let at = 4 + n + (n % 2);
  for (const [name, art, color, roughness, metalness, nv, nt] of desc) {
    const geom = new T.BufferGeometry();
    const coords = Float32Array.from(
      new Int16Array(bytes, at, nv * 3),
      (x) => x * 0.001,
    );
    at += 6 * nv;
    geom.setAttribute('position', new T.BufferAttribute(coords, 3));
    geom.setIndex(new T.BufferAttribute(new Uint16Array(bytes, at, nt * 3), 1));
    at += 6 * nt;
    geom.computeVertexNormals();
    if (art && mode === 'complete') {
      geom.dispose();
      continue;
    }
    const mat = new T.MeshStandardMaterial({
      color: new T.Color(...color),
      roughness,
      metalness,
      side: T.DoubleSide,
      name: 'Atelier ' + name,
    });
    if (name === 'Contour') mat.emissive.setHex(0xffcc7b);
    const mesh = new T.Mesh(geom, mat);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  const maps = await Promise.all(
    packed.map(async (blob) => {
      const img = await createImageBitmap(blob, {
        imageOrientation: 'flipY',
        colorSpaceConversion: 'none',
      });
      const texture = new T.Texture(img);
      texture.flipY = false;
      texture.generateMipmaps = true;
      texture.minFilter = T.LinearMipmapLinearFilter;
      texture.needsUpdate = true;
      return texture;
    }),
  );
  return {
    group,
    maps,
    dispose() {
      for (const map of maps) {
        map.image.close();
        map.dispose();
      }
    },
  };
}

// The original Blender world becomes y-up when imported by GLTFLoader.
export function cameraAt(mode, index, offset) {
  const [angle, tilt, r, z] = paths[mode][index];
  const target = new T.Vector3(0, z, -0.246).add(offset);
  const camera = new T.PerspectiveCamera(32, 16 / 9, 0.2, 32);
  camera.position
    .setFromSphericalCoords(r, Math.PI / 2 - tilt, angle)
    .add(target);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  return camera;
}

const vertexShader = `
  uniform mat4 viewA,viewB;
  varying vec4 projectedA,projectedB;
  varying vec3 n,roomPosition;
  void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    projectedA=viewA*p;projectedB=viewB*p;
    roomPosition=p.xyz;
    n=mat3(modelMatrix)*normal;
    gl_Position=projectionMatrix*viewMatrix*p;
  }`;
const fragmentShader = `
  uniform sampler2D plateA,plateB,depthA,depthB;
  uniform float blend;
  uniform float architectural;
  uniform float retail;
  uniform vec3 base;
  varying vec3 n,roomPosition;
  varying vec4 projectedA,projectedB;
  float visibility(vec4 p,sampler2D depth,vec2 uv){
    float sampled=texture2D(depth,uv).r;
    float z=6.4/(32.-31.8*sampled);
    vec2 border=min(uv,1.-uv);
    float inside=smoothstep(-.115,.022,min(border.x,border.y));
    float depthMatch=1.-smoothstep(.013,.035,p.w-z);
    return inside*mix(1.,depthMatch,smoothstep(-.013,.004,min(border.x,border.y)));
  }
  void main(){
    vec2 a=.5+.5*projectedA.xy/projectedA.w;
    vec2 b=.5+.5*projectedB.xy/projectedB.w;
    float va=visibility(projectedA,depthA,a);
    float vb=visibility(projectedB,depthB,b);
    float nativeEdgeA=smoothstep(-.136,.02,min(min(a.x,a.y),min(1.-a.x,1.-a.y)));
    float nativeEdgeB=smoothstep(-.136,.02,min(min(b.x,b.y),min(1.-b.x,1.-b.y)));
    va=mix(va,nativeEdgeA,1.-smoothstep(.00001,.003,blend));
    vb=mix(vb,nativeEdgeB,smoothstep(.997,1.,blend));
    float wa=(1.-blend)*va, wb=blend*vb;
    float sum=wa+wb;
    vec3 A=texture2D(plateA,a).rgb, B=texture2D(plateB,b).rgb;
    vec3 projected=(A*wa+B*wb)/max(sum,.00001);
    float intensity=.86+.17*dot(normalize(n),normalize(vec3(-1.,.73,.59)));
    vec3 fallback=base*intensity;
    float boundary=mix(nativeEdgeA,nativeEdgeB,blend);
    vec3 spill=mix(A,B,blend);
    vec3 edgeColor=mix(spill,vec3(.729,.678,.615),smoothstep(.0,.13,1.-boundary)*.53);
    fallback=mix(fallback,edgeColor,architectural*(1.-smoothstep(.63,.975,boundary)));
    // Use the opposing camera only where it really saw this point.
    if(sum<.001 && va+vb>.01)projected=(A*va+B*vb)/(va+vb);
    float distanceFromPlate=length(max(abs(mix(a,b,blend)-.5)-.5,vec2(0.)));
    float cover=smoothstep(0.,.14,va+vb);
    if(architectural>.5)cover*=1.-smoothstep(0.,.066,distanceFromPlate);
    vec3 finalLight=mix(fallback,projected,cover);
    // Outside both camera frustums show a continuous floor in world units.
    // Extending the last texel would streak the runner on portrait screens.
    vec2 stone=roomPosition.xz;
    float lower=1.-smoothstep(-.068,.007,mix(a.y,b.y,blend));
    if(lower>.0 && architectural>.5 && roomPosition.y<-.32) {
      vec2 tile=abs(fract(stone/1.22+.5)-.5);
      float line=1.-smoothstep(.0005,.0025,min(tile.x,tile.y));
      float grain=.005*sin(stone.x*15.+sin(stone.y*29.))+.01*sin(stone.x*6.24+stone.y*4.1);
      float light=.92+.08*cos(stone.x*1.51-.6*stone.y);
      finalLight=mix(finalLight,vec3(.758,.704,.644)*light+grain-line*.042,lower);
    }
    if(retail>.5 && abs(n.x)>.89){
      float grain=sin(roomPosition.z*631.+.95*sin(5.*roomPosition.y))*.009+sin(roomPosition.z*1220.+1.1*sin(3.*roomPosition.y))*.008;
      vec3 side=base*vec3(.902,.872,.855)*(.86+.14*smoothstep(-.41,.19,roomPosition.y));
      if(base.r>base.b+.1)side+=grain;
      finalLight=mix(finalLight,side,.82*smoothstep(.89,.994,abs(n.x)));
    }
    gl_FragColor=vec4(finalLight,1.);
  }`;

export function captureSet({
  renderer,
  scene,
  root,
  room,
  mode,
  set,
  options,
}) {
  const data = [];
  const depthPass = new T.MeshDepthMaterial({ side: T.DoubleSide });
  const original = renderer.getRenderTarget();
  const oldOverride = scene.overrideMaterial;
  const oldShadows = renderer.shadowMap.enabled;
  const oldBackground = scene.background;
  renderer.shadowMap.enabled = false;
  scene.overrideMaterial = depthPass;
  scene.background = null;
  const views = [];
  try {
    for (const index of [0, 60]) {
      const cam = cameraAt(mode, index, root.position);
      const w = set.maps[0].image.width,
        h = set.maps[0].image.height;
      const target = new T.WebGLRenderTarget(w, h, {
        depthTexture: new T.DepthTexture(w, h, T.UnsignedIntType),
      });
      const matrix = cam.projectionMatrix
        .clone()
        .multiply(cam.matrixWorldInverse);
      views.push({ target, matrix });
      renderer.setRenderTarget(target);
      renderer.render(scene, cam);
    }
  } finally {
    renderer.setRenderTarget(original);
    renderer.shadowMap.enabled = oldShadows;
    scene.overrideMaterial = oldOverride;
    scene.background = oldBackground;
    depthPass.dispose();
  }
  const uniforms = {
    viewA: { value: views[0].matrix },
    viewB: { value: views[1].matrix },
    plateA: { value: set.maps[0] },
    plateB: { value: set.maps[1] },
    depthA: { value: views[0].target.depthTexture },
    depthB: { value: views[1].target.depthTexture },
    blend: { value: 0 },
  };
  const materials = new Map();
  function collect(parent, key) {
    parent.traverseVisible((mesh) => {
      if (!mesh.isMesh || !mesh.material?.color) return;
      const original = mesh.material;
      if (!materials.has(original)) {
        const base = original.color.clone().convertLinearToSRGB();
        if (original.map && original.name.startsWith('Oak'))
          base.setRGB(0.78, 0.62, 0.47);
        const mat = new T.ShaderMaterial({
          uniforms: {
            ...uniforms,
            base: { value: base },
            retail: {
              value: mode !== 'complete' && !set.group.visible ? 1 : 0,
            },
            architectural: {
              value:
                /Plaster|Limestone|Mortar|trim|Sea glass|Inlay|Smoked oak|Limewash/.test(
                  original.name,
                )
                  ? 1
                  : 0,
            },
          },
          vertexShader,
          fragmentShader,
          side: original.side,
          toneMapped: false,
        });
        materials.set(original, mat);
      }
      let layer = key;
      if (layer === 'room') {
        for (let p = mesh; p && p !== parent; p = p.parent) {
          if (/^ENV_(Basin|Stone|Soap|Vase|Tray)/.test(p.name)) layer = 'top';
          if (p === set.group) layer = 'decor';
        }
      }
      data.push([mesh, materials.get(original), layer, original]);
    });
  }
  collect(root, 'cabinet');
  collect(room, 'room');
  let changed = [];
  return {
    before(angle) {
      const live = options();
      const p = T.MathUtils.clamp(1 + angle / 0.39, 0, 1);
      uniforms.blend.value = p * p * (3 - 2 * p);
      if (!live.isolated) {
        for (const row of data) {
          const [mesh, mat, key] = row;
          if (live[key] || !mesh.visible) continue;
          mesh.material = mat;
          changed.push(row);
        }
      }
      return !live.isolated && !live.cabinet && !live.room && !live.top;
    },
    after() {
      for (const [mesh, , , original] of changed) mesh.material = original;
      changed.length = 0;
    },
    dispose() {
      for (const mat of materials.values()) mat.dispose();
      for (const { target } of views) target.dispose();
      set.dispose();
    },
  };
}
