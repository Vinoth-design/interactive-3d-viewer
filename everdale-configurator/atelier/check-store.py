"""Validate all assembled, self-contained retail scenes without saving over them."""
import bpy,json,sys
from pathlib import Path
dest=Path(sys.argv[sys.argv.index('--')+1])
ids=set(r['id'] for r in json.loads(Path('src/showroom/studio/data.json').read_text())['rows'])
for package,total,n in [('cabinet',3,6),('combo',4,4)]:
    covered=set()
    files=sorted(dest.glob(package+'*.blend'))
    assert len(files)==total
    for path in files:
        bpy.ops.wm.open_mainfile(filepath=str(path.resolve()))
        s=bpy.context.scene
        assert s.render.engine=='CYCLES' and s.camera.animation_data
        assert s.render.resolution_x==3840 and s.render.resolution_y==2160
        markers=sorted(s.timeline_markers,key=lambda t:t.frame)
        assert len(markers)==n and len(set(t.name.split('-')[0] for t in markers))==n
        assert all(im.source!='FILE' or not im.filepath or im.packed_file for im in bpy.data.images)
        for i,t in enumerate(markers):
            covered.add(t.name)
            a=s.collection.children['Display %02d · %s'%(i+1,t.name)]
            objects=[x.name for x in a.objects]
            assert any(x.startswith('WEB_Door') for x in objects)
            for name in ['ENV_StoneTop','Without mixer']:
                assert any(x.startswith(name) for x in objects)==(package=='combo')
            assert not any(x.startswith(('ENV_BasinTap','ENV_Architecture')) for x in objects)
            s.frame_set(t.frame+120)
            assert abs(s.camera.matrix_world.translation.x-i*2.12)<.002
        print('VERIFIED',path.stem,s.frame_end,[t.name for t in markers],flush=True)
    assert covered==ids,covered
