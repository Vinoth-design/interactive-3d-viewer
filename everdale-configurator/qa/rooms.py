"""Check all product/package pairs in the compiled showroom and optional portable file."""
from pathlib import Path
import json,os,sys
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
base='http://127.0.0.1:4173/showroom'
if 'file' in sys.argv:base=(root.parent/'Vanity_Store.html').resolve().as_uri()+'#/showroom'
rows=json.loads((root/'src/showroom/studio/data.json').read_text())['rows']
ids=[item['id'] for item in rows]
subset=[x for x in sys.argv if x in ids]
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 p=browser.new_page(reduced_motion='reduce')
 p.set_default_timeout(85000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)[:175]))
 p.on('response',lambda r:errors.append(str(r.status)+' '+r.url[:86]) if r.status>=400 and ('mini' not in r.url or not subset) else None)
 p.on('console',lambda e:errors.append(e.text[:145]) if e.type=='error' and 'Failed to load resource' not in e.text else None)
 count=0
 for k,mode in enumerate(['cabinet','combo','complete']):
  w,h=[(390,844),(1280,800),(768,1024)][k]
  p.set_viewport_size({'width':w,'height':h})
  selections=subset or ids
  p.goto(base+'/view?mode='+mode+'&model='+selections[0])
  p.wait_for_selector('.liveRoot[data-ready=true]')
  p.evaluate("window.sharedCanvas=document.querySelector('#stage canvas')")
  for i,id in enumerate(selections):
   row=next(r for r in rows if r['id']==id)
   collection=row['collection']
   model='.liveRoot[data-ready=true][data-model="'+id+'"]'
   if not p.locator(model).count():
    if p.locator('.info h1').text_content().strip()!=collection:
     p.locator('.rail button',has_text=collection).click()
     p.wait_for_selector('.liveRoot[data-ready=true][data-model^="'+collection.lower()+'-"]')
   if mode!='complete':
    p.wait_for_selector('#stage[data-store="'+mode+'"]')
    stations=p.locator('#stage').get_attribute('data-bays').split()
    assert len(stations)==len(set(stations))==(6 if mode=='cabinet' else 4)
    assert len(set(s.split('-')[0] for s in stations))==len(stations)
   else:assert not p.locator('#stage[data-store]').count()
   p.click('.info .gold')
   p.wait_for_selector('#stage[data-camera=front]')
   if not p.locator(model).count():
    p.locator('.widthButtons button',has_text=str(row['width_in'])).click()
    p.wait_for_selector(model)
   p.wait_for_selector('#stage[data-camera=front][data-lighting=cycles]')
   assert p.evaluate("document.querySelector('#stage canvas')===window.sharedCanvas")
   if mode!='complete':
    assert id in p.locator('#stage').get_attribute('data-bays').split()
   assert p.locator('#set').evaluate('(s)=>s.selectedIndex')==2-k
   assert p.locator('#grid36 button').count()==2+row['drawers']
   assert p.locator('#topPanel').evaluate('e=>e.hidden')==(k==0)
   assert p.locator('#fixtures').evaluate('e=>e.hidden')==(k!=2)
   assert p.evaluate('document.documentElement.scrollWidth')<=w+1
   if 'films' in sys.argv:
    p.click('#returnPhoto')
    p.wait_for_selector('.roomPhoto[open]')
    p.click('[data-play]')
    p.wait_for_function("document.querySelector('.roomPhoto video').currentTime>.06")
    assert p.locator('.roomPhoto video').evaluate('v=>v.videoWidth')>=960
    p.keyboard.press('Escape')
    p.wait_for_function("!document.querySelector('.roomPhoto').open && document.querySelector('.roomPhoto video').paused",timeout=3500)
   p.click('.back')
   p.wait_for_selector('#stage[data-camera=showroom]')
   assert not errors,errors[:3]
   count+=1
   print('verified',id,mode,w,flush=True)
  if not subset:
   assert p.locator('.rail button').count()==6
   assert p.evaluate("Array.from(document.querySelectorAll('.rail img')).every(i=>i.naturalWidth>0)")
 assert count==3*len(subset or ids)
 print('PASS',count,'selections')
 browser.close()
