// Direct lighting stays in world space as the camera rotates. The screened
// daylight and soft floor falloff are evaluated by the existing PBR shader.
export function lightRoom(bath, width, ground) {
  const seen = new Set();
  bath.traverse((o) => {
    if (!o.isMesh || seen.has(o.material)) return;
    const m = o.material;
    seen.add(m);
    if (
      !/^(Plaster|Limestone|Mortar|Porcelain trim|Sea glass|Smoked oak|Clay niche|Blackened bronze|Inlay)/.test(
        m.name,
      )
    )
      return;
    const patch = m.onBeforeCompile;
    m.customProgramCacheKey = () => 'daylight-v2-' + width + '-' + ground;
    m.onBeforeCompile = function (shader, renderer) {
      patch.call(this, shader, renderer);
      shader.vertexShader =
        'varying vec3 vRoom;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvRoom = (modelMatrix*vec4(transformed,1.)).xyz;',
        );
      shader.fragmentShader =
        'varying vec3 vRoom;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
      vec3 loc = vRoom-vec3(0.,${ground.toFixed(5)},0.);
      float h=loc.y;
      float sx = loc.x+h*1.52;
      float sz = loc.z-.56*h;
      float panes=smoothstep(.012,.082,abs(fract((sx+sz*.55)*.98)-.5));
      float windowBand=(1.-smoothstep(.91,1.14,abs((sx-1.41)*.72)))*smoothstep(-1.43,-.79,sz);
      float sun=windowBand*mix(.33,1.,panes);
      float baseAO=.67+.33*smoothstep(.0,.32,max(h,loc.z+.30));
      float contact=1.-smoothstep(.0,.28,length(max(abs(loc.xz)-vec2(${(width * 0.5 - 0.05).toFixed(4)},.209),0.)));
      float bottom=1.-smoothstep(.025,.14,h);
      float behind=1.-smoothstep(.0,.21,length(max(abs(loc.xy-vec2(.0,.45))-vec2(${(width / 2).toFixed(4)},.4),0.)));
      float wall=1.-smoothstep(-.24,-.17,loc.z);
      float depth=baseAO*(1.-.57*contact*bottom)*(1.-.38*behind*wall);
      float glow=(1.-smoothstep(.04,.49,length(vec2(abs(loc.x)-.47,h-1.58))))*wall;
      float grain=sin(loc.x*31.+cos(loc.z*63.+loc.y*13.))*sin(loc.y*77.+loc.z*53.);
      diffuseColor.rgb*=depth*(vec3(.79,.81,.84)+vec3(.69,.48,.24)*sun+vec3(.67,.39,.17)*glow+grain*.016);
      `,
        );
    };
  });
}

// Software rasterizers cannot afford the full multi-light BRDF and HDR
// convolution. Retain material maps, bump, the main light shadow, environment
// color, and a roughness-dependent highlight in a short forward shader.
export function affordableLight(root) {
  root.traverse((o) => {
    const m = o.material;
    if (!o.isMesh || !m?.isMeshStandardMaterial || m.onBeforeCompile.lite)
      return;
    const patch = m.onBeforeCompile;
    const key = m.customProgramCacheKey().replace(/-portable$/, '');
    m.customProgramCacheKey = () => key + '-portable';
    m.onBeforeCompile = function (shader, renderer) {
      patch.call(this, shader, renderer);
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <shadowmap_pars_fragment>',
          '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>',
        )
        .replace(
          '#include <lights_fragment_begin>',
          `
     vec3 wn=inverseTransformDirection(normal,viewMatrix);
     float sunshine=max(dot(normal,directionalLights[0].direction),0.)*getShadowMask();
     float edgeLight=max(0.,dot(normal,directionalLights[1].direction));
     vec3 solar=directionalLights[0].color*.31831;
     vec3 sky=mix(vec3(.226,.189,.148),vec3(.558,.54,.521),clamp(wn.y*.5+.5,.0,1.));
     vec3 gloss=normalize(directionalLights[0].direction+normalize(vViewPosition));
     float spec=pow(max(0.,dot(normal,gloss)),mix(125.,7.,roughnessFactor))*(1.-roughnessFactor);
     vec3 refl=reflect(-normalize(vViewPosition),normal);
     float bounce=smoothstep(.35,.79,refl.y);
     float sheen=smoothstep(.74,.985,abs(refl.x*.82+refl.z*.38));
     vec3 lux=sky+solar*sunshine+edgeLight*.195;
     reflectedLight.directDiffuse=diffuseColor.rgb*lux*(1.-metalnessFactor*.84);
     reflectedLight.directSpecular=solar*spec*(.225+metalnessFactor*1.4)+diffuseColor.rgb*(bounce*.68+sheen*.78)*metalnessFactor;
    `,
        )
        .replace('#include <lights_fragment_maps>', '')
        .replace('#include <lights_fragment_end>', '');
    };
    m.onBeforeCompile.lite = true;
    m.needsUpdate = true;
  });
}
