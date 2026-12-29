import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { collectionsFor } from '../catalog';
import { models } from '../design';
import { url } from './geometry';
import { spacing, plan } from './aisle';

// Closed display meshes are extracted directly from each Blender master.
// Door and drawer mechanisms are needed only at the current station.
async function inventory(signal) {
  const res = await fetch(url('bays.bin'), { signal });
  if (!res.ok) throw Error('Display mesh library unavailable');
  const buf = await new Response(
    res.body.pipeThrough(new DecompressionStream('gzip')),
  ).arrayBuffer();
  const n = new DataView(buf).getUint32(0, true);
  const table = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  let at = 4 + n + (n % 2);
  const parts = {};
  for (const [key, meshes] of Object.entries(table)) {
    parts[key] = meshes.map(([nv, ni]) => {
      const data = new Int16Array(buf, at, nv * 4);
      at += nv * 8;
      const indices = new Uint16Array(buf, at, ni);
      at += ni * 2;
      const g = new T.BufferGeometry(),
        pos = new Float32Array(nv * 3),
        mat = new Float32Array(nv);
      for (let i = 0; i < nv; i++) {
        for (let j = 0; j < 3; j++) pos[i * 3 + j] = data[i * 4 + j] * 0.001;
        mat[i] = data[i * 4 + 3];
      }
      g.setAttribute('position', new T.BufferAttribute(pos, 3));
      g.setAttribute('finishId', new T.BufferAttribute(mat, 1));
      g.setIndex(new T.BufferAttribute(indices, 1));
      g.computeVertexNormals();
      return g;
    });
  }
  return parts;
}

// A fixed canopy of leaves breaks up the sunlight coming through the glazing.
// Shadows and veins use room coordinates, never screen pixels.
function sunlight() {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 768;
  const ctx = tile.getContext('2d');
  let seed = 2221;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const pixels = ctx.createImageData(768, 768);
  for (let i = 0; i < pixels.data.length; i += 4) {
    pixels.data.set([255, random() * 255, random() * 255, 255], i);
  }
  ctx.putImageData(pixels, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = 'rgb(5,255,255)';
  for (let i = 0; i < 83; i++) {
    let x = random() * 768,
      y = random() * 768;
    ctx.globalAlpha = 0.58 + random() * 0.37;
    for (let j = 0; j < 81; j++) {
      let a = random() * 6.28,
        r = random() * 69;
      const u = x + r * Math.cos(a),
        v = y + r * Math.sin(a);
      ctx.beginPath();
      ctx.ellipse(
        u,
        v,
        4 + random() * 13,
        2 + random() * 4,
        random() * 3.14,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }
  ctx.restore();
  const tex = new T.CanvasTexture(tile);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  return tex;
}
const shaderBase = `
uniform sampler2D grainMap;
varying vec3 point;
float noiseAt(vec2 q){return texture2D(grainMap,q/768.).g-.5;}
float stone(vec2 q){
  float cloudy=noiseAt(q*3.)*.034+noiseAt(q*10.)*.032+noiseAt(q*28.)*.021+noiseAt(q*161.)*.038+noiseAt(q*590.)*.062;
  float vein=abs(sin(q.y*3.5+q.x*1.66+cloudy*11.+noiseAt(q*2.)*.7));
  return cloudy-.023*(1.-smoothstep(0.,.15,vein));
}
float sunlight(vec3 w){
  vec2 q=vec2(w.x+.69*w.z,w.y-.493*w.z);
  float bars=abs(fract((q.x-.25)/1.07)-.5);
  float light=smoothstep(.015,.055,bars)*(1.-smoothstep(.91,1.12,q.y))*(1.-smoothstep(.46,.517,q.y)+smoothstep(.54,.61,q.y));
  vec2 uv=q*vec2(.213,.428)+vec2(.18,.51);
  float leaves=texture2D(grainMap,uv,1.16).r;
  return light*mix(.06,1.,leaves);
}
float plank(vec2 p){
  float curl=noiseAt(p*vec2(7.,2.));
  p.x+=.0062*curl;
  return noiseAt(p*vec2(588.,8.))*.082+noiseAt(p*vec2(110.,2.))*.064+noiseAt(p*vec2(1829.,50.))*.095;
}
`;
const vs = `
varying vec3 point;
void main(){
 point=position;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const finish = `
  gl_FragColor=vec4(col,1.);
}`;
function wallMaterial(noise, combo) {
  return new T.ShaderMaterial({
    uniforms: {
      grainMap: { value: noise },
      combo: { value: combo ? 1 : 0 },
      backdrop: { value: 4 },
      slot: { value: 0 },
      width: { value: 0.76 },
    },
    vertexShader: vs,
    fragmentShader:
      shaderBase +
      `
    uniform float combo,backdrop,slot,width;
    void main(){
      float h=point.y;
      float x=point.x;
      float lx=abs(x-slot);
      vec2 q=vec2(x,h);
      float gloss=plank(q);
      float rib=fract(x/.047);
      float top=combo>.5?1.96:2.59;
      float halfWidth=combo>.5?.854:.812;
      float edge=min(halfWidth-lx,top-h);
      float screen=smoothstep(.10,.19,rib)*(1.-smoothstep(.86,.96,rib));
      vec3 col=mix(vec3(.177,.097,.057),vec3(.524,.33,.189)+gloss+noiseAt(vec2(floor(x/.045),12.))*.083,screen);
      col+=vec3(.148,.112,.075)*smoothstep(.17,.2,rib)*(1.-smoothstep(.18,.253,rib));
      col*=.81+.18*smoothstep(0.,.75,h);
      vec3 halo=vec3(1.,.72,.376);
      col+=halo*.30*exp(-abs(edge)*36.);
      if(edge>0.){
        vec3 stoneBase=vec3(.789,.673,.548)+stone(q);
        if(backdrop<.5) {
          float line=abs(fract(x/.063)-.5);
          stoneBase=vec3(.595,.627,.491)+stone(q)*.55+noiseAt(vec2(floor(x/.063),3.))*.106;
          stoneBase+=smoothstep(.39,.468,line)*.084-smoothstep(.458,.5,line)*.18;
        }else if(backdrop<1.5){
          stoneBase=vec3(.871,.847,.792)+stone(q)*1.69;
        }else if(backdrop<2.5){
          stoneBase=vec3(.56,.36,.22)+gloss+noiseAt(vec2(floor(x/.15),.1))*.076;
        }
        float fade=smoothstep(.0,.53,h);
        float behind=length(max(vec2(lx-width*.5,h-.84),0.));
        float shadow=.54+.46*smoothstep(0.,.21,behind);
        float edgeShade=.75+.25*smoothstep(.0,.052,edge);
        col=stoneBase*(.82+.16*fade)*shadow*edgeShade;
        col+=halo*(.29*exp(-edge*10.)+.548*exp(-edge*81.)+.18*exp(-(top-h)*3.9));
        col*=.85+.15*smoothstep(0.,.113,h);
      }
      col+=sunlight(point)*vec3(.32,.289,.218)*smoothstep(-.02,.39,h-.57+lx*.9);
      col+=.041*exp(-pow(lx*2.1,2.));
    ` +
      finish,
    side: T.DoubleSide,
    toneMapped: false,
  });
}

const floorShader = {
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    grainMap: { value: null },
    spans: { value: [] },
  },
  vertexShader: `varying vec4 projected; varying vec3 point;uniform mat4 textureMatrix;
  void main(){
    projected=textureMatrix*vec4(position,1.);
    point=vec3(position.x,0.,-position.y);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,
  fragmentShader:
    shaderBase +
    `
  varying vec4 projected;
  uniform sampler2D tDiffuse;
  uniform vec2 spans[6];
  void main(){
    vec2 q=point.xz;
    vec2 tile=abs(fract(q/1.12+.5)-.5);
    float seam=1.-smoothstep(.0005,.0021,min(tile.x,tile.y));
    vec2 uv=projected.xy/projected.w;
    vec2 offset=vec2(.002,.006)*(.72+clamp(q.y,0.,3.)*.55);
    vec3 ref=texture2D(tDiffuse,uv).rgb*.26;
    ref+=texture2D(tDiffuse,uv+offset).rgb*.19+texture2D(tDiffuse,uv-offset).rgb*.19;
    ref+=texture2D(tDiffuse,uv+offset.yx).rgb*.18+texture2D(tDiffuse,uv-offset.yx).rgb*.18;
    vec3 col=vec3(.689,.586,.483)+stone(q*vec2(.82,1.32))+.044*noiseAt(floor(q/1.12+.5));
    col=mix(col,ref,.32);
    col*=.69+.31*smoothstep(-.54,-.12,point.z);
    float shade=1.;
    for(int i=0;i<6;i++){
      float x=abs(q.x-spans[i].x),r=spans[i].y;
      float d=length(max(vec2(x-r,abs(q.y+.261)-.267),0.));
      float feet=length(vec2(x-r+.048,abs(q.y+.261)-.213));
      shade*=.36+.64*smoothstep(.0,.284,d+.038);
      shade*=.35+.65*smoothstep(.0,.108,feet);
    }
    col+=sunlight(point)*vec3(.357,.329,.24);
    col*=shade;
    col-=.084*seam;
  ` +
    finish,
};

function closedMaterial(grainMap, body, combo) {
  return new T.ShaderMaterial({
    uniforms: {
      front: { value: grainMap },
        lens: { value: 0 },
      hasMap: { value: 0 },
      distanceZ: { value: combo ? 4.43 : 4.25 },
      eyeY: { value: combo ? 0.776 : 0.694 },
      grainMap: { value: grainMap },
      body: { value: new T.Color(body).convertLinearToSRGB() },
    },
    vertexShader: `attribute float finishId;varying float k;varying vec3 point,n;
      void main(){k=finishId;point=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:
      shaderBase +
      `
      varying float k; varying vec3 n; uniform vec3 body;
      uniform float lens; uniform sampler2D front;uniform float hasMap,distanceZ,eyeY;
      void main(){
        vec3 N=normalize(n);float h=point.y;
        vec3 col=body;
        if(k<.5)col+=plank(vec2(point.x+point.z,h))*.93;
        if(k>1.5)col=vec3(.953,.92,.876);
        float shade=.72+.21*N.z+.16*N.y+.092*N.x;
        col*=shade*(.62+.38*smoothstep(-.5,.01,point.z)+.24*abs(N.x))*(.79+.21*smoothstep(.0,.27,h));
        if(k>1.5 && k<2.5)col=vec3(.81,.585,.344)*(.69+.31*N.y)+.29*pow(abs(N.y),4.);
        if(k>3.5)col*=1.22;
        vec2 uv=.5+vec2(point.x*.5625,point.y-eyeY)/((distanceZ-.246-point.z)*.57349077);
        vec3 baked=texture2D(front,uv,lens*1.9).rgb;
        float weight=smoothstep(.41,.92,N.z)*smoothstep(-.052,-.025,point.z);
        if(k>3.5)weight=smoothstep(.18,.86,N.z);
        col=mix(col,baked,weight*hasMap);
        if(k<1.5 && point.z<-.05)col*=.93+.07*smoothstep(.03,.50,h);
        col=mix(col,vec3(.97,.88,.74),lens*.095);
      ` +
      finish,
    side: T.DoubleSide,
    toneMapped: false,
  });
}
function solids(parent, rects, color) {
  const boxes = rects.map(([x, y, z, w, h, d]) =>
    new T.BoxGeometry(w, h, d).translate(x, y, z),
  );
  const geo = mergeGeometries(boxes);
  boxes.forEach((g) => g.dispose());
  const m = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({ color, toneMapped: false }),
  );
  parent.add(m);
  return m;
}

function tree(parent, x, z, scale, seed) {
  const crown = new T.Group();
  parent.add(crown);
  crown.position.set(x, 0, z);
  crown.scale.setScalar(scale);
  const r = () => (seed = Math.imul(48271, seed) >>> 0) / 4294967296;
  const verts = [],
    colors = [];
  const v3 = (...a) => new T.Vector3(...a);
  const triangle = (a, b, c, v) => {
    verts.push(...a.toArray(), ...b.toArray(), ...c.toArray());
    for (let i = 0; i < 3; i++) colors.push(...v);
  };
  function stem(a, b, radius) {
    const v = b.clone().sub(a).normalize(),
      u = v3(1, 0, 0).cross(v).normalize(),
      w = u.clone().cross(v);
    for (let n = 0; n < 6; n++) {
      const radial = (i) =>
        u
          .clone()
          .multiplyScalar(Math.cos(i * 1.0472) * radius)
          .addScaledVector(w, Math.sin(i * 1.0472) * radius);
      const aa = radial(n),
        bb = radial(n + 1);
      const A = a.clone().add(aa),
        B = a.clone().add(bb),
        C = b.clone().addScaledVector(bb, 0.63),
        D = b.clone().addScaledVector(aa, 0.63);
      const color = [0.124 + 0.06 * r(), 0.064, 0.021];
      triangle(A, B, C, color);
      triangle(A, C, D, color);
    }
  }
  const root = v3(0.02, 0.33, 0),
    mid = v3(-0.086, 0.903, 0.032),
    fork = v3(0.012, 1.36, 0);
  stem(root, mid, 0.051);
  stem(mid, fork, 0.039);
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4,
      d = 0.24 + r() * 0.56;
    const end = v3(Math.cos(a) * d, 1.62 + r() * 0.99, Math.sin(a) * d),
      base = i % 4 ? fork : mid;
    const elbow = base.clone().lerp(end, 0.55);
    elbow.x += r() * 0.2;
    stem(base, elbow, 0.015);
    stem(elbow, end, 0.008);
    for (let j = 0; j < 6; j++) {
      const t = end.clone().lerp(elbow, r() * 0.56),
        tip = t
          .clone()
          .add(v3(r() * 0.44 - 0.22, r() * 0.27, r() * 0.44 - 0.22));
      stem(t, tip, 0.0027);
      for (let k = 0; k < 13; k++) {
        const q = t.clone().lerp(tip, r()),
          l = v3(r() * 0.16 - 0.08, r() * 0.13 - 0.02, r() * 0.16 - 0.08);
        const f = v3(-l.y, l.x, l.z * 0.45).multiplyScalar(0.24);
        const m = q.clone().addScaledVector(l, 0.45);
        const g = 0.023 + r() * 0.215 + (tip.y - 1.8) * 0.125;
        const leaf = [
          Math.max(0.038, g * 0.82),
          Math.max(0.047, g * 0.98),
          0.012 + g * 0.16,
        ];
        triangle(q, m.clone().add(f), q.clone().add(l), leaf);
        triangle(q, m.clone().sub(f), q.clone().add(l), leaf);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  crown.add(
    new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        toneMapped: false,
      }),
    ),
  );
  const shape = [
    [0.015, 0],
    [0.163, 0],
    [0.22, 0.067],
    [0.28, 0.28],
    [0.274, 0.42],
    [0.24, 0.465],
    [0.21, 0.465],
    [0.21, 0.39],
    [0.001, 0.395],
  ];
  crown.add(
    new T.Mesh(
      new T.LatheGeometry(
        shape.map(([r, h]) => new T.Vector2(r, h)),
        40,
      ),
      new T.MeshStandardMaterial({ color: 0xc9ad86, roughness: 0.72 }),
    ),
  );
  return crown;
}

export async function createShop(mode, signal, software) {
  const groups = collectionsFor(models, mode),
    combo = mode === 'combo';
  const meshes = await inventory(signal);
  if (signal.aborted) {
    Object.values(meshes)
      .flat()
      .forEach((m) => m.dispose());
    return;
  }
  const noise = sunlight(),
    hall = new T.Group();
  hall.name = 'Vanity Store';
  const plaster = new T.Mesh(
    new T.PlaneGeometry(24, 3.1),
    new T.MeshBasicMaterial({ color: 0x694427 }),
  );
  plaster.position.set(5, 1.45, -0.635);
  hall.add(plaster);
  const overhead = new T.Group();
  hall.add(overhead);
  const floor = new Reflector(new T.PlaneGeometry(34, 28), {
    textureWidth: software ? 316 : 594,
    textureHeight: software ? 190 : 334,
    multisample: 0,
    shader: floorShader,
  });
  const target = floor.getRenderTarget();
  target.texture.type = T.UnsignedByteType;
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.001;
  floor.material.uniforms.grainMap.value = noise;
  floor.material.uniforms.spans.value = groups.map(
    (g, i) => new T.Vector2(spacing * i, 0.38),
  );
  floor.renderOrder = 2;
  hall.add(floor);
  const windows = new T.Group();
  hall.add(windows);
  const left = new T.Group(),
    right = new T.Group();
  hall.add(left, right);
  const rails = [],
    inlay = [],
    fins = [],
    light = [],
    walnut = [];
  const start = -5.65,
    end = spacing * 5 + 5.65;
  const tracks = [], spots = [];
  // Continuous glazed facade, a track with individual spot heads and slatted end walls.
  for (const x of [start, end]) {
    walnut.push([x, 1.4, 1.56, 0.13, 2.8, 5.1]);
    for (let i = 0; i < 86; i++)
      fins.push([
        x + (x < 0 ? 0.09 : -0.09),
        1.4,
        i * 0.055 - 0.6,
        0.056,
        2.8,
        0.037,
      ]);
  }
  for (let i = -5; i < 16; i++) {
    const x = i * 1.07;
    rails.push(
      [x, 1.4, 3.53, 0.045, 2.8, 0.056],
      [x, 2.21, 3.53, 1.075, 0.031, 0.06],
    );
    tracks.push([x, 2.684, 1.18, 0.075, 0.18, 0.086]);
    spots.push([x, 2.592, 1.18, 0.069, 0.008, 0.078]);
  }
  rails.push([5, 0.032, 3.53, 23, 0.066, 0.071]);
  tracks.push([5, 2.78, 1.18, 23, 0.052, 0.048]);
  solids(windows, rails, 0x362c24);
  solids(overhead, tracks, 0x362c24);
  solids(overhead, spots, 0xffedbe);
  for (const [side, i] of [
    [left, 0],
    [right, 1],
  ]) {
    solids(side, fins.slice(i * 86, (i + 1) * 86), 0x85593b);
    solids(side, [walnut[i]], 0x4a281a);
  }
  solids(overhead, [[5, 2.838, 1.53, 23, 0.075, 4.32]], 0xe4d2b8);
  solids(windows, [[5, 1.52, 5.2, 26, 4.3, 0.1]], 0xfffae2);
  solids(windows, [[5, 0.42, 4.5, 26, 0.89, 0.1]], 0xb2bb89);
  for (let i = -2; i < 8; i++) {
    if (i >= 0 && i < 6) continue;
    for (let j = -21; j < 22; j++)
      walnut.push([i * spacing + j * 0.049, 1.4, -0.562, 0.042, 2.79, 0.035]);
  }
  solids(hall, walnut.slice(2), 0x895c3e);
  for (const x of [-0.14, 3.92, 8.2, 11.93])
    tree(windows, x, 3.08, 1, Math.round(x * 102) + 1200);
  for (let i = 0; i < 9; i++)
    tree(windows, i * 2.39 - 4.26, 4.64, 1.34, 5382 + i);
  const palette = {
    Hampton: 0xe9b37f,
    Cambridge: 0xdeb180,
    Craye: 0x385267,
    Cottage: 0x73a4aa,
    Stafford: 0xab9d8e,
    Hamlet: 0x37312f,
  };
  const display = new T.Group();
  hall.add(display);
  const bays = groups.map(({ collection, variants }, i) => {
    const x = i * spacing,
      front = combo ? 1.96 : 2.59,
      half = combo ? 0.854 : 0.812;
    const backdrop = wallMaterial(noise, combo);
    backdrop.uniforms.slot.value = x;
    const face = new T.Mesh(
      new T.PlaneGeometry(spacing + 0.001, 2.83).translate(x, 1.406, -0.551),
      backdrop,
    );
    hall.add(face);
    for (const sign of [-1, 1]) {
      const edge = x + sign * half;
      inlay.push([edge, front / 2, -0.531, 0.015, front, 0.041]);
      light.push([edge - sign * 0.012, front / 2, -0.52, 0.008, front, 0.012]);
      for (let j = 0; j < 4; j++)
        fins.push([
          x + sign * (0.89 + j * 0.047),
          1.399,
          -0.559,
          0.023,
          2.8,
          0.022,
        ]);
    }
    inlay.push([x, front, -0.516, half * 2, 0.028, 0.066]);
    light.push([x, front - 0.021, -0.516, half * 2, 0.013, 0.012]);
    const pieces = new T.Group();
    pieces.position.x = x;
    display.add(pieces);
    const material = closedMaterial(noise, palette[collection], combo);
    const body = new T.Mesh(meshes[variants[0].id][0], material),
      top = new T.Mesh(meshes[variants[0].id][1], material);
    pieces.add(body, top);
    top.visible = combo;
    let accent;
    if (combo) accent = tree(hall, x - 0.624, -0.24, 0.236, 709 + i);
    return {
      collection,
      variants,
      face,
      pieces,
      body,
      top,
      material,
      accent,
      x,
    };
  });
  solids(hall, inlay, 0xbb884b);
  solids(hall, light, 0xffedbe);
  solids(hall, fins.slice(172), 0x573823);
  const cache = new Map();
  const preview = new T.TextureLoader();
  function front(id) {
    if (!cache.has(id)) {
      cache.set(
        id,
        preview
          .loadAsync(url(id + '-' + mode + '-60.webp'))
          .then((t) => {
            if (signal.aborted) {
              t.dispose();
              return null;
            }
            return t;
          })
          .catch(() => null),
      );
    }
    return cache.get(id);
  }
  const saved = new Map(),
    surfaces = new Map();
  const positions = bays.map(() => new T.Box3());
  let active = -1,
    layout;
  return {
    hall,
    groups,
    get active() {
      return active;
    },
    get layout() {
      return layout;
    },
    async select(row, offset, mood) {
      const idx = groups.findIndex((g) => g.collection === row.collection);
      const dx = (idx - active) * spacing;
      active = idx;
      layout = plan(groups, idx, mode);
      hall.position.copy(offset);
      hall.position.x -= idx * spacing;
      saved.set(idx, row);
      surfaces.set(idx, Number(mood));
      await Promise.all(
        bays.map(async (b, i) => {
          const visible = i >= layout.start && i < layout.start + layout.count;
          const m = saved.get(i) || b.variants[0];
          const half = m.width_in * 0.0127;
          b.model = m;
          b.body.geometry = meshes[m.id][0];
          b.top.geometry = meshes[m.id][1];
          b.pieces.visible = visible && i !== idx;
          b.face.material.uniforms.width.value = 2 * half;
          floor.material.uniforms.spans.value[i].set(b.x, visible ? half : -12);
          if (b.accent) {
            b.accent.visible = visible;
            b.accent.position.x =
              b.x - (half + 0.197) * (layout.facing < 0 ? 1 : -1);
          }
          b.face.material.uniforms.backdrop.value =
            combo && visible
              ? surfaces.get(i) < 4
                ? surfaces.get(i)
                : [0, 1, 3, 2, 0, 1][i]
              : 4;
          const box = positions[i];
          box.min.set(b.x - half, 0, -0.535);
          box.max.set(b.x + half, combo ? 1.05 : 0.866, 0.045);
          box.translate(hall.position);
          if (visible) {
            const tex = await front(m.id);
            if (b.model === m && tex) {
              b.material.uniforms.front.value = tex;
              b.material.uniforms.hasMap.value = 1;
            }
          }
        }),
      );
      return dx;
    },
    faceCamera(cam,lens=0) {
      // Focus on the active bay, then pull focus as the camera travels.
      const focus=cam.position.distanceTo(new T.Vector3(0,.35,0));
      for(const b of bays){
        const depth=Math.hypot(b.x+hall.position.x-cam.position.x,cam.position.y-.35,cam.position.z);
        b.material.uniforms.lens.value=lens*T.MathUtils.smoothstep(Math.abs(depth-focus),.35,3.5);
      }
      const x = cam.position.x - hall.position.x;
      left.visible = x > start + 0.23;
      right.visible = x < end - 0.23;
      // Cut away the roof before the eye crosses the lowest pendant.
      overhead.visible = cam.position.y - hall.position.y < 2.55;
      windows.visible = cam.position.z - hall.position.z < 2.92;
    },
    setMood(mood) {
      if (active < 0) return;
      surfaces.set(active, Number(mood));
      bays[active].face.material.uniforms.backdrop.value =
        Number(mood) < 4
          ? Number(mood)
          : combo
            ? [0, 1, 3, 2, 0, 1][active]
            : 4;
    },
    hit(ray) {
      let id = null,
        near = Infinity;
      const point = new T.Vector3();
      for (let i = layout.start; i < layout.start + layout.count; i++) {
        if (!ray.intersectBox(positions[i], point)) continue;
        const distance = ray.origin.distanceTo(point);
        if (distance < near) {
          near = distance;
          id = bays[i].model.id;
        }
      }
      return id;
    },
    list() {
      return bays
        .slice(layout.start, layout.start + layout.count)
        .map((b) => b.model.id);
    },
    dispose() {
      floor.dispose();
      noise.dispose();
      for (const tex of cache.values()) tex.then((t) => t?.dispose());
      hall.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      Object.values(meshes)
        .flat()
        .forEach((g) => g.dispose());
      hall.removeFromParent();
    },
  };
}
