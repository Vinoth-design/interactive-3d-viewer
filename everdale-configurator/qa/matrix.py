import os
from playwright.sync_api import sync_playwright
import json,time
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 p=b.new_page(viewport={'width':390,'height':844},reduced_motion='reduce')
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)[:140]))
 p.set_default_timeout(60000)
 url='http://127.0.0.1:4173/showroom'
 for row in json.load(open('src/showroom/studio/data.json'))['rows']:
  id=row['id'];mode='cabinet' if row['collection'] in ['Hampton','Stafford'] else 'complete'
  p.goto(url+'/view?mode='+mode+'&model='+id)
  p.click('.info .gold')
  p.wait_for_selector('[data-ready=true]')
  p.wait_for_selector('[data-camera=front]')
  assert p.locator('canvas').count()==1
  assert p.locator('#grid36 button').count()==2+row['drawers']
  print(id,p.locator('#stage').get_attribute('data-lod'),p.evaluate('document.body.scrollWidth'))
  p.click('.back');p.wait_for_selector('.info .gold')
 assert not errors, errors
 b.close()
