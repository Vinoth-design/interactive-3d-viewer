"""Animated retail master with the same display dimensions as the web aisle.
From the website folder use blender -b -P atelier/store.py -- ../Scenes ../retail combo
"""
import bpy,os,json,random,math,sys
from pathlib import Path
from math import pi,sin,cos
from mathutils import Vector
src,out,package,*rest=sys.argv[sys.argv.index('--')+1:]
out=Path(out).resolve()
out.mkdir(parents=True,exist_ok=True)
combo=package.startswith('combo')
layouts = {
    'cabinet': ['hampton-24','craye-48','cambridge-24','hamlet-30','stafford-24','cottage-30'],
    'cabinet-2': ['hampton-30','craye-60','cambridge-30','hamlet-30','stafford-48','cottage-48'],
    'cabinet-3': ['hampton-30','craye-60','cambridge-48','hamlet-30','stafford-48','cottage-60'],
    'combo': ['cambridge-24','craye-48','hamlet-30','cottage-30'],
    'combo-2': ['cottage-48','hampton-24','stafford-24','cambridge-30'],
    'combo-3': ['cambridge-48','craye-60','hamlet-30','cottage-60'],
    'combo-4': ['cottage-60','hampton-30','stafford-48','cambridge-48'],
}
ids=layouts[package]
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
random.seed(425)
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
step=2.12
length=(len(ids)-1)*step
end=length+5.02;start=-6.25
for i,key in enumerate(ids):
    with bpy.data.libraries.load(str((Path(src)/(key+'.blend')).resolve()),link=False) as (a,b):
        b.objects=[n for n in a.objects if n.startswith('WEB_') or (combo and n in ['Without mixer','ENV_StoneTop'])]
    collection=bpy.data.collections.new('Display %02d · %s'%(i+1,key))
    s.collection.children.link(collection)
    for ob in b.objects:
        ob.animation_data_clear();ob.hide_render=False;ob.hide_viewport=False
        collection.objects.link(ob)
        ob.location.x+=i*step
    print('Mounted',key,flush=True)
stone=mat('Honed travertine',(.325,.235,.18),.175)
mineral(stone,4,.0004,.21)
cove=emit(mat('Cove',(.92,.67,.32)),8,(1,.61,.265))
sage=mat('Sea glass',(.265,.345,.226),.27);mineral(sage,8,.001,.23)
base=mat('Cocoa',(.058,.024,.012),.52)
plaster=mat('Sandstone',(.549,.384,.244),.62);mineral(plaster,3,.0015,.21)
for i in range(-6,14):
    for j in range(5):
        block('Stone floor',(i*1.12,-j*1.12,-.029),(1.117,1.117,.055),stone,.001)
block('Ceiling',((end+start)/2,-1.92,2.844),(end-start,5.1,.08),ivory)
block('Display wall',((end+start)/2,.688,1.4),(end-start,.12,2.83),base)
for j in range(-2,len(ids)+2):
    x=j*step
    for k in range(-23,24):
        if (not combo and abs(k)<18):continue
        bottom=1.945 if combo and abs(k)<19 and 0<=j<len(ids) else 0
        block('Walnut fin',(x+.045*k,.579,(bottom+2.78)*.5),(.034,.09,2.78-bottom),timber,.002)
    if j<0 or j>=len(ids):continue
    rise=1.93 if combo else 2.58
    half=.85 if combo else .798
    block('Feature stone',(x,.586,rise*.5),(2*half,.069,rise),[sage,ivory,plaster,ivory][j%4] if combo else plaster)
    if combo and j==0:
        for n in range(-14,15):
            block('Glazed tile',(x+n*.058,.548,rise*.5),(.056,.006,rise),sage,.001)
    for d in (-1,1):
        block('Edge brass',(x+d*half,.525,rise/2),(.016,.07,rise),bronze)
        block('Vertical glow',(x+d*(half-.013),.516,rise/2),(.008,.01,rise),cove)
    block('Reveal',(x,.49,rise),(2*half,.105,.029),bronze)
    block('Wash light',(x,.49,rise-.022),(2*half,.016,.012),cove)
    light((x,.43,rise-.05),(x,.56,rise-.42),1.46,.052,19,(1,.61,.26))
    light((x,-1.24,2.69),(x,.14,.54),.62,.42,43,(1,.822,.593))
    if combo:
        x1=x-min(.974,int(ids[j].split("-")[1])*.0127+.206)
        vase(x1,.095,0,.101,.30,lightoak)
        sprays(x1,.095,.29,.44,5)
for d in [start,end]:
    block('End wall',(d,-1.94,1.4),(.12,5.12,2.86),ivory)
    for i in range(47):block('End screen',(d+(.111 if d<0 else -.111),-.1-i*.076,1.4),(.102,.045,2.8),timber)
for z in [0,2.75]:
    block('Glazing rail',((start+end)/2,-3.53,z),(end-start,.085,.096),ink)
block('Lighting rail',((start+end)/2,-1.18,2.793),(end-start,.055,.062),iron)
for j in range(-5,12):
    x=j*1.07
    block('Window frame',(x,-3.53,1.4),(.048,.082,2.8),ink)
    block('Transom',(x,-3.53,2.19),(1.08,.082,.039),ink)
    turned(x,-1.18,2.57,[(0,0),(.054,0),(.054,.156),(.014,.161),(.014,.222)],iron,24,'Cylinder spot')
    turned(x,-1.18,2.569,[(0,0),(.047,0)],cove,24,'Luminaire')
    if j%2==0:
        light((x,-3.2,1.76),(x,.5,.86),1.85,2.2,62,(1,.948,.849))
# A staggered leaf screen casts broken afternoon light through the panes.
for k in range(560):
    x=random.uniform(start-2,end);y=random.uniform(-4.1,-3.74);z=random.uniform(.9,3.32)
    if sin(x*4+3*z)+cos(x+z*4)>.65: continue
    for q in range(5):
        a=random.random()*6.28;r=random.uniform(.041,.108);u=x+random.uniform(-.21,.21);v=z+random.uniform(-.2,.2)
        leaf=mesh('Canopy',[(u+r*cos(a+j*1.047),y,v+r*.59*sin(a+j*1.047)) for j in range(6)],[(0,1,2,3,4,5)],leaf1)
        leaf.visible_camera=False
block('Garden',((end+start)/2,-6,-.067),(25,8,.10),moss)
for i in range(10):
    x=i*2.1-7
    twig((x,-5.8,0),(x+.22,-5.7,1.6),.115)
    sprays(x,-5.8,.1,3.86,16)
for x in [-.14,3.92,8.2,11.83]:
    y=-3.087
    turned(x,y,0,[(0,0),(.208,0),(.312,.355),(.3,.545),(.251,.6),(.226,.6),(.226,.56),(0,.56)],chalk,48,'Limestone planter')
    twig((x,y,.54),(x-.095,y+.068,1.49),.052)
    sprays(x-.095,y+.068,.99,1.626,19)
s.world=bpy.data.worlds.new('Winter sky');s.world.use_nodes=True
bg=s.world.node_tree.nodes['Background'];bg.inputs[0].default_value=(.859,.933,1,1);bg.inputs[1].default_value=.41
sun=bpy.data.lights.new('Sun','SUN');sun.energy=13.9;sun.angle=.041;sun.color=(1,.809,.59)
obj=bpy.data.objects.new('Slant daylight',sun);s.collection.objects.link(obj)
obj.rotation_euler=Vector((.508,1,-.483)).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add()
c=s.camera=bpy.context.object
c.data.clip_start=.82
c.data.sensor_fit='VERTICAL';c.data.sensor_height=24;c.data.lens=24/(2*math.tan(math.radians(16)))
curve=json.loads(Path('src/showroom/studio/director.json').read_text())['orbit']
s.render.fps=30;s.frame_start=1
frame=0
def move(x,angle,r,tilt,shift):
    global frame
    frame+=1
    target=Vector((x,.246,.785))
    c.location=target+Vector((sin(angle)*r*cos(tilt),-cos(angle)*r*cos(tilt),r*sin(tilt)))
    c.rotation_euler=(target-c.location).to_track_quat('-Z','Y').to_euler()
    c.data.shift_x=shift
    c.data.keyframe_insert('shift_x',frame=frame)
    c.keyframe_insert('location',frame=frame);c.keyframe_insert('rotation_euler',frame=frame)
for i in range(len(ids)):
    angle=-1.145 if i<len(ids)/2 else 1.145
    if i:
        prev=-1.145 if i-1<len(ids)/2 else 1.145
        for t in curve[::3]:
            yaw=prev*(1-t)+angle*t
            move((i-1+t)*step,yaw,3.46+.96*abs(yaw)/1.145,.114,-.36*yaw)
    s.timeline_markers.new(ids[i],frame=frame+1)
    for track in [curve,curve[::-1]]:
        for t in track[::2]:move(i*step,angle*(1-t),4.42-.84*t,.114*(1-t),-.36*angle*(1-t))
s.frame_end=frame;s.frame_set(1)
s.render.engine='CYCLES';s.cycles.samples=192;s.cycles.use_adaptive_sampling=True;s.cycles.adaptive_threshold=.015
s.cycles.max_bounces=4;s.cycles.diffuse_bounces=2;s.cycles.glossy_bounces=2
s.cycles.sample_clamp_indirect=2.4;s.cycles.use_denoising=False
s.render.resolution_x=3840;s.render.resolution_y=2160;s.render.resolution_percentage=100
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=-.46
s.render.filepath='//frames/'+package+'-';s.render.image_settings.file_format='PNG';s.render.image_settings.color_depth='16'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(out/(package+'.blend')),compress=True)
if rest:
    s.cycles.samples=int(rest[1]);s.render.resolution_x=int(rest[0]);s.render.resolution_y=int(rest[0])*9//16
    s.render.filepath=str(out/(package+'.png'))
    bpy.ops.render.render(write_still=True)
