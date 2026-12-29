// Project radiance sampled in Cycles onto the *same* cabinet, room and props.
// Both cameras are fixed in world space. The user's camera is independent.
// Depth tests keep foreground colors off surfaces hidden behind the product.
import * as T from 'three';
import { loadPlate } from './radiance';
import paths from './paths.json';
import { url } from './geometry';

export async function loadSet(id, mode, signal, codec) {
  const path = id + '-' + mode + '-';
  const requests = ['00','60'].map(frame => loadPlate(path+frame,signal,codec));
  const results = await Promise.allSettled([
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
  const failure=results.find(r=>r.status==='rejected');
  if(failure){
    for(const {value} of results.slice(1)) { value?.image.close?.();value?.dispose(); }
    throw failure.reason;
  }
  const packed=results.map(r=>r.value);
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
    // encloseRoom already supplies inward-facing walls. The decor export
    // also contains a solid side slab that blocks orbits from outside.
    if (name === 'Limewash') {
      const indices = geom.index.array;
      const keep = [];
      const onSlab = i => Math.abs(Math.abs(coords[3 * i]) - 2.56) < 0.061;
      for (let i = 0; i < indices.length; i += 3) {
        const a = indices[i], b = indices[i + 1], c = indices[i + 2];
        if (!(onSlab(a) && onSlab(b) && onSlab(c))) keep.push(a, b, c);
      }
      geom.setIndex(keep);
    }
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
  const maps = packed;
  return {
    group,
    maps,
    dispose() {
      for (const map of maps) {
        map.image.close?.();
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
    n=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
    gl_Position=projectionMatrix*viewMatrix*p;
  }`;
const fragmentShader = `
  uniform sampler2D plateA,plateB,depthA,depthB;
  uniform float blend;
  uniform bool inMotion;
  uniform float focusDistance;
  uniform float lensStrength;
  uniform float architectural;
  uniform float retail;
  uniform vec3 base;
  varying vec3 n,roomPosition;
  varying vec4 projectedA,projectedB;
  uniform sampler2D maskA,maskB;
  uniform float surface;
  uniform vec2 pixel;
  uniform vec3 origin;
  uniform bool mirror;
  uniform int finish;
  uniform float halfWidth;
  uniform bool diamondFloor;
  // Each capture records the first visible material and its depth. A view
  // looking straight ahead may still have a different height and distance.
  float matchesSurface(sampler2D mask,vec2 uv){
    return 1.-step(.5,abs(textureLod(mask,uv,0.).r*255.-surface));
  }
  float visibility(vec4 p,sampler2D depth,sampler2D mask,vec2 uv){
    vec2 border=min(uv,1.-uv);
    if(p.w<=0. || min(border.x,border.y)<=0.)return 0.;
    if(matchesSurface(mask,uv)<.5)return 0.;
    // Reject the antialiased fringe of a foreground object on a distant wall.
    float z=texture2D(depth,uv).r;
    float center=1.-smoothstep(.012,.045,p.w-6.4/(32.-31.8*z));
    if(inMotion)return center;
    vec2 d=pixel*1.65;
    vec4 adjacent=vec4(texture2D(depth,uv+d).r,texture2D(depth,uv-d).r,
      texture2D(depth,uv+vec2(d.x,-d.y)).r,texture2D(depth,uv+vec2(-d.x,d.y)).r);
    float nearZ=min(min(adjacent.x,adjacent.y),min(adjacent.z,adjacent.w));
    return center*(1.-smoothstep(.09,.15,p.w-6.4/(32.-31.8*nearZ)));
  }
  // Sample outwards only on disoccluded surfaces, with a guard band to
  // prevent the outline of the old foreground showing up in the fill.
  vec4 recover(sampler2D mask,sampler2D plate,vec2 uv) {
    vec4 acc=vec4(0.);
    if(max(abs(uv.x-.5),abs(uv.y-.5))>.53)return acc;
    vec2 d=3.5*pixel;
    for(int i=0;i<6;i++){
      if(inMotion && i>=2)break;
      for(int j=0;j<8;j++){
        int k=j<4?j:j+1;
        vec2 dir=vec2(float(k%3-1),float(k/3-1));
        vec2 q=uv+dir*d;
        if(max(abs(q.x-.5),abs(q.y-.5))>=.498)continue;
        vec2 pad=pixel*2.;
        if(matchesSurface(mask,q)*matchesSurface(mask,q-pad)*matchesSurface(mask,q+pad)<.5)continue;
        vec3 s=textureLod(plate,q,0.).rgb;
        acc+=vec4(s,1.);
      }
      if(acc.a>=3.) break;
      d*=1.95;
    }
    return acc;
  }
  // Intersect the reflected eye ray with the return wall and windows in
  // atelier/scene.py. The frame must slide with the eye, not with the glass.
  vec3 glazing(){
    vec3 ray=reflect(normalize(roomPosition-cameraPosition),vec3(0.,0.,1.));
    vec3 local=roomPosition-origin;
    vec2 hit=local.xy+ray.xy*(3.61-local.z)/max(.01,ray.z);
    vec2 edge=vec2(1.59,1.18)-abs(hit-vec2(-.39,1.61));
    float pane=smoothstep(-.035,.035,min(edge.x,edge.y));
    float mullion=abs(mod(hit.x+1.98+.265,.53)-.265);
    float blur=clamp(length(fwidth(hit)),.008,.035);
    float bars=1.-smoothstep(.004,.032+blur,min(mullion,min(abs(hit.y-2.18),abs(hit.y-.43))));
    vec3 sky=mix(vec3(.89,.877,.853),vec3(1.,.994,.98),smoothstep(.42,2.79,hit.y));
    float bounce=smoothstep(-.9,.55,hit.y);
    vec3 wall=mix(vec3(.74,.68,.61),vec3(.91,.87,.81),bounce);
    wall*=.89+.11*smoothstep(-.4,.8,abs(hit.y-.15));
    wall+=.045*sin(hit.x*2.+hit.y*.7);
    // Soft bounce along the window sill, baseboard and limestone floor.
    float reveal=1.-smoothstep(.01,.05,abs(hit.y-.36));
    wall-=reveal*.105;
    float skirt=1.-smoothstep(.0,.05,abs(hit.y-.08));
    wall+=skirt*.045;
    vec2 floorHit=local.xz+ray.xz*local.y/max(.01,-ray.y);
    vec2 seam=abs(fract(floorHit/1.22+.5)-.5);
    float joint=1.-smoothstep(.0,.025,min(seam.x,seam.y));
    vec3 ground=vec3(.815,.775,.737)-.025*joint+.045*sin(floorHit.x*2.+floorHit.y*1.1);
    wall=mix(wall,ground,1.-smoothstep(-.13,.04,hit.y));
    float lightwell=smoothstep(-.03,.03,min(.485-abs(hit.x-1.775),1.14-abs(hit.y-1.49)));
    float slat=smoothstep(.004,.038,abs(mod(hit.x-1.295+.16,.32)-.16));
    wall=mix(wall,mix(vec3(.48,.36,.27),sky,slat),lightwell);
    // Silvered glass has a slight tint. Keep sky detail below display white.
    sky*=vec3(.96,.975,.985)*(.96+.035*smoothstep(.43,2.2,hit.y));
    vec3 reflection=mix(wall,mix(sky,vec3(.37,.32,.28),bars*.63),pane);
    return reflection*vec3(.975,.988,.982);
  }
  // The niche back, shelf decks and vanity top are seen at a grazing
  // angle in both captures. Shade these receivers in local coordinates
  // rather than projecting the silhouettes of the bottles or basin.
  // The two depth captures also give a soft estimate of nearby blockers.
  // Keep this in source space so the shadow stays put during an orbit.
  float shadeBehind(vec4 p){
    vec2 q=.5+.5*p.xy/p.w;
    if(p.w<=0. || any(greaterThan(abs(q-.5),vec2(.5)))) return 0.;
    float weight=0.;
    float count=inMotion?4.:16.;
    for(int i=0;i<16;i++){
      if(float(i)>=count)break;
      float radius=sqrt((float(i)+.5)/count);
      float angle=float(i)*2.399963;
      vec2 shift=vec2(-5.,3.)+radius*vec2(cos(angle),sin(angle))*13.;
      float z=textureLod(depthB,q+pixel*shift,0.).r;
      float gap=p.w-6.4/(32.-31.8*z);
      weight+=smoothstep(.025,.095,gap)*(1.-smoothstep(.47,.82,gap));
    }
    return weight/count;
  }
  vec3 shelfLight(vec3 p){
    float side=abs(p.x-1.45);
    float edge=1.-smoothstep(.31,.425,side);
    float gap=min(min(abs(p.y-.082),abs(p.y-.535)),abs(p.y-.952));
    gap=min(gap,min(abs(p.y-1.407),abs(p.y-1.875)));
    gap=min(gap,min(abs(p.y-2.311),abs(p.y-2.623)));
    float contact=1.-smoothstep(.018,.145,gap);
    return vec3(.857,.818,.785)*(.86+.14*edge-.135*contact-.045*(p.x-1.45)-.225*shadeBehind(projectedB));
  }
  void main(){
    vec3 local=roomPosition-origin;
    if(mirror){gl_FragColor=vec4(glazing(),1.);return;}
    // Use the actual finish on the narrow horizontal top edges.
    if(finish==8 && n.y>.75){
      gl_FragColor=vec4(base*vec3(1.08,1.04,1.)+.04,1.);return;
    }
    if(architectural>.5 && local.x<-.61 && local.z<-.39 && local.y<.106 && abs(n.z)>.8){
      float cove=smoothstep(.0,.05,local.y);
      gl_FragColor=vec4(vec3(.762,.704,.64)*(.82+.18*cove-.09*shadeBehind(projectedB)),1.);return;
    }
    if(finish==6 && local.x<-.56 && local.z<-.32 && abs(n.z)>.8){
      // Diffuse light on the plaster behind the ladder and the olive tree.
      // Keep the leaf shadows soft and independent of the camera.
      float edge=smoothstep(-2.45,-2.05,local.x)*smoothstep(.56,1.08,abs(local.x));
      float fade=smoothstep(.04,.22,local.y);
      float shade=shadeBehind(projectedB);
      float daylight=.032*smoothstep(-2.4,-.6,local.x)*smoothstep(.0,1.7,local.y);
      vec3 plaster=vec3(.856,.803,.747)*(.94+.06*fade+daylight-.16*shade);
      gl_FragColor=vec4(plaster*(.97+.03*edge),1.);return;
    }
    if(finish==1 && abs(local.x-1.45)<.427 && local.z<-.46){
      gl_FragColor=vec4(shelfLight(local),1.);return;
    }
    if(finish==2 && abs(local.x-1.45)<.43 && abs(n.y)>.8){
      float grain=.015*sin(local.z*883.+sin(local.x*22.)+sin(local.z*490.));
      float fade=smoothstep(.2,.4,-local.z);
      vec3 wood=vec3(.741,.556,.42)*(.99-.28*fade)+grain;
      // Soft contact at the actual prop footprints in the shared set.
      float footprint=0.;
      if(local.y<.8)footprint=1.-smoothstep(.10,.16,abs(local.z+.326));
      else if(local.y<1.2) {
        float jar=1.15+.143*clamp(floor((local.x-1.15)/.143+.5),0.,2.);
        footprint=1.-smoothstep(.04,.10,length(local.xz-vec2(jar,-.323)));
        footprint+=1.-smoothstep(.075,.15,length(local.xz-vec2(1.695,-.333)));
      } else if(local.y<1.65) {
        float x=local.x<1.4?1.218:local.x<1.61?1.546:1.674;
        footprint=1.-smoothstep(.038,.117,length(local.xz-vec2(x,-.32)));
      } else if(local.y<2.1){
        footprint=1.-smoothstep(.058,.157,length(local.xz-vec2(local.x<1.43?1.289:1.563,-.34)));
      }
      gl_FragColor=vec4(wood*(1.-.29*footprint),1.);return;
    }
    if(finish==3 && n.y>.94){
      vec2 xy=local.xz+vec2(0.,.246);
      float edge=smoothstep(.17,.255,abs(xy.y));
      float shade=1.-smoothstep(.07,.23,length(xy*vec2(.94,1.15)));
      float grain=.005*sin(56.*xy.y+3.*sin(5.*xy.x)+sin(xy.y*93.));
      float contact=1.-smoothstep(.075,.145,length(xy));
      float window=pow(clamp(1.-dot(normalize(cameraPosition-roomPosition),vec3(0,1,0)),0.,1.),5.);
      vec3 stone=vec3(.88,.845,.806)*(.98-.165*shade+.034*edge-.095*contact)+grain+window*.025;
      gl_FragColor=vec4(stone,1.);return;
    }

    vec2 a=.5+.5*projectedA.xy/projectedA.w;
    vec2 b=.5+.5*projectedB.xy/projectedB.w;
    float va=visibility(projectedA,depthA,maskA,a);
    float vb=visibility(projectedB,depthB,maskB,b);
    float wa=(1.-blend)*va, wb=blend*vb;
    if(wa+wb<.001){wa=va;wb=vb;}
    // Depth-dependent circle of confusion measured in the source images.
    // Filter each surface independently so the background cannot blur the product.
    float metres=max(.05,-(viewMatrix*vec4(roomPosition,1.)).z);
    float delta=abs(metres-focusDistance);
    float coc=lensStrength*smoothstep(.26,1.45,delta)*min(2.4,7.*delta/metres);
    vec3 A=texture2D(plateA,a,coc).rgb, B=texture2D(plateB,b,coc).rgb;
    vec3 projected=(A*wa+B*wb)/max(wa+wb,.00001);
    float intensity=.86+.17*dot(normalize(n),normalize(vec3(-1.,.73,.59)));
    vec3 fallback=base*intensity;
    if(architectural>.5 && abs(n.x)>.9)fallback=mix(fallback,vec3(.781,.73,.68),.78);
    float cover=smoothstep(0.,.24,va+vb);
    if(cover<1. && abs(b.x-.5)<.54 && finish!=4 && finish!=5){
      vec4 samples=recover(maskB,plateB,b);
      if(samples.a<2.) samples+=recover(maskA,plateA,a);
      if(samples.a>0.)fallback=mix(fallback,samples.rgb/samples.a,.98);
      if(architectural>.5 && abs(n.x)>.9)
        fallback=mix(fallback,vec3(.781,.73,.68),smoothstep(.47,.525,abs(b.x-.5)));
    }
    vec3 finalLight=mix(fallback,projected,cover);
    if(architectural>.5 && abs(n.x)>.9)
      finalLight=mix(finalLight,vec3(.79,.74,.69),smoothstep(.43,.505,abs(b.x-.5))*.96);
    // Outside both camera frustums show a continuous floor in world units.
    // Extending the last texel would streak the runner on portrait screens.
    vec2 stone=roomPosition.xz;
    // A portrait lens can see behind a capture camera. Avoid flipping UVs
    // there, and continue the physical tile pattern through the lower edge.
    float lower=1.-smoothstep(-.035,.026,mix(projectedA.w>0.?a.y:-1.,projectedB.w>0.?b.y:-1.,blend));
    if(lower>.0 && architectural>.5 && roomPosition.y<-.32) {
      vec2 tile=abs(fract(stone/1.22+.5)-.5);
      float joint=min(tile.x,tile.y);
      float line=1.-smoothstep(.0005,.0025+min(.015,fwidth(joint)),joint);
      float grain=.005*sin(stone.x*15.+sin(stone.y*29.))+.01*sin(stone.x*6.24+stone.y*4.1);
      float light=.92+.08*cos(stone.x*1.51-.6*stone.y);
      vec3 paving=vec3(.758,.704,.644)*light+grain-line*.042;
      if(diamondFloor){
        vec2 cells=local.xz/.382;
        float d=dot(abs(fract(cells)-.5),vec2(1.))-.5;
        float aa=clamp(.5*fwidth(d),.002,.08);
        float pale=smoothstep(-aa,aa,d);
        paving=mix(vec3(.407,.365,.319),vec3(.804,.764,.704),pale)*light+grain;
      }
      finalLight=mix(finalLight,paving,lower);
    }
    if(finish==5 && abs(local.x)<.8 && matchesSurface(maskB,vec2(b.x,.883))>.5){
      // Continue the same vertical fluting behind the fittings. Sample
      // from the clear upper band instead of a nearby bottle or basin.
      vec2 uv=vec2(b.x,.883);
      vec3 oak=textureLod(plateB,uv,.4).rgb;
      float contact=smoothstep(.56,1.36,local.y);
      float edge=1.-smoothstep(.0,.21,abs(local.x));
      float shadow=.095*(1.-smoothstep(.25,.56,length(local.xy-vec2(.045,1.53))));
      finalLight=oak*(.93+.055*contact-.055*edge*(1.-contact)-shadow);
    }
    if(finish==7 && abs(n.y)>.85 && local.y<.025){
      float nearPot=length(local.xz-vec2(-1.296,-.083));
      float repair=1.-smoothstep(.27,.53,nearPot);
      vec3 tile=vec3(.773,.727,.681)*(.98+.026*sin(local.x*6.+local.z*9.));
      finalLight=mix(finalLight,tile,repair);
      float distanceToBase=length(max(abs(local.xz-vec2(.015,-.246))-vec2(halfWidth,.225),vec2(0.)));
      finalLight*=1.-.24*(1.-smoothstep(.13,.247,nearPot))-.13*(1.-smoothstep(0.,.135,distanceToBase));
    }
    if(finish==8 || finish==9) {
      // The two plates already include indirect light. Add only the moving
      // part of the window reflection, in the same display space as the plates.
      vec3 N=normalize(n), V=normalize(cameraPosition-roomPosition);
      vec3 R=reflect(-V,N);
      float grazing=pow(1.-clamp(dot(V,N),0.,1.),5.);
      float sky=smoothstep(-.45,.65,R.y);
      float panel=smoothstep(.70,.98,dot(R,normalize(vec3(-.74,.33,.65))));
      if(finish==9) {
        finalLight+=vec3(1.,.905,.73)*(.11*panel+.035*grazing+.04*(sky-.5));
      } else {
        finalLight+=vec3(.95,.97,1.)*(.022*panel+.035*grazing*sky);
      }
    }
    if(finish==4) {
      float rim=pow(max(0.,1.-abs(dot(normalize(n),normalize(cameraPosition-roomPosition)))),2.);
      vec3 ceramic=vec3(.886,.848,.802)*(.97+.16*n.y-.06*n.x)+rim*.08;
      finalLight=mix(ceramic,finalLight,.45*cover);
    }
    if(retail>.5 && abs(n.x)>.89){
      float z=roomPosition.z;
      float y=roomPosition.y;
      float warp=.0018*sin(7.*y+z*24.)+.003*sin(2.6*y+z*41.);
      float fade=1.-smoothstep(.0015,.007,fwidth(z));
      float grain=.013*sin((z+warp)*98.)+.009*sin((z+warp)*173.)+
        fade*(.012*sin((z+warp)*631.)+.006*sin((z+warp)*1220.));
      vec3 side=base*vec3(.902,.872,.855)*(.86+.14*smoothstep(-.41,.19,roomPosition.y));
      if(base.r>base.b+.1)side+=grain;
      finalLight=mix(finalLight,side,.82*smoothstep(.89,.994,abs(n.x)));
    }
    float air=lensStrength*smoothstep(.28,2.8,metres-focusDistance);
    float sun=exp(-.48*pow(abs(local.x+1.2-.44*local.y),2.));
    finalLight=mix(finalLight,vec3(.98,.90,.79),air*(.035+.07*sun));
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
  mirrorRoots = [],
  diamondFloor = false,
}) {
  const data = [];
  const ids = new Map(), tagged = [];
  // A single channel is enough for the material groups in a room.
  function tag(mesh) {
    if (!mesh.isMesh || !mesh.material?.color) return;
    const source = mesh.material;
    if (!ids.has(source)) {
      const index = ids.size + 1;
      ids.set(source, new T.ShaderMaterial({
        uniforms: { id: { value: index / 255 } },
        vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'uniform float id; void main(){gl_FragColor=vec4(id,0.,0.,1.);}',
        side: source.side,
        toneMapped: false,
      }));
    }
    tagged.push([mesh,source]);
    mesh.material = ids.get(source);
  }
  const original = renderer.getRenderTarget();
  const oldOverride = scene.overrideMaterial;
  const oldShadows = renderer.shadowMap.enabled;
  const oldBackground = scene.background;
  renderer.shadowMap.enabled = false;
  scene.overrideMaterial = null;
  scene.background = null;
  const views = [];
  try {
    scene.traverseVisible(tag);
    for (const index of [0, 60]) {
      const cam = cameraAt(mode, index, root.position);
      const w = set.maps[0].image.width,
        h = set.maps[0].image.height;
      const target = new T.WebGLRenderTarget(w, h, {
        minFilter: T.NearestFilter, magFilter: T.NearestFilter,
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
    for (const [mesh,source] of tagged) mesh.material = source;
    for (const material of ids.values()) material.dispose();
  }
  const uniforms = {
    viewA: { value: views[0].matrix },
    viewB: { value: views[1].matrix },
    plateA: { value: set.maps[0] },
    plateB: { value: set.maps[1] },
    depthA: { value: views[0].target.depthTexture },
    depthB: { value: views[1].target.depthTexture },
    maskA: { value: views[0].target.texture },
    maskB: { value: views[1].target.texture },
    origin: { value: root.position.clone() },
    diamondFloor: {value:diamondFloor},
    halfWidth: { value: new T.Box3().setFromObject(root).getSize(new T.Vector3()).x / 2 },
    pixel: { value: new T.Vector2(1/set.maps[0].image.width,1/set.maps[0].image.height) },
    blend: { value: 0 },
    inMotion: {value:false},
    focusDistance: {value:1},
    lensStrength: {value:0},
  };
  const materials = new Map();
  let liveInterior = false;
  function collect(parent, key) {
    parent.traverseVisible((mesh) => {
      if (!mesh.isMesh || !mesh.material?.color) return;
      const original = mesh.material;
      // Front and three-quarter plates never see inside the drawer boxes.
      // Keep their real materials and receive shadows from the case instead.
      if (mode === 'cabinet' && key === 'cabinet' && /sealed interior|clear sealed/i.test(original.name)) {
        liveInterior = true;
        return;
      }
      if (!materials.has(original)) {
        const base = original.color.clone().convertLinearToSRGB();
        if (original.map && original.name.startsWith('Oak'))
          base.setRGB(0.78, 0.62, 0.47);
        const mat = new T.ShaderMaterial({
          uniforms: {
            ...uniforms,
            base: { value: base },
            surface: { value: ids.get(original).uniforms.id.value * 255 },
            mirror: { value: original.name.startsWith('Silver mirror') },
            finish: { value:
              original.name === 'Atelier Limewash' ? 1 :
              original.name === 'Atelier Oiled oak' ? 2 :
              original.name === 'Ivory stone' ? 3 :
              original.name === 'Porcelain' ? 4 :
              original.name === 'Smoked oak' ? 5 :
              original.name === 'Plaster' ? 6 :
              original.name === 'Limestone' ? 7 :
              /Champagne|Satin brass|Brushed/.test(original.name) ? 9 :
              key === 'cabinet' && /Lacquer|Oak/i.test(original.name) ? 8 : 0 },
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
  // A custom mirror replaces the original silhouette and cannot sample its
  // depth mask. The procedural return wall depends only on the eye and origin.
  const mirrors = new Set(mirrorRoots.flatMap(root => {
    const glass = [];
    root.traverse(o => {
      if (o.isMesh && o.material.name.startsWith('Silver mirror')) glass.push(o);
    });
    return glass;
  }));
  let reflection;
  if (mirrors.size) {
    reflection = new T.ShaderMaterial({
      vertexShader, fragmentShader,
      uniforms: { ...uniforms, mirror: { value:true }, finish: { value:0 },
        architectural: {value:0}, retail: {value:0}, base: {value:new T.Color()},
        surface: {value:0} },
      toneMapped:false,
    });

    for (const mesh of mirrors) data.push([mesh,reflection,'reflection',mesh.material]);
  }
  let changed = [];
  return {
    before(angle, moving, focus, lens) {
      uniforms.inMotion.value = moving;
      uniforms.focusDistance.value = focus;
      uniforms.lensStrength.value = lens;
      const live = options();
      const p = T.MathUtils.clamp(1 + angle / 0.39, 0, 1);
      uniforms.blend.value = p * p * (3 - 2 * p);
      if (!live.isolated) {
        for (const row of data) {
          const [mesh, mat, key] = row;
          if (live[key] || !mesh.visible || (key !== 'reflection' && mirrors.has(mesh))) continue;
          mesh.material = mat;
          changed.push(row);
        }
      }
      return !liveInterior && !live.isolated && !live.cabinet && !live.room && !live.top;
    },
    after() {
      for (const [mesh, , , original] of changed) mesh.material = original;
      changed.length = 0;
    },
    dispose() {
      reflection?.dispose();
      for (const mat of materials.values()) mat.dispose();
      for (const { target } of views) target.dispose();
      set.dispose();
    },
  };
}
