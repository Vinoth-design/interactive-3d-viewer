"""Exercise interrupted orbits, drawer reversal and the studio film on Chromium."""
import os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 p=b.new_page(viewport={'width':1152,'height':740})
 p.set_default_timeout(75000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)[:180]))
 p.on('console',lambda e:errors.append(e.text[:180]) if e.type=='error' else None)
 url=Path('../Vanity_Store.html').resolve().as_uri()+'#/showroom' if 'file' in sys.argv else 'http://127.0.0.1:4173/showroom'
 p.goto(url)
 p.click('.filmAction')
 p.wait_for_function("document.querySelector('.cinema video').currentTime>.15")
 p.keyboard.press('Escape')
 p.wait_for_function("document.querySelector('.cinema video').paused")
 print('Film plays and stops on close',flush=True)
 p.goto(url+'/package')
 p.locator('.choice').last.click()
 p.wait_for_function("document.querySelector('.choice[aria-pressed=true] .photo img')?.naturalWidth === 1920")
 assert p.locator('.packages .choice video').count()==0
 p.click('.wizard .primary')
 p.wait_for_selector('.liveRoot[data-ready=true]')
 p.evaluate("window.original=document.querySelector('#stage canvas')")
 p.evaluate("""()=>{const r=document.querySelectorAll('.rail button');r[1].click();r[2].click();r[3].click()}""")
 p.wait_for_selector('[data-ready=true][data-model^=cottage]')
 assert p.evaluate("window.original===document.querySelector('#stage canvas')")
 print('Rapid rail selection keeps one context',flush=True)
 p.click('.info .gold')
 p.wait_for_selector('[data-camera=front]')
 p.locator('.widthButtons button').nth(1).click()
 p.wait_for_selector('[data-ready=true][data-model=cottage-48]')
 p.evaluate("""()=>{const click=id=>document.querySelector(id).click();click('#toggle');click('#toggle');click('#toggle');click('#in36');click('#out36');click('[data-shot=front]')}""")
 p.wait_for_selector('#stage[data-camera=front]')
 p.wait_for_timeout(400)
 assert p.locator('#toggle').inner_text()=='Close all'
 p.click('#toggle')
 p.locator('#sw button').nth(2).click()
 p.locator('#sw button').nth(3).click()
 p.wait_for_timeout(350)
 selected=p.locator('#finishName').inner_text()
 assert 'Sage' in selected
 p.click('#environment summary')
 p.select_option('#styleChoice','1')
 p.click('.back')
 p.wait_for_selector('[data-camera=showroom]')
 p.click('.info .gold')
 p.wait_for_selector('[data-camera=front]')
 assert p.locator('#finishName').inner_text()==selected
 assert p.locator('#styleChoice').input_value()=='1'
 assert p.evaluate("window.original===document.querySelector('#stage canvas')")
 assert not errors,errors
 print('PASS. Size, controls, drawer direction, finish, room and return',flush=True)
 b.close()
