"""Record physically projected 3D frames using the same meshes, poses and shader as the site."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import base64,json,os,threading,sys,time,subprocess
class Quiet(SimpleHTTPRequestHandler):
 def __init__(self,*a,**k):super().__init__(*a,directory='public',**k)
 def log_message(self,*a):pass
dest=Path(sys.argv[1]).resolve()
dest.mkdir(exist_ok=True,parents=True)
retail='--store' in sys.argv
width=int(os.getenv('WIDTH',1280))
script=dest/'record.js'
subprocess.run(['node','atelier/record.mjs',str(script)],check=True)
shots=['hampton-24','cambridge-24'] if retail else sys.argv[2:] or [row['id'] for row in json.loads(Path('src/showroom/studio/data.json').read_text())['rows']]
modes=os.getenv('MODES','cabinet,combo,complete').split(',')
server=ThreadingHTTPServer(('127.0.0.1',0),Quiet)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 for id in shots:
  for mode in (['cabinet' if id=='hampton-24' else 'combo'] if retail else modes):
   base=dest/(id+'-'+mode)
   base.mkdir(exist_ok=True)
   if (base/('100.jpg' if retail else '60.jpg')).exists():continue
   start=time.monotonic()
   page=browser.new_page(viewport={'width':640,'height':360},reduced_motion='reduce')
   errors=[]
   page.on('pageerror',lambda e:errors.append(str(e)[:320]))
   page.on('console',lambda e:errors.append(e.text[:350]) if e.type=='error' else None)
   page.goto('http://127.0.0.1:%s/'%server.server_port)
   if retail:page.evaluate('window.visitStore=true')
   page.add_script_tag(path=str(script))
   try:
    actual=page.evaluate('([id,mode])=>window.prepare(id,mode)',[id,mode])
    assert actual==id
    for k in (range(101) if retail else range(0,61,int(os.getenv('STEP',2)))):
     raw=page.evaluate('([k,w])=>window.frameAt(k,w)',[k,width])
     (base/('%02d.jpg'%k)).write_bytes(base64.b64decode(raw.split(',')[1]))
     assert not errors,errors[:3]
   except Exception:
    print(errors[:4])
    raise
   finally:page.close()
   print(id,mode,round(time.monotonic()-start,2),'seconds',flush=True)
 browser.close()
server.shutdown()
script.unlink()
