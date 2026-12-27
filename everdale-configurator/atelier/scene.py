"""Generate the animated, editable room for one catalog width, from the original meshes.
Run with Blender 4.3 in the project root after node film/unpack.mjs ../shoot.
Only the hero views are baked. Use -a in a saved scene to compute every frame.
"""
import bpy,glob,os,sys,math,json,random,bmesh,struct
from mathutils import Vector,Matrix
from math import sin,cos,pi
args=sys.argv[sys.argv.index('--')+1:]
folder=os.path.abspath(args[0]);id=args[1]
model=id.title().replace('-','_');family=model.split('_')[0]
width=int(id.split('-')[1])*.0254
out=os.path.abspath(args[2]);os.makedirs(out,exist_ok=True)
W=int(args[3]);spp=int(args[4])
bpy.ops.wm.read_factory_settings(use_empty=True)
for f in [glob.glob('public/models/studio38/'+id+'-fallback*')[0],folder+'/'+model+'_room.glb.gltf',folder+'/'+model+'_top.glb.gltf']:
 bpy.ops.import_scene.gltf(filepath=os.path.abspath(f))
s=bpy.context.scene;s.frame_set(0)
product=list(s.objects)
for o in product:
 if o.animation_data:o.animation_data_clear()

random.seed(33)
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
 if m.name.startswith('Oak •'):
  p=main(m);tree=m.node_tree
  base=p.inputs['Base Color']
  if base.links:
   tex=base.links[0].from_socket
   curve=tree.nodes.new('ShaderNodeBrightContrast');curve.inputs['Contrast'].default_value=.08
   curve.inputs['Bright'].default_value=.002
   tree.links.new(tex,curve.inputs['Color']);sat=tree.nodes.new('ShaderNodeHueSaturation');sat.inputs['Saturation'].default_value=.84;tree.links.new(curve.outputs[0],sat.inputs['Color']);tree.links.new(sat.outputs['Color'],base)
   bump=tree.nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.32;bump.inputs['Distance'].default_value=.0008
   tree.links.new(tex,bump.inputs['Height']);tree.links.new(bump.outputs['Normal'],p.inputs['Normal'])
 if m.name.startswith('Champagne'):
  main(m).inputs['Base Color'].default_value=(.59,.328,.119,1)
  main(m).inputs['Roughness'].default_value=.27
 if m.name.startswith('Silver mirror'):
  p=main(m);p.inputs['Roughness'].default_value=.037;p.inputs['Metallic'].default_value=1;p.inputs['Base Color'].default_value=(.88,.89,.89,1)
 if m.name.startswith('Lacquer'):mineral(m,180,.00014,.032)
 if m.name.startswith(('Limestone','Plaster','Ivory stone','Umber clay')):mineral(m,6,.0012,.13)
 if m.name.startswith('Sea glass'):mineral(m,15,.0008,.08)
 if m.name.startswith('Opal glass'):main(m).inputs['Emission Strength'].default_value=7
ivory=mat('Limewash',(.66,.596,.505))
timber=mat('Oiled oak',(.18,.087,.038),.43)
bronze=mat('Champagne',(.65,.34,.114),.31,.87)
mineral(timber,11,.001,.46)
mineral(ivory,3,.001,.14)
def emit(m,k,col=(1,.79,.52)):
 main(m).inputs['Emission Color'].default_value=(*col,1)
 main(m).inputs['Emission Strength'].default_value=k
 return m
lightoak=mat('Brushed ash',(.44,.277,.14),.61)
iron=mat('Burnished iron',(.048,.027,.012),.45,.5)
chalk=mat('Chalk bisque',(.771,.689,.539),.6)
moss=mat('Fern glaze',(.153,.184,.112),.22)
fibre=mat('Flax weave',(.456,.32,.213),.93)
linen=mat('Cotton',(.87,.794,.65),.82)
ink=mat('Carbon',(.052,.041,.029),.41)
leaf1=mat('Olive',(.071,.114,.024),.59)
leaf2=mat('Olive silver',(.186,.239,.081),.58)
terra=mat('Earth',(.321,.145,.081))
amber=mat('Amber glass',(.18,.058,.014),.18)
led=emit(mat('Contour',(.87,.69,.45)),3)
day=emit(mat('Veiled daylight',(.81,.84,.83)),2.3,(1,.98,.915))
for m,scale,intensity in [(fibre,138,.4),(linen,260,.19),(lightoak,14,.22),(chalk,75,.12),(terra,9,.18)]:
 mineral(m,scale,.0008,intensity)
accent={'Cottage':moss,'Craye':ink,'Hamlet':terra,'Hampton':moss,'Stafford':timber,'Cambridge':iron}[family]
# Build repeated details directly as geometry, in metres.
def mesh(name,vs,faces,m,smooth=False):
 d=bpy.data.meshes.new(name);d.from_pydata(vs,[],faces);d.materials.append(m)
 if smooth:
  for f in d.polygons:f.use_smooth=True
 o=bpy.data.objects.new(name,d);s.collection.objects.link(o);return o
def edge(o,w=.005):
 q=o.modifiers.new('Rounded arris','BEVEL');q.width=w;q.segments=3;q.harden_normals=True
 return o
def block(name,v,d,m,w=0):
 x,y,z=v;a,b,c=[t*.5 for t in d]
 o=mesh(name,[(x+i*a,y+j*b,z+k*c) for i in(-1,1) for j in(-1,1) for k in(-1,1)],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],m)
 return edge(o,w) if w else o
def turned(x,y,z,profile,m,n=32,name='Ceramic'):
 v=[(x+cos(i*2*pi/n)*r,y+sin(i*2*pi/n)*r,z+h) for r,h in profile for i in range(n)]
 f=[(j*n+i,j*n+(i+1)%n,j*n+(i+1)%n+n,j*n+i+n) for j in range(len(profile)-1) for i in range(n)]
 return mesh(name,v,f,m,True)
def jar(x,y,z,r,h,m=chalk):
 turned(x,y,z,[(0,0),(r*.9,0),(r,.007),(r,h-.008),(.89*r,h),(0,h)],m)
 turned(x,y,z+h,[(0,0),(r,0),(r,.014),(.95*r,.018),(0,.018)],lightoak)
def vase(x,y,z,r,h,m):
 turned(x,y,z,[(0,0),(.76*r,0),(.97*r,.11*h),(r,.43*h),(.93*r,.61*h),(.58*r,.77*h),(.46*r,.82*h),(.46*r,h),(.38*r,h),(.38*r,.78*h),(.75*r,.35*h),(0,.15*h)],m,44,'Stoneware')
def twig(a,b,r,m=timber):
 u=Vector(b)-Vector(a);axis=u.normalized();t=axis.orthogonal().normalized();v=axis.cross(t)
 mesh('Stem',[tuple(Vector(c)+rr*(t*cos(i*pi/3)+v*sin(i*pi/3))) for c,rr in [(a,r),(b,r*.55)] for i in range(6)],[(i,(i+1)%6,(i+1)%6+6,i+6) for i in range(6)],m,True)
def sprays(x,y,z,h,branches):
 origin=Vector((x,y,z));rng=random.Random(5)
 verts=[[],[]];faces=[[],[]]
 for b in range(branches):
  a=b*2.396;t=Vector((cos(a),sin(a),0));k=Vector((-sin(a),cos(a),0))
  tip=origin+h*(Vector((0,0,rng.uniform(.67,1)))+t*rng.uniform(.12,.33))
  mid=origin.lerp(tip,.46)+k*h*.04
  twig(origin,mid,h*.006);twig(mid,tip,h*.003)
  for j in range(4):
   p=mid.lerp(tip,j*.245)
   d=(t*.5+k*(1 if j%2 else -1)*.75+Vector((0,0,rng.random()*.8)))
   e=p+h*d*rng.uniform(.12,.23);twig(p,e,h*.002)
   for q in range(8):
    stem=p.lerp(e,.14+q*.12)
    vec=(d*.6+t*(.64 if q%2 else -.64)+Vector((0,0,rng.uniform(-.42,.83)))).normalized()
    size=rng.uniform(.062,.108)*max(.79,h);l=vec*size
    rib=vec.cross(Vector((0,1,.44))).normalized()*size*.176
    center=stem+l*.45;tip2=stem+l-Vector((0,0,size*.15))
    i=int(rng.random()<.3);n=len(verts[i])
    verts[i].extend([stem,center+rib,tip2,center-rib,center+Vector((0,0,.007))])
    faces[i].extend([(n,n+1,n+4),(n+4,n+1,n+2),(n,n+4,n+3),(n+3,n+4,n+2)])
 for i in [0,1]:mesh('Olive branches',verts[i],faces[i],[leaf1,leaf2][i],True)
# Window wall, timber shutters and outdoor planting reflected in the mirror
block('Coffer',(0,-2.59,3.0),(12,7,.1),ivory)
block('South return',(0,-3.75,1.49),(12,.08,3.2),ivory)
block('East return',(2.56,-1.54,1.49),(.12,4.4,3.2),ivory)
block('Glazing',(-.39,-3.66,1.61),(3.18,.035,2.36),day)
for i in range(7):
 block('Bronze casing',(-1.98+i*.53,-3.61,1.61),(.032,.06,2.45),iron)
for z in [.43,2.18,2.79]:block('Transom',(-.39,-3.61,z),(3.24,.06,.035),iron)
for i in range(36):block('Millwork',(1.26+i*.036,-3.64,1.5),(.032,.07,3),timber)
block('Lightwell',(1.775,-3.486,1.49),(.97,.02,2.28),day)
for i in range(4):block('Lightwell',(1.295+i*.32,-3.45,1.49),(.019,.05,2.32),timber)
for j in range(6):block('Exterior jamb',(-2.63,-2.36,2.76-j*.327),(.05,4.94,.074),timber)
for sign in [-1,1]:
 block('Skirting',(sign*2.52,.481,.047),(2.99,.088,.098),ivory,.003)
for o in s.objects:
 if o.name.startswith(('Lightwell','Coffer')):o.visible_camera=False
 if o.name.startswith('Coffer'):o.visible_shadow=False
for i in range(8):block('Fluted jamb',(2.433,-.06-i*.043,1.52),(.056,.022,3),lightoak)
# Low morning sun filters through a freestanding screen
for i in range(7):
 block('Exterior jamb',(-2.64,-3.75+i*.708,1.54),(.075,.065,3.2),timber)
for z in [.22,1.28,2.43,2.9]:block('West rail',(-2.64,-1.6,z),(.07,4.47,.079),timber)
for o in s.objects:
 if o not in product and o.name.startswith(('Coffer','South return','Glazing','Bronze casing','Transom','Millwork','Exterior jamb','West rail')):o.visible_camera=False
# A planted corner with a fluted pot, limestone bench, and woven bath textiles
x=-1.296;y=.083
turned(x,y,.001,[(0,0),(.138,0),(.176,.28),(.178,.311),(.165,.317),(.159,.255),(0,.26)],chalk,64,'Fluted planter')
for i in range(52):
 a=i*2*pi/52;twig((x+.137*cos(a),y+.137*sin(a),.012),(x+.177*cos(a),y+.177*sin(a),.31),.0055,lightoak)
sprays(x,y,.24,1.29,12)
# Warm fitted oak niche with metal inlays. The cabinet stays centered.
for x in [1.013,1.884]:
 block('Reveal',(x,.353,1.318),(.045,.297,2.635),timber,.004)
 block('Reveal trim',(x,.201,1.318),(.009,.007,2.632),bronze)
block('Niche',(1.45,.489,1.32),(.84,.035,2.64),ivory)
for j,z in enumerate([.082,.535,.952,1.407,1.875,2.311,2.623]):
 block('Oak shelf',(1.45,.354,z),(.832,.3,.037),timber,.004)
 block('Brass edge',(1.45,.201,z),(.822,.006,.004),bronze)
 block('Under light',(1.45,.399,z-.021),(.807,.016,.005),led)
 if j in [0,1]:
  for k in range(2 if j==1 else 1):
   xx=1.25+.386*k if j else 1.455
   if j:
    for l in range(3-k):
     block('Rolled linen',(xx+.014*sin(l*3+k*2),.326,z+.061+l*.082),(.332,.263,.084),[linen,fibre,linen][l],.037)
   else:
    block('Rush basket',(xx,.326,z+.184),(.692,.26,.332),fibre,.021)
    for l in range(25):block('Reed',(xx,.186,z+.044+l*.012),(.68,.011,.007),lightoak,.003)
 if j==2:
  for k in range(3):jar(1.15+.143*k,.323,z+.019,.058,.192-k*.028)
  vase(1.695,.333,z+.019,.098,.293,accent)
 if j==3:
  vase(1.218,.34,z+.019,.094,.199,terra)
  sprays(1.218,.34,z+.18,.238,4)
  for k in range(2):
   xx=1.546+k*.128;zz=z+.019
   turned(xx,.305,zz,[(0,0),(.05,0),(.052,.162),(.025,.185),(.025,.206),(0,.206)],amber)
   block('Label',(xx,.253,zz+.094),(.056,.003,.081),chalk)
   block('Pump',(xx,.305,zz+.22),(.033,.033,.036),bronze)
 if j==4:
  for k in range(2):vase(1.289+.274*k,.34,z+.019,.118-.024*k,.342-.128*k,[moss,chalk][k])
 if j==5:
  for k in range(4):jar(1.168+.178*k,.324,z+.019,.072,.151,accent if k==0 else chalk)
# A towel ladder and a woven runner set the eye level
for x in [-1.98,-1.57]:
 twig((x,.105,0),(x,.488,1.96),.024,timber)
for z in [.256,.635,1.015,1.396,1.749]:
 twig((-2,.105+.194*z,z),(-1.55,.105+.194*z,z),.017,bronze)
for j in range(2):
 z=1.408-j*.755
 block('Hand towel',(-1.77,.072+.194*z,z-.237),(.291,.028,.49),[linen,fibre][j],.012)
 for k in range(2):block('Border',(-1.77,.056+.194*z,z-.426-k*.018),(.29,.004,.007),accent)
block('Linen runner',(0,-.726,.004),(1.43,.53,.009),fibre,.004)
for j in range(2):
 for k in range(5):
  block('Woven detail',((1 if j else -1)*(.61+.015*k),-.726,.009),(.005,.526,.002),linen)
for n in range(2):
 for j in range(46):block('Fringe',((1 if n else -1)*.73,-.986+.0116*j,.003),(.04,.004,.003),fibre)
# Warm side key and cooler ceiling fill
light((-2.32,-1.46,2.39),(0,.21,.82),1.68,2.16,124,(1,.905,.78))
light((2,-1.52,2.46),(0,.19,.91),1.41,1.02,49,(.78,.879,1))
light((-.21,-2.45,1.74),(0,.27,.76),.35,1.75,19,(1,.952,.869))
s.world=bpy.data.worlds.new('Sky');s.world.use_nodes=True
bg=s.world.node_tree.nodes['Background'];bg.inputs[0].default_value=(.51,.643,.82,1);bg.inputs[1].default_value=.265
sun=bpy.data.lights.new('Morning','SUN');sun.energy=5.15;sun.angle=.039;sun.color=(1,.793,.531)
obj=bpy.data.objects.new('Raking sunlight',sun);s.collection.objects.link(obj);obj.rotation_euler=Vector((1,.705,-.509)).to_track_quat('-Z','Y').to_euler()
# Separate original grouped hardware without changing any cabinet geometry
def remove_faces(o,test):
 d=o.data;bm=bmesh.new();bm.from_mesh(d)
 faces=[f for f in bm.faces if test(d.materials[f.material_index].name,[o.matrix_world@v.co for v in f.verts])]
 bmesh.ops.delete(bm,geom=faces,context='FACES')
 bm.to_mesh(d);bm.free()
def isMirror(m,vs):
 return m.startswith('Silver') or (m.startswith(('Brushed brass','Smoked oak','Blackened bronze')) and all(abs(v.x)<.364 and v.z>1.13 and v.z<2.02 and .495<v.y<.537 for v in vs))
def back(m,vs):
 return family in ['Cambridge','Hamlet'] and m.startswith('Limestone') and all(abs(v.x)<width/2+.022 and .897<v.z<1.104 and .525<v.y<.54 for v in vs)
def duplicate(o,tag):
 q=o.copy();q.data=o.data.copy();s.collection.objects.link(q);q.name=tag;return q
arch=s.objects['ENV_Architecture'];remove_faces(arch,back)
plain=duplicate(arch,'Without mirror');remove_faces(plain,isMirror)
vessel=s.objects['ENV_BasinTap'];basin=duplicate(vessel,'Without mixer');remove_faces(basin,lambda m,v:m.startswith('Satin'))
counter=[o for o in product if o.name.startswith(('ENV_Tray','ENV_Soap','ENV_Vase','ENV_StoneTop'))]
# Gallery print above the display and in the area reserved for a future mirror
art=[]
art.append(block('Canvas',(0,.503,1.579),(.52,.035,.647),linen))
for i in (-1,1):
 art.append(block('Rail',(0,.478,1.579+i*.321),(.535,.03,.014),timber,.002))
 art.append(block('Stile',(i*.26,.478,1.579),(.014,.03,.648),timber,.002))
for z,r,offset,m,j in [(1.678,.092,.047,terra,0),(1.417,.154,-.073,accent,1),(1.393,.131,.103,lightoak,2)]:
 points=[(offset+r*cos(a*2*pi/56),.481-.002*j,max(1.29,z+r*sin(a*2*pi/56))) for a in range(56)]
 art.append(mesh('Abstract',points,[tuple(range(56))],m))
# Export only the additional dressing for the browser. The cabinet, basin, and
# room use the exact GLBs already in the viewer. Coordinates are millimetres.
s.frame_set(0)
def exportSet():
 import gzip
 deps=bpy.context.evaluated_depsgraph_get()
 bank={}
 for o in s.objects:
  if o in product or o in (plain,basin) or o.type!='MESH' or not o.visible_camera:continue
  ob=o.evaluated_get(deps);g=ob.data
  m=g.materials[0];key=(m.name,1 if o in art else 0)
  vs,idx=bank.setdefault(key,([],[]))
  off=len(vs);vs.extend([(round(v.x*1000),round(v.z*1000),round(-v.y*1000)) for v in (ob.matrix_world@p.co for p in g.vertices)])
  g.calc_loop_triangles()
  idx.extend([tuple(q+off for q in t.vertices) for t in g.loop_triangles])
 buf=bytearray();desc=[]
 for (name,group),(vs,idx) in bank.items():
  m=main(bpy.data.materials[name]);c=m.inputs['Base Color'].default_value[:3]
  desc.append([name,group,list(c),m.inputs['Roughness'].default_value,m.inputs['Metallic'].default_value,len(vs),len(idx)])
  for v in vs:buf.extend(struct.pack('<hhh',*v))
  for t in idx:buf.extend(struct.pack('<HHH',*t))
 b=json.dumps(desc,separators=(',',':')).encode()
 with gzip.open(out+'/'+family.lower()+'-decor.bin','wb',compresslevel=6) as f:
  f.write(struct.pack('<I',len(b)));f.write(b);f.write(b' '*(len(b)%2));f.write(buf)
exportSet()
bpy.ops.object.camera_add()
c=s.camera=bpy.context.object
c.data.sensor_fit='VERTICAL';c.data.sensor_height=24;c.data.lens=24/(2*math.tan(math.radians(16)))
c.data.clip_start=.01;c.data.clip_end=50
s.render.engine='CYCLES';s.cycles.sample_clamp_indirect=1.21;s.cycles.max_bounces=3;s.cycles.diffuse_bounces=2;s.cycles.glossy_bounces=2
s.cycles.use_denoising=False;s.cycles.use_adaptive_sampling=True;s.cycles.adaptive_threshold=.08
s.cycles.samples=spp;s.render.use_persistent_data=True
s.render.resolution_x=W;s.render.resolution_y=W*9//16;s.render.resolution_percentage=100
s.render.fps=30;s.frame_start=1;s.frame_end=183
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=-.46
s.render.image_settings.file_format='PNG';s.render.image_settings.color_depth='16';s.render.image_settings.color_mode='RGB';s.render.image_settings.compression=8
curve=json.load(open('src/showroom/studio/director.json'))['orbit']
modes=['complete','cabinet','combo']
paths={}
for i,mode in enumerate(modes):
 seq=[]
 start=i*61+1
 s.timeline_markers.new(mode,frame=start)
 for ob,vis in [(arch,i==0),(plain,i!=0),(vessel,i==0),(basin,i==2)]+[(p,i!=1) for p in counter]+[(p,i!=0) for p in art]:
  for prop in ['hide_render','hide_viewport']:
   setattr(ob,prop,not vis);ob.keyframe_insert(data_path=prop,frame=start)
 for frame in range(61):
  v=curve[frame*4]
  a=-.39*(1-v);el=.126*(1-v)
  z=[1.012,.694,.776][i];r=[5.38,4.25,4.43][i]
  target=Vector((0,.246,z));eye=target+Vector((r*sin(a)*cos(el),-r*cos(a)*cos(el),r*sin(el)))
  c.location=eye;c.rotation_euler=(target-eye).to_track_quat('-Z','Y').to_euler()
  c.keyframe_insert(data_path='location',frame=start+frame)
  c.keyframe_insert(data_path='rotation_euler',frame=start+frame)
  seq.append([round(a,7),round(el,7),r,z])
 paths[mode]=seq
s.frame_set(1)
if 'save' in args:
 bpy.context.preferences.filepaths.save_version=0
 s.render.filepath='//output/'+id+'-'
 s.cycles.samples=256;s.render.resolution_x=3840;s.render.resolution_y=2160;s.cycles.adaptive_threshold=.014
 s.render.use_persistent_data=False
 bpy.ops.file.pack_all()
 bpy.ops.wm.save_as_mainfile(filepath=out+'/'+id+'.blend',compress=True)
 s.cycles.samples=spp;s.render.resolution_x=W;s.render.resolution_y=W*9//16;s.cycles.adaptive_threshold=.08;s.render.use_persistent_data=True
with open(out+'/camera.json','w') as f:json.dump(paths,f,separators=(',',':'))
for frame in map(int,args[5].split(',')):
 s.frame_set(frame+1)
 s.render.filepath=out+'/'+id+'-'+modes[frame//61]+'-%02d.png'%(frame%61)
 print('SHOT',s.render.filepath,flush=True)
 bpy.ops.render.render(write_still=True)
