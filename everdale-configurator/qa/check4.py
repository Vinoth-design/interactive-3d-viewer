import os
from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,time
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 p=b.new_page(viewport={'width':1152,'height':740},reduced_motion='reduce')
 p.set_default_timeout(60000)
 p.on('pageerror',lambda x:print('error',str(x)[:250]))
 p.on('console',lambda x:print('console',x.text[:220]) if x.type=='error' else None)
 p.on('response',lambda r: print(r.status,r.url[:110]) if r.status>=400 else None)
 url='http://127.0.0.1:4173/showroom' if len(sys.argv)==1 else Path('../Vanity_Store.html').resolve().as_uri()+'#/showroom'
 p.goto(url+'/view?mode=complete&model=cottage-48')
 p.click('.info .gold')
 p.wait_for_selector('[data-ready=true],.loadError')
 print(p.locator('body').inner_text()[:420])
 p.screenshot(path='photo.jpg')
 p.click('#returnPhoto');p.wait_for_selector('.roomPhoto[open]');p.keyboard.press('Escape')
 p.wait_for_selector('[data-camera=front]');p.screenshot(path='three.jpg')
 p.click('.order button:last-child');p.click('.personal summary >> nth=0');p.select_option('#metal',index=1)
 p.click('#toggle');p.click('#parts36');p.click('#hide36')
 p.click('#restore summary');p.click('#saveDesign');p.click('#reset');p.click('#loadDesign')
 print(p.locator('#result').inner_text())
 p.click('.widthButtons button >> nth=0')
 p.wait_for_selector('[data-ready=true]')
 print('changed',p.locator('#spec').text_content(),p.locator('#metal').input_value())
 p.click('#checkout');p.wait_for_selector('.summarySheet section strong')
 print('estimate',p.locator('.summarySheet section strong').text_content())
 p.keyboard.press('Escape')
 p.set_viewport_size({'width':390,'height':844});p.wait_for_timeout(500);p.screenshot(path='mob.jpg')
 p.click('.back');p.wait_for_selector('.info .gold');print('PASS')
 b.close()
