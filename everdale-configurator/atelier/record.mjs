// Compile a temporary, non-shipped entrypoint to record the real 3D renderer.
// Host and graphics context are created in a local Chromium instance.
import { build } from 'esbuild';
import fs from 'node:fs';
const project = 'src/showroom/studio';
const recorder = {
  name: 'camera-tap',
  setup(build) {
    build.onLoad({ filter: /studio\/engine\.js$/ }, ({ path }) => {
      const code = fs.readFileSync(path, 'utf8');
      const hook = "host.dispatchEvent(new Event('room-ready'));";
      if (!code.includes(hook)) throw Error('No render hook');
      return {
        contents: code.replace(
          hook,
          `
        if(!atlas)throw Error("Expected both Cycles projections");
        window.frameAt=(index,width)=>{
          if(draw)cancelAnimationFrame(draw);draw=0;
          if(refine)cancelAnimationFrame(refine);clearTimeout(delay);
          let camera;
          if(shop) {
            const turn=easeAt('orbit',index/45);
            const glide=easeAt('orbit',(index-45)/55);
            const angle=-1.086*(1-turn)-.814*glide;
            camera=new T.PerspectiveCamera(32,16/9,.01,50);
            const focus=new T.Vector3(glide*2.12,.353-.277*turn+.21*glide,0);
            camera.position.setFromSphericalCoords(4.46-1.49*turn+1.32*glide,Math.PI/2-.105*(1-turn)-.124*glide,angle).add(focus);
            camera.lookAt(focus);
            camera.setViewOffset(width,width*9/16,width*(.195*(1-turn)+.089*glide),0,width,width*9/16);
            camera.updateMatrixWorld();
            shop.faceCamera(camera);
          }else camera=window.fromTake(initialMode,index,current.position);
          renderer.setPixelRatio(1);renderer.setSize(width,width*9/16,false);
          renderer.shadowMap.enabled=false;
          atlas.before(Math.atan2(camera.position.x-current.position.x,camera.position.z-current.position.z+.246));
          renderer.render(scene,camera);
          atlas.after();
          return renderer.domElement.toDataURL('image/jpeg',.965);
        };
        ${hook}
     `,
        ),
        loader: 'js',
      };
    });
  },
};
await build({
  stdin: {
    contents: `import {mount} from './${project}/engine';
 import {controlsHTML} from './${project}/controls';
 import {cameraAt} from './${project}/atelier';
 const host=document.createElement('div');
 document.body.replaceChildren(host);
 document.head.innerHTML='<style>#stage{width:640px;height:360px;position:absolute;top:0;left:0}</style>';
 const life=new AbortController();
 window.fromTake=cameraAt;
 window.prepare=(id,mode)=>new Promise((ok,err)=>{
  if(!window.visitStore)host.dataset.studioTake='true';
  host.innerHTML=controlsHTML();
  Object.assign(host.dataset,{details:'false',photo:'false',ready:'false',special:'false',mood:'4'});
  host.addEventListener('room-ready',()=>ok(host.dataset.model),{once:true});
  mount(host,id,mode,life.signal,()=>{},e=>err(e));
 });`,
    resolveDir: process.cwd(),
    loader: 'js',
  },
  bundle: true,
  plugins: [recorder],
  outfile: process.argv[2],
  platform: 'browser',
  format: 'iife',
});
