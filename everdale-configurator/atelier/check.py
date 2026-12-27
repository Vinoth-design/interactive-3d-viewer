"""Audit Blender scene state without rendering or saving any changes."""
import bpy,sys,json
from pathlib import Path
start=Path(sys.argv[sys.argv.index('--')+1]).resolve()
scenes=sorted(start.glob('*.blend'))
assert len(scenes)==13,len(scenes)
for path in scenes:
 bpy.ops.wm.open_mainfile(filepath=str(path))
 s=bpy.context.scene
 assert len(s.objects)>200
 assert s.render.engine=='CYCLES'
 assert s.render.resolution_x==3840 and s.render.resolution_y==2160
 assert s.frame_end==183 and s.camera.animation_data
 assert all(i.packed_file or i.source not in ['FILE','SEQUENCE'] for i in bpy.data.images if i.filepath),path.name
 for i in range(3):
  old=None
  for t in (1,31,61):
   s.frame_set(i*61+t)
   eye=s.camera.matrix_world.translation
   if old is not None: assert old<eye.x
   old=eye.x
   if t==61:assert abs(eye.x)<1e-4
   for key,show in [('ENV_StoneTop',i!=1),('ENV_Architecture',i==0),('Without mirror',i!=0),('ENV_BasinTap',i==0),('Without mixer',i==2),('Canvas',i!=0)]:
    assert s.objects[key].hide_render!=show,(path.name,key,i,t)
 assert all(s.objects[k].type=='MESH' for k in ['WEB_Door_L','WEB_Door_R'])
 print('VERIFIED',path.stem,flush=True)
