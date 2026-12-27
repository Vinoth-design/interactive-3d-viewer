"""Extract closed, static display meshes from the 13 private Blender masters.
Y-up, millimetres. Only the active display needs full hardware and mechanisms.
"""
import bpy,bmesh,sys,json,struct,gzip
from pathlib import Path
source = Path(sys.argv[sys.argv.index('--')+1])
out = Path('public/models/studio38/bays.bin')
models = json.loads(Path('src/showroom/studio/data.json').read_text())['rows']
payload=bytearray()
table={}
for row in models:
    key=row['id']
    bpy.ops.wm.open_mainfile(filepath=str((source/(key+'.blend')).resolve()))
    scene=bpy.context.scene
    scene.frame_set(123)
    table[key]=[]
    for section in ['cabinet','top']:
        vs=[];indices=[];lookup={}
        for obj in scene.objects:
            if obj.type!='MESH': continue
            if section=='cabinet':
                if not obj.name.startswith('WEB_') or obj.name.startswith('WEB_Carrier'):continue
            elif obj.name not in ['Without mixer','ENV_StoneTop']:continue
            geo=obj.data
            keep=[]
            for m in geo.materials:
                keep.append(next((i for i,p in enumerate(['Oak','Lacquer','Champagne','White','Porcelain','Ivory']) if m and m.name.startswith(p)), -1))
            bm=bmesh.new();bm.from_mesh(geo)
            bmesh.ops.delete(bm,geom=[f for f in bm.faces if keep[f.material_index]<0],context='FACES')
            bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.00055)
            bmesh.ops.dissolve_limit(bm,angle_limit=.18,verts=list(bm.verts),edges=list(bm.edges),delimit={'MATERIAL'})
            bm.transform(obj.matrix_world)
            bmesh.ops.triangulate(bm,faces=list(bm.faces))
            for f in bm.faces:
                col=keep[f.material_index]
                ids=[]
                for v in f.verts:
                    x,y,z=v.co
                    t=(round(x*1000),round(z*1000),-round(y*1000),col)
                    if t not in lookup:
                        lookup[t]=len(vs)
                        vs.append(t)
                    ids.append(lookup[t])
                if len(set(ids))==3:indices.extend(ids)
            bm.free()
        assert 0<len(vs)<65536
        table[key].append([len(vs),len(indices)])
        for t in vs:payload.extend(struct.pack('<hhhh',*t))
        payload.extend(struct.pack('<%dH'%len(indices),*indices))
    print('CLOSED',key,table[key],flush=True)
head=json.dumps(table).encode()
with gzip.open(out,'wb',compresslevel=7) as f:f.write(struct.pack('<I',len(head))+head+b' '*(len(head)%2)+payload)
