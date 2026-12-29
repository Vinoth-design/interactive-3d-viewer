import * as T from 'three';

export function stockViewer(host, model, box, camera, signal, paint, packageParts) {
  const get = s => host.querySelector(s);
  const stage = get('#stage');
  const overlay = document.createElementNS('http://www.w3.org/2000/svg','svg');
  overlay.classList.add('cabinetMeasures');
  const size = box.getSize(new T.Vector3());
  const names = ['W','H','D'];
  const labels = size.toArray().map((v,i)=>names[i]+' '+Number((v/.0254).toFixed(2))+'″');
  overlay.setAttribute('aria-label',labels.join(', '));
  overlay.innerHTML = labels.map(t=>'<g><path/><rect rx="10" x="-42" y="-13" width="84" height="26"/><text y="5" text-anchor="middle">'+t+'</text></g>').join('');
  stage.append(overlay);
  const on = get('[name=measure][value=on]');
  const toggle = get('#bathSwitch');
  const store = get('#showStore');
  store.onclick = () => get('[data-shot=home]').click();
  const ar = get('#arView');
  ar.onclick = async () => {
    ar.disabled = true;
    try { if (!await navigator.xr?.isSessionSupported('immersive-ar')) throw Error('Unsupported');
      await placeCabinet(model, signal, packageParts); }
    catch(e) {
      if (!signal.aborted) {
        const dialog=document.createElement('dialog');
        dialog.className='arNotice';
        dialog.setAttribute('aria-labelledby','arTitle');
        dialog.setAttribute('aria-describedby','arHelp');
        dialog.innerHTML=`<form method="dialog">
          <div class="arHeader"><span>VANITY / SHOWROOM</span><button aria-label="Close" class="arClose">×</button></div>
          <svg width="48" height="48" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 15V5h10m20 0h10v10M4 33v10h10m20 0h10V33M24 10l13 7v14l-13 7-13-7V17zM11 17l13 7 13-7M24 24v14"/></svg>
          <h2 id="arTitle">View in AR</h2><p id="arHelp"></p>
          <button class="arBack">Back to showroom</button></form>`;
        dialog.querySelector('p').textContent=e.name==='NotAllowedError'?'Allow camera access to place the cabinet.':'To see this cabinet in your room, open the HTTPS version of this design in Chrome on a WebXR-compatible Android phone.';
        host.append(dialog);
        dialog.onclose=()=>{dialog.remove();ar.focus();};
        dialog.showModal();
      }
    } finally { ar.disabled=false; }
  };
  on.addEventListener('change',()=>paint(),{signal});
  signal.addEventListener('abort',()=>overlay.remove(),{once:true});
  const v=new T.Vector3();
  return () => {
    store.setAttribute('aria-pressed',String(toggle?.textContent==='Isolate cabinet'));
    const visible=on.checked && host.dataset.details==='true' && host.classList.contains('cabinetViewer');
    overlay.style.display=visible?'block':'none';
    if (!visible) return;
    camera.updateMatrixWorld();
    const w=stage.clientWidth,h=stage.clientHeight;
    const project=(x,y,z)=>{
      v.set(x*size.x/2,y*size.y/2,z*size.z/2).project(camera);
      return [(1+v.x)*w/2,(1-v.y)*h/2];
    };
    const side=camera.position.x>=0?1:-1;
    const compact=w<=680;
    const pairs=[
      compact ? [project(-1,1,1),project(1,1,1),0,-24] : [project(-1,-1,1),project(1,-1,1),0,23],
      [project(-side,-1,1),project(-side,1,1),-side*18,0],
      [project(side,1,1),project(side,1,-1),side*(compact?54:18),compact?16:-21],
    ];
    pairs.forEach(([[x,y],[u,t],dx,dy],i)=>{
      const [line,rect,text]=overlay.children[i].children;
      line.setAttribute('d','M'+x+' '+y+'l'+dx+' '+dy+'L'+(u+dx)+' '+(t+dy)+'L'+u+' '+t);
      const px=T.MathUtils.clamp((x+u)/2+dx,45,w-45), py=T.MathUtils.clamp((y+t)/2+dy,18,h-18);
      for(const el of [rect,text])el.setAttribute('transform','translate('+px+' '+py+')');
    });
  };
}

// A separate renderer keeps the showroom camera unchanged on XR exit.
async function placeCabinet(model, signal, packageParts) {
  const session=await navigator.xr.requestSession('immersive-ar',{requiredFeatures:['hit-test']});
  let renderer, source;
  const end=()=>session.end().catch(()=>{});
  signal.addEventListener('abort',end,{once:true});
  session.addEventListener('end',()=>{
    signal.removeEventListener('abort',end);
    renderer?.setAnimationLoop(null);
    renderer?.dispose();
  },{once:true});
  try {
    if(signal.aborted)return end();
    renderer=new T.WebGLRenderer({alpha:true,antialias:true});
    renderer.xr.enabled=true;
    renderer.xr.setReferenceSpaceType('local');
    await renderer.xr.setSession(session);
    const scene=new T.Scene(), camera=new T.PerspectiveCamera();
    const item=new T.Group();
    item.add(model.children[0].clone(true));
    // Copy only the selected product meshes, in cabinet coordinates.
    const origin = new T.Matrix4().copy(model.matrixWorld).invert();
    for(const part of packageParts){
      if(!part.visible) continue;
      part.updateWorldMatrix(true,true);
      const copy=part.clone(true);
      copy.matrixAutoUpdate=false;
      copy.matrix.multiplyMatrices(origin,part.matrixWorld);
      item.add(copy);
    }
    const bounds=new T.Box3().setFromObject(item);
    item.position.y-=bounds.min.y;
    const anchor=new T.Group();
    anchor.add(item);
    anchor.visible=false;
    const key=new T.DirectionalLight(0xffffff,2);
    key.position.set(2,4,2);
    scene.add(anchor,new T.HemisphereLight(0xffffff,0xffedd8,1.6),key);
    source=await session.requestHitTestSource({space:await session.requestReferenceSpace('viewer')});
    let fixed=false;
    session.addEventListener('select',()=>{if(anchor.visible)fixed=!fixed;});
    renderer.setAnimationLoop((_,frame)=>{
      if(frame && !fixed){
        const pose=frame.getHitTestResults(source)[0]?.getPose(renderer.xr.getReferenceSpace());
        if(pose && pose.transform.matrix[5]>.9){
          anchor.visible=true;
          anchor.position.setFromMatrixPosition(new T.Matrix4().fromArray(pose.transform.matrix));
          const eye=renderer.xr.getCamera().position;
          anchor.rotation.y=Math.atan2(eye.x-anchor.position.x,eye.z-anchor.position.z);
        }
      }
      renderer.render(scene,camera);
    });
  } catch(error){await end();throw error;}
}

export async function cabinetPDF(type,row,size,finish,host,mode){
  const packageName={cabinet:'CABINET ONLY',combo:'VANITY COMBO',complete:'COMPLETE SETUP'}[mode];
  const {jsPDF}=await import('jspdf');
  const pdf=new jsPDF(),guide=type==='assembly';
  pdf.setFillColor('#283e37').rect(0,0,210,58,'F');
  pdf.setTextColor('#f1d2a3').setFontSize(11).text('VANITY   /   '+packageName+'                        PREVIEW',18,17);
  pdf.setFont('times','normal').setFontSize(32).setTextColor('#ffffff').text(row.collection+'  '+row.width_in+'"',18,36);
  pdf.setFont('helvetica').setFontSize(12).text(guide?'Assembly guide  /  Preparation checklist':'Product catalog  /  Collection brochure',18,48);
  pdf.setTextColor('#352920').text('Finish    '+finish+'      |      2 doors      |      '+row.drawers+' drawers',18,72);
  pdf.text('Cabinet W x H x D    '+size.toArray().map(v=>Math.round(v*1000)).join(' x ')+' mm',18,82);
  if(guide){
    pdf.setFont('times').setFontSize(18).text('Before assembly',18,96);
    pdf.setFont('helvetica').setFontSize(12);
    ['Check the carton contents against the manufacturer parts list.',
     'Compare the cabinet dimensions with the available space and plumbing.',
     'Locate the approved fasteners, fittings and installation instructions.',
     'Confirm floor level, wall construction and clearance for doors and drawers.',
     'Use the manufacturer instructions for assembly, anchoring and plumbing.',
     'After installation, check door alignment and drawer travel.'].forEach((t,i)=>{
      pdf.setDrawColor('#876345').rect(18,106+i*22,5,5);
      pdf.text(t,29,110+i*22,{maxWidth:159});
    });
    pdf.setFillColor('#f2ece4').roundedRect(18,240,174,25,3,3,'F');
    pdf.setFontSize(11).text('For the installer',24,250).text('Confirm the exact fixing method and hardware with the supplier.',24,258);
  }else{
    host.dispatchEvent(new Event("capture-catalog"));
    const canvas=host.querySelector('#stage canvas');
    const w=Math.min(174,112*canvas.width/canvas.height);
    pdf.addImage(canvas.toDataURL('image/jpeg',.91),'JPEG',(210-w)/2,93,w,w*canvas.height/canvas.width);
    pdf.setFontSize(11).text('Collection widths    '+Array.from(host.querySelectorAll('#size option'),o=>o.text.replace(/[^0-9.]/g,'')+' in').join('   /   '),18,214);
    pdf.setFont('times').setFontSize(18).text('Available finishes',18,225);
    pdf.setFont('helvetica').setFontSize(11).text(Array.from(host.querySelectorAll('#sw button'),b=>b.getAttribute('aria-label')||b.title.split(' · ')[0]).filter(Boolean).join('  /  ')||finish,18,235,{maxWidth:174});
    pdf.text({
      cabinet:'Cabinet only. Countertop, basin and accessories excluded.',
      combo:'Includes cabinet, countertop and basin.',
      complete:'Includes cabinet, countertop, basin, faucet and mirror.'
    }[mode],18,253);
  }
  pdf.setFontSize(10).text('Design preview only. Obtain the approved manufacturer guide before installation.',18,280);
  pdf.save(row.id+'-'+mode+'-'+type+'.pdf');
}
