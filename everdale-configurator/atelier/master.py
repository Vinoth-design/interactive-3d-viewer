"""Optional path to native Cycles frames for offline mastering.
blender -b cottage-48.blend -P master.py -- /path/to/frames --frames 1 --samples 16
Omit --frames to render all 183 camera positions. Does not overwrite a completed file.
"""
import argparse,bpy,sys,os
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('output',type=Path)
p.add_argument('--frames', default='all')
p.add_argument('--samples',type=int,default=256)
p.add_argument('--width',type=int,default=3840)
p.add_argument('--gpu',choices=['CUDA','OPTIX','HIP','METAL','ONEAPI'])
p.add_argument('--denoise',action='store_true')
p.add_argument('--raw16',action='store_true')
args=p.parse_args(sys.argv[sys.argv.index('--')+1:])
s=bpy.context.scene
s.render.engine='CYCLES'
s.cycles.samples=args.samples
s.cycles.use_adaptive_sampling=True
s.cycles.adaptive_threshold=.014
s.cycles.use_denoising=args.denoise
if args.gpu:
 prefs=bpy.context.preferences.addons['cycles'].preferences
 prefs.compute_device_type=args.gpu
 prefs.get_devices()
 for device in prefs.devices:device.use=device.type==args.gpu
 if not any(d.use for d in prefs.devices):raise RuntimeError('Selected GPU unavailable')
 s.cycles.device='GPU'
s.render.resolution_x=args.width
s.render.resolution_y=args.width*9//16
s.render.resolution_percentage=100
s.render.image_settings.color_mode='RGB'
s.render.image_settings.file_format='PNG' if args.raw16 else 'JPEG'
if args.raw16:s.render.image_settings.color_depth='16'
else:s.render.image_settings.quality=98
s.render.use_persistent_data=True
s.render.image_settings.compression=6
root=args.output.resolve()
id=Path(bpy.data.filepath).stem
assert s.frame_end==183 and s.frame_start==1
frames=range(1,184) if args.frames=='all' else [int(x) for x in args.frames.split(',')]
for frame in frames:
 if not 1<=frame<=183:raise ValueError(frame)
 s.frame_set(frame)
 shot=(frame-1)//61
 package=['complete','cabinet','combo'][shot]
 f=root/(id+'-'+package)/('%02d'%((frame-1)%61)+('.png' if args.raw16 else '.jpg'))
 f.parent.mkdir(parents=True,exist_ok=True)
 if f.exists() and f.stat().st_size>1000:continue
 s.render.filepath=str(f.with_name('render-'+f.name))
 bpy.ops.render.render(write_still=True)
 os.replace(s.render.filepath,f)
