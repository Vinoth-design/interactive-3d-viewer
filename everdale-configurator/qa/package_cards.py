"""Check HF 03 crops and selection in the portable or hosted showroom."""
from pathlib import Path
from urllib.parse import urlparse, parse_qs
import os, sys
from playwright.sync_api import sync_playwright
standalone = 'file' in sys.argv
base = Path('../Vanity_Store.html').resolve().as_uri() if standalone else 'http://127.0.0.1:4173/showroom/package'
modes = ['cabinet','combo','complete']
asset = 'db0c8e778f9322c7.webp'
def check_photos(page):
    boxes = page.locator('.packages .choice .photo img').evaluate_all("""images=>images.map(img=>{
        const view=img.parentElement.getBoundingClientRect(), photo=img.getBoundingClientRect();
        return [view.width,view.height,photo.width,photo.height,photo.left-view.left,photo.top-view.top,img.naturalWidth,img.naturalHeight];
    })""")
    assert len(boxes)==3 and page.locator('.packages .choice video').count()==0
    for (w,h,iw,ih,x,y,sw,sh),left in zip(boxes,[-.003,-1.0101,-2.0171]):
        assert (sw,sh)==(1920,640)
        assert abs(w*326/416-h)<.1,(w,h)
        assert abs(iw-3.0211*w)<.1 and abs(ih-1.2853*h)<.1
        assert abs(x-left*w)<.1 and abs(y+.2185*h)<.1
    return boxes
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
    p=browser.new_page()
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)[:150]))
    p.on('response',lambda r:errors.append(r.status) if r.status>=400 else None)
    p.goto(base)
    p.wait_for_selector('.packages .choice')
    p.evaluate("""async()=>{await document.fonts.ready;await Promise.all(Array.from(document.querySelectorAll('.packages .photo img'),i=>i.decode()));}""")
    urls=p.locator('.packages .photo img').evaluate_all("""nodes=>nodes.map(img=>img.currentSrc.startsWith('data:image/webp;')?'inline':img.currentSrc.split('/').pop())""")
    assert urls==(['inline' if standalone else asset]*3),urls
    for width,height in [(1440,900),(1024,768),(768,1024),(390,844),(360,740),(1920,1080)]:
        p.set_viewport_size({'width':width,'height':height})
        p.wait_for_timeout(120)
        baseline=check_photos(p)
        for i,mode in enumerate(modes):
            button=p.locator('.packages .choice').nth(i)
            button.click()
            assert button.get_attribute('aria-pressed')=='true'
            assert p.locator('.packages .choice[aria-pressed=true]').count()==1
            link=p.locator('.wizard footer .primary').get_attribute('href')
            assert parse_qs(urlparse(link).query)['mode']==[mode]
            assert check_photos(p)==baseline
            if i==0 and width in [1440,390] and os.getenv('CARD_REVIEW_DIR'):
                p.wait_for_timeout(350)
                p.screenshot(path=str(Path(os.environ['CARD_REVIEW_DIR'])/('package-%d.png'%width)),full_page=True)
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        print(width, 'PASS', baseline[0][:2],flush=True)
    assert not errors,errors
    browser.close()
