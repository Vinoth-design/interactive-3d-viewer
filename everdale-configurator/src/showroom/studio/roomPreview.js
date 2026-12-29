import * as T from 'three';
import QRCode from 'qrcode';
import { getARCapabilities, exportConfiguredUSDZ, revokeARObjectUrl } from '../../three/arExporter.js';

// Flatten only the visible pieces. The showroom, camera and room lights stay behind.
function configuredModel(model, parts, mirrors) {
  model.updateWorldMatrix(true, true);
  const inverse = model.matrixWorld.clone().invert();
  const result = new T.Group();
  for (const root of [model.children[0], ...parts, ...mirrors]) {
    root.updateWorldMatrix(true, true);
    root.traverseVisible(node => {
      if (!node.isMesh) return;
      const mesh = new T.Mesh(node.geometry, node.material);
      mesh.name = 'Part_' + result.children.length;
      const transform = new T.Matrix4().multiplyMatrices(inverse, node.matrixWorld);
      transform.decompose(mesh.position, mesh.quaternion, mesh.scale);
      result.add(mesh);
    });
  }
  result.position.y -= new T.Box3().setFromObject(result).min.y;
  return result;
}

export async function openPreview(host, model, {parts, mirrors, link}, signal) {
  const caps = await getARCapabilities();
  if (signal.aborted) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'arNotice roomLaunch';
  dialog.setAttribute('aria-labelledby','arTitle');
  dialog.innerHTML = `
    <div class="arHeader"><span>VANITY / SHOWROOM</span><button aria-label="Close" class="arClose">×</button></div>
    <h2 id="arTitle">View in AR</h2>
    <strong class="arDesign"></strong>
    <div class="arCode"><img width="208" height="208" alt="Scan to open this configuration on your phone"></div>
    <p id="arHelp"></p>
    <label class="arMirror"><input type="checkbox">Include mirror</label>
    <p role="status" class="arStatus"></p>
    <button class="arBack">Open room preview</button>
    <a class="arQuick" rel="ar" hidden><img alt="Open in Quick Look" width="24" height="24">Open in Quick Look</a>
    <button class="arCopy">Copy design link</button>
    <input class="arLink" aria-label="Design link" readonly hidden>`;
  const get = s => dialog.querySelector(s);
  const mirror=get('input'), qr=get('.arCode img'), status=get('.arStatus');
  const launch=get('.arBack'), quick=get('.arQuick');
  const phone=caps.isIOS || caps.webxrSupported;
  const target = new URL(link().replace(/^null\//,'/'),window.location.href);
  if (['localhost','127.0.0.1',''].includes(window.location.hostname) || window.location.protocol==='file:') {
    target.href='https://interactive-3d-viewer.vercel.app/showroom/view'+target.search;
  }
  target.searchParams.set('openAR','1');
  get('.arDesign').textContent=host.querySelector('#model').textContent+' · '+host.querySelector('#widths span').textContent+' · '+host.querySelector('#finishName').textContent;
  mirror.checked=host.dataset.arMirror!=='0';
  get('.arMirror').hidden=!mirrors.length;
  get('.arCode').hidden=phone;
  launch.hidden=!phone;
  get('#arHelp').textContent=phone
    ? (caps.isIOS ? 'Open Quick Look and move your phone slowly to find the floor.' : 'Aim at the floor. Tap to place the vanity, then tap again to reposition it.')
    : 'Scan with your iPhone or a WebXR-compatible Android phone to see this design in your room.';
  if (caps.isAndroid && !phone) {
    get('#arHelp').textContent='This browser cannot start AR. Copy the link and open it in Chrome on a phone with Google Play Services for AR, or scan with another phone.';
  }
  host.append(dialog);
  let blob, generation=0;
  const close=()=>dialog.close();
  get('.arClose').onclick=close;
  signal.addEventListener('abort',close,{once:true});
  dialog.onclose=()=>{
    signal.removeEventListener('abort',close);
    generation++;
    revokeARObjectUrl(blob);
    dialog.remove();
    if (!signal.aborted) host.querySelector('#arView').focus();
  };
  dialog.showModal();
  const build=()=>configuredModel(model,parts,mirror.checked?mirrors:[]);
  async function refresh(){
    const id=++generation;
    status.textContent='';
    get('.arLink').hidden=true;
    if(mirrors.length)target.searchParams.set('includeMirror',mirror.checked?'1':'0');
    get('.arLink').value=target.href;
    try {
      if(!phone){
        const data=await QRCode.toDataURL(target.href,{width:512,margin:4,color:{dark:'#152c26',light:'#ffffff'}});
        if(id===generation)qr.src=data;
      }else if(caps.isIOS){
        launch.hidden=false;
        launch.disabled=true;
        launch.textContent='Preparing preview…';
        quick.hidden=true;
        revokeARObjectUrl(blob);
        const file=await exportConfiguredUSDZ({modelRoot:build()});
        if(id!==generation){revokeARObjectUrl(file.url);return;}
        blob=file.url;
        quick.href=blob+'#allowsContentScaling=0';
        quick.querySelector('img').src='/models/studio38/'+target.searchParams.get('model')+'-'+target.searchParams.get('mode')+'-mini.webp';
        quick.hidden=false;
        launch.hidden=true;
      }
    }catch{
      if(id!==generation)return;
      if(caps.isIOS){launch.disabled=false;launch.textContent='Retry preview';}
      status.textContent='Preview unavailable. Copy the link to try on another device.';
    }
  }
  mirror.onchange=refresh;
  get('.arCopy').onclick=async()=>{
    try {await navigator.clipboard.writeText(target.href);status.textContent='Design link copied.';}
    catch {const input=get('.arLink');input.hidden=false;input.select();}
  };
  launch.onclick=async()=>{
    if(caps.isIOS)return refresh();
    launch.disabled=true;
    try {await startXR(build,signal);close();}
    catch(e){status.textContent=e.name==='NotAllowedError'?'Allow camera access and try again.':'Unable to start AR. Check your device and try again.';}
    finally{launch.disabled=false;}
  };
  await refresh();
}

async function startXR(build,signal){
  const overlay=document.createElement('div');
  overlay.className='xrTools';
  overlay.innerHTML='<button>Rotate left</button><button>Rotate right</button><button>Exit AR</button>';
  document.body.append(overlay);
  let renderer,source,session,marker;
  const end=()=>session?.end().catch(()=>{});
  function cleanup(){
    signal.removeEventListener('abort',end);
    renderer?.setAnimationLoop(null);
    renderer?.dispose();
    marker?.geometry.dispose();
    marker?.material.dispose();
    overlay.remove();
  }
  try {
    session=await navigator.xr.requestSession('immersive-ar',{requiredFeatures:['hit-test'],optionalFeatures:['dom-overlay'],domOverlay:{root:overlay}});
    session.addEventListener('end',cleanup,{once:true});
    if(signal.aborted)return end();
    signal.addEventListener('abort',end,{once:true});
    if(session.domOverlayState)overlay.classList.add('active');
    renderer=new T.WebGLRenderer({alpha:true,antialias:true});
    renderer.xr.enabled=true;
    renderer.xr.setReferenceSpaceType('local');
    await renderer.xr.setSession(session);
    const scene=new T.Scene(), camera=new T.PerspectiveCamera(), anchor=new T.Group();
    anchor.add(build());
    anchor.visible=false;
    marker=new T.Mesh(new T.RingGeometry(.16,.17,64).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffffff}));
    marker.visible=false;
    const key=new T.DirectionalLight(0xffffff,2);
    key.position.set(2,4,2);
    scene.add(anchor,marker,new T.HemisphereLight(0xffffff,0xffedd8,1.6),key);
    source=await session.requestHitTestSource({space:await session.requestReferenceSpace('viewer')});
    let fixed=false,angle=0;
    overlay.addEventListener('beforexrselect',e=>e.preventDefault());
    overlay.children[0].onclick=()=>{angle-=Math.PI/12;anchor.rotation.y-=Math.PI/12;};
    overlay.children[1].onclick=()=>{angle+=Math.PI/12;anchor.rotation.y+=Math.PI/12;};
    overlay.children[2].onclick=end;
    session.addEventListener('select',()=>{if(anchor.visible)fixed=!fixed;});
    renderer.setAnimationLoop((_,frame)=>{
      if(frame && !fixed){
        const pose=frame.getHitTestResults(source)[0]?.getPose(renderer.xr.getReferenceSpace());
        anchor.visible=Boolean(pose && pose.transform.matrix[5]>.9);
        if(anchor.visible){
          anchor.position.setFromMatrixPosition(new T.Matrix4().fromArray(pose.transform.matrix));
          const eye=renderer.xr.getCamera().position;
          anchor.rotation.y=Math.atan2(eye.x-anchor.position.x,eye.z-anchor.position.z)+angle;
          marker.position.copy(anchor.position);
        }
      }
      marker.visible=!fixed && anchor.visible;
      renderer.render(scene,camera);
    });
  } catch(error){if(session)await end();else cleanup();throw error;}
}
