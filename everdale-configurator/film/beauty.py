"""Rebuild the approved Cottage model from the web package. Run from the project root."""
import bpy,glob,os,sys,math,json
from mathutils import Vector
args=sys.argv[sys.argv.index('--')+1:]
folder=os.path.abspath(args[0])
bpy.ops.wm.read_factory_settings(use_empty=True)
for f in [glob.glob('public/models/studio38/cottage-48-fallback*')[0],folder+'/Cottage_48_room.glb.gltf',folder+'/Cottage_48_top.glb.gltf']:
 bpy.ops.import_scene.gltf(filepath=os.path.abspath(f))
s=bpy.context.scene
s.frame_set(0)
def mat(name,col,r=.5,metal=0):
 m=bpy.data.materials.new(name)
 m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF')
 p.inputs['Base Color'].default_value=(*col,1)
 p.inputs['Roughness'].default_value=r
 p.inputs['Metallic'].default_value=metal
 return m
def mineral(m,scale,depth,contrast):
 tree=m.node_tree;n=tree.nodes;l=tree.links
 p=next(t for t in n if t.type=='BSDF_PRINCIPLED')
 q=n.new('ShaderNodeTexCoord')
 noise=n.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=scale;noise.inputs['Detail'].default_value=5
 l.new(q.outputs['Object'],noise.inputs['Vector'])
 ramp=n.new('ShaderNodeValToRGB')
 c=p.inputs['Base Color'].default_value[:3]
 for e,d,pos in zip(ramp.color_ramp.elements,(1-contrast,1+contrast),(.25,.78)):
  e.position=pos;e.color=(*[x*d for x in c],1)
 l.new(noise.outputs['Fac'],ramp.inputs['Fac']);l.new(ramp.outputs[0],p.inputs['Base Color'])
 bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.27;bump.inputs['Distance'].default_value=depth
 l.new(noise.outputs['Fac'],bump.inputs['Height']);l.new(bump.outputs['Normal'],p.inputs['Normal'])
def box(name,pt,dims,m):
 bpy.ops.mesh.primitive_cube_add(size=1,location=pt)
 ob=bpy.context.object;ob.name=name;ob.dimensions=dims;ob.data.materials.append(m)
 return ob
def light(place,target,w,h,power,color):
 data=bpy.data.lights.new('Window','AREA'); data.energy=power;data.shape='RECTANGLE';data.size=w;data.size_y=h;data.color=color
 ob=bpy.data.objects.new('Window',data);s.collection.objects.link(ob);ob.location=place;ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
 return ob
def main(m):
 return next(t for t in m.node_tree.nodes if t.type=='BSDF_PRINCIPLED')
for m in list(bpy.data.materials):
 if m.name.startswith('Silver mirror'):
  p=main(m);p.inputs['Roughness'].default_value=.037;p.inputs['Metallic'].default_value=1;p.inputs['Base Color'].default_value=(.88,.89,.89,1)
 if m.name.startswith('Lacquer'):mineral(m,180,.00014,.032)
 if m.name.startswith(('Limestone','Plaster','Ivory stone','Umber clay')):mineral(m,7,.0018,.15)
 if m.name.startswith('Sea glass'):mineral(m,15,.0008,.08)
 if m.name.startswith('Opal glass'):main(m).inputs['Emission Strength'].default_value=6
ivory=mat('Limewash',(.66,.596,.505))
timber=mat('Oiled oak',(.18,.087,.038),.43)
bronze=mat('Champagne',(.65,.34,.114),.31,.87)
mineral(timber,11,.001,.46)
mineral(ivory,3,.001,.14)
# Walls extend into the mirror, surrounding the model and generating bounced light.
box('Ceiling',(0,-.8,3.04),(8,6,.08),ivory)
box('Return',(2.04,-.84,1.5),(.09,4,3),ivory)
box('Opposite wall',(0,-3.2,1.5),(8,.09,3),ivory)
for j in range(23):
 box('Slat',(j*.037+.55,-3.11,1.5),(.032,.06,3),timber)
glass=mat('Daylight',(.85,.87,.85))
main(glass).inputs['Emission Color'].default_value=(.95,.965,1,1);main(glass).inputs['Emission Strength'].default_value=2.65
box('Window',(-.69,-3.12,1.62),(1.96,.05,2.35),glass)
for k in range(5):box('Frame',(-1.67+k*.49,-3.065,1.62),(.035,.055,2.42),ivory)
for k in range(3):box('Cross bar',(-.69,-3.065,.45+1.17*k),(2,.05,.038),ivory)
for k in range(4):box('Reveal',(-1.43+.47*k,-3.04,1.62),(.014,.02,2.39),timber)
for ob in s.objects:
 if ob.location.y < -3 or ob.name.startswith('Slat'):ob.visible_camera=False
for j in range(2):
 box('Shelf',(1.48,.37,1.03+j*.427),(.82,.23,.032),timber)
 box('Brass edging',(1.48,.252,1.03+j*.427),(.82,.009,.006),bronze)
 for t in range(3-j):
  for z,r,d,m in [(0,.067,.155,ivory),(.089,.068,.023,timber)]:
   bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=r,depth=d,location=(1.24+t*.162,.36,1.127+z+j*.427))
   bpy.context.object.data.materials.append(m)
   bevel=bpy.context.object.modifiers.new('Eased edge','BEVEL');bevel.width=.004;bevel.segments=3
# Side daylight, warm indirect bounce and highlights on the brass fittings.
light((-2.25,-1.45,2.24),(0,.21,.82),1.92,2.32,228,(1,.91,.795))
light((1.65,-1.09,2.43),(0,.19,.91),1.48,.85,56,(.82,.905,1))
light((-.2,-1.8,1.48),(0,.27,.76),.21,1.75,24,(1,.942,.842))
s.world=bpy.data.worlds.new('Sky');s.world.use_nodes=True;s.world.node_tree.nodes['Background'].inputs[0].default_value=(.47,.62,.79,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.29
sun=bpy.data.lights.new('Sun','SUN');sun.energy=2.25;sun.angle=.072;sun.color=(1,.798,.558)
obj=bpy.data.objects.new('Sun',sun);s.collection.objects.link(obj);obj.rotation_euler=Vector((1,.55,-.56)).to_track_quat('-Z','Y').to_euler()
# A real window grille casts a soft diagonal pattern.
for j in range(6):
 bar=box('West window',(-2.3,-2.24+j*.665,1.6),(.08,.073,3.3),ivory)
 bar.visible_camera=False
for ob in s.objects:
 if ob.location.y < -3 or ob.name.startswith('Slat'):ob.visible_camera=False
for j in range(2):
 bar=box('West mullion',(-2.3,-.96,1.75+j*.89),(.07,4,.096),ivory);bar.visible_camera=False
bpy.ops.object.camera_add()
c=s.camera=bpy.context.object;c.data.lens=50;c.data.dof.use_dof=True;c.data.dof.aperture_fstop=6.3;c.data.clip_start=.01
def camera(eye,focus):
 c.location=eye;c.rotation_euler=(Vector(focus)-c.location).to_track_quat('-Z','Y').to_euler();c.data.dof.focus_distance=(Vector(focus)-c.location).length
s.render.engine='CYCLES';s.cycles.sample_clamp_indirect=1.5;s.cycles.max_bounces=4;s.cycles.diffuse_bounces=2;s.cycles.glossy_bounces=3
s.cycles.use_denoising=False;s.cycles.use_adaptive_sampling=True;s.cycles.adaptive_threshold=.12
s.cycles.samples=int(args[2]);s.render.use_persistent_data=True
s.render.resolution_x=int(args[1]);s.render.resolution_y=int(args[1])*9//16;s.render.resolution_percentage=100
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=-.60
s.render.image_settings.file_format='PNG';s.render.image_settings.color_depth='16'
curve=json.load(open('src/showroom/studio/director.json'))['dolly']
for frame in range(int(args[3]),int(args[4])):
 # A physical orbit around the cabinet, then a separate macro dolly.
 k=(frame%61)/60;v=curve[round(k*240)]
 if frame<61:
  a=-.39*(1-v);r=6.11-.43*v
  camera((r*math.sin(a),.257-r*math.cos(a),1.48-.46*v),(0,.257,1.02))
 else:
  camera((.94-.64*v,-1.27-.23*v,1.25-.19*v),(.152-.175*v,.078,.74+.144*v))
 s.render.filepath=folder+'/f%03d.png'%frame
 bpy.ops.render.render(write_still=True)
