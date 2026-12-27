"""Interact with both retail paths using a real Chromium WebGL context."""
from pathlib import Path
import sys,os
from playwright.sync_api import sync_playwright
offline='file' in sys.argv
root=Path(__file__).resolve().parents[2]
url=(root/'Vanity_Store.html').as_uri() if offline else 'http://127.0.0.1:4173/showroom/package'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    errors=[]
    for mode,first,items,label in [('cabinet','hampton-24',6,'Cabinet Only'),('combo','cambridge-24',4,'Vanity Combo')]:
        p=browser.new_page(viewport={'width':1440,'height':900})
        p.set_default_timeout(85000)
        p.on('pageerror',lambda e:errors.append(str(e)[:180]))
        p.on('console',lambda e:errors.append(e.text[:240]) if e.type=='error' else None)
        p.goto(url)
        p.locator('.choice',has_text=label).click()
        p.wait_for_function("document.querySelector('.choice[aria-pressed=true] .photo img')?.naturalWidth === 1920")
        assert p.locator('.packages .choice video').count()==0
        p.click('.wizard .primary')
        p.wait_for_selector('#stage[data-store='+mode+'][data-camera=showroom]')
        p.wait_for_selector('.liveRoot[data-ready=true][data-model='+first+']')
        p.wait_for_timeout(500)
        assert len(p.locator('#stage').get_attribute('data-bays').split())==items
        p.evaluate("""()=>{window.c=document.querySelector('#stage canvas');window.states=[];
            new MutationObserver(()=>states.push(document.querySelector('#stage').dataset.camera)).observe(document.querySelector('#stage'),{attributes:true,attributeFilter:['data-camera']})}""")
        p.screenshot(path='/tmp/'+mode+'-shelf.jpg',quality=94)
        print('selected',mode,first,flush=True)
        # Pick a cabinet by its visible body rather than a UI button.
        p.mouse.click(719,421)
        p.wait_for_selector('.liveRoot[data-ready=true][data-model=craye-48]')
        p.wait_for_selector('#stage[data-camera=showroom]')
        assert 'moving' in p.evaluate('states')
        print('3D click and dolly passed',mode,flush=True)
        # Clicking the selected front is a shortcut into the panel.
        p.mouse.click(461,502)
        p.wait_for_selector('#stage[data-camera=front]')
        p.click('.back')
        p.wait_for_selector('#stage[data-camera=showroom]')
        p.get_by_role('button',name='Next',exact=True).click()
        p.wait_for_selector('#stage[data-station="2"][data-camera=showroom]')
        p.locator('.rail button').last.click()
        p.wait_for_selector('#stage[data-station="5"][data-camera=showroom]')
        p.wait_for_timeout(450)
        p.screenshot(path='/tmp/'+mode+'-end.jpg',quality=91)
        assert p.evaluate("c===document.querySelector('#stage canvas')")
        p.click('.info .gold')
        p.wait_for_selector('#stage[data-camera=front]')
        p.click('.back')
        p.wait_for_selector('#stage[data-camera=showroom]')
        assert not errors, errors[:3]
        print('PASS',mode,p.evaluate('states'),flush=True)
        p.close()
    browser.close()
