import os
from playwright.sync_api import sync_playwright
import time,json
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 p=b.new_page(reduced_motion='reduce')
 p.set_default_timeout(45000)
 errors=[]
 p.on('pageerror',lambda x:errors.append(str(x)[:160]))
 p.on('response',lambda r:errors.append(r.url[:95]) if r.status>=400 else None)
 url='http://127.0.0.1:4173/showroom'
 for w,h in [(360,740),(390,844),(768,1024),(1024,768),(1440,900)]:
  p.set_viewport_size({'width':w,'height':h})
  p.goto(url);p.wait_for_selector('.hero')
  assert not p.evaluate("performance.getEntriesByType('resource').some(x=>/engine-|three-|studio38/.test(x.name))")
  p.keyboard.press('ArrowRight');p.wait_for_selector('.dot:nth-of-type(2)[aria-pressed=true]')
  p.click('.pitch .primary');p.click('.wizard footer .primary');p.click('.wizard footer .primary')
  p.wait_for_selector('.rail')
  print('journey',w,p.evaluate('document.documentElement.scrollWidth'))
  for i in range(10):p.get_by_role('button',name='Next',exact=True).evaluate('b=>b.click()')
  assert p.locator('.rail button').count()==6
  p.get_by_text('Grid view',exact=True).click();p.wait_for_selector('dialog[open]');p.keyboard.press('Escape')
  p.get_by_text('Filters',exact=True).click();p.wait_for_selector('dialog[open]');p.keyboard.press('Escape')
 print('journeys done',errors)
 for mode,id in [('cabinet','hampton-24'),('combo','cambridge-48'),('complete','craye-60')]:
  p.goto(url+'/view?mode='+mode+'&model='+id)
  p.click('.info .gold');p.wait_for_selector('[data-ready=true]')
  assert p.locator('canvas').count()==1 and not p.is_visible('#family') and not p.is_visible('#set')
  assert not p.is_visible('.personal')
  p.click('.order button:last-child')
  labels=['Cabinet','Vanity Top','Faucet','Mirror'][:{'cabinet':1,'combo':2,'complete':4}[mode]]
  tabs=p.locator('.steps [role=tab]')
  assert tabs.all_text_contents()==labels
  for i in range(len(labels) if mode != 'cabinet' else 0):
   tabs.nth(i).click()
   assert p.locator('[role=tabpanel]:visible').count()==1
   assert p.locator('[role=tabpanel]:visible').get_attribute('aria-labelledby')==tabs.nth(i).get_attribute('id')
  if mode != 'cabinet': tabs.first.click()
  assert p.is_visible('#cabinetStep')
  print('ready',mode,p.locator('#model').inner_text(),p.url)
  p.wait_for_selector('[data-camera=front]')
  p.screenshot(path=mode+'.jpg',timeout=90000)
  p.click('.back');p.wait_for_selector('[data-camera=showroom]')
  assert p.locator('canvas').count()==1
 assert not errors, errors
 b.close()
