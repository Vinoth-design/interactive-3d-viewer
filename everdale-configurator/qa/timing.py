"""Observe the animation clock and WebGL submissions. This is not a display FPS measurement."""
import os
import sys
from pathlib import Path
from statistics import median
from playwright.sync_api import sync_playwright

html = Path(sys.argv[1] if len(sys.argv)>1 else '../Vanity_Store.html').resolve()
with sync_playwright() as pw:
    samples = []
    for run in range(3):
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),
            args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
        page = browser.new_page(viewport={'width':1152,'height':740},reduced_motion='no-preference')
        page.add_init_script("""
        window.draws=0;
        for (const key of ['drawElements','drawArrays']) {
          const gl=WebGL2RenderingContext.prototype;
          const raw=gl[key];
          gl[key]=function(){window.draws++;return raw.apply(this,arguments)}
        }
        """)
        page.goto(html.as_uri()+'#/showroom/view?mode=combo&model=cambridge-48')
        page.wait_for_selector('[data-ready=true]',timeout=90000)
        page.wait_for_function('window.draws>0')
        page.wait_for_timeout(750)
        result=page.evaluate("""async()=>{
            const start=performance.now(), readings=[];
            let finish=0;
            window.draws=0;
            document.querySelector('.info .gold').click();
            for(let i=0;i<360;i++){
              await new Promise(requestAnimationFrame);
              const now=performance.now();
              if(draws)readings.push(Math.round(now-start));
              window.draws=0;
              if(document.querySelector('#stage').dataset.camera==='front'&&!finish)finish=now;
              if(finish&&now-finish>280||now-start>10000)break
            }
            return {total: Math.round(finish-start), submissions:readings};
        }""")
        assert result['total']>0,result
        print('Run',run+1,result,flush=True)
        samples.append(result['total'])
        browser.close()
    print('Median milliseconds', median(samples))
