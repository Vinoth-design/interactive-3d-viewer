"""Check the WebGL view matrix, canvas identity, and resource traffic in both directions."""
import math
import os
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

mode = sys.argv[1] if len(sys.argv) > 1 else "combo"
mobile = "mobile" in sys.argv
width, height = (390, 844) if mobile else (1280, 800)
model = dict(cabinet="hampton-30", combo="cambridge-48", complete="cottage-48")[mode]
label = mode + ("mob" if mobile else "")
base = "http://127.0.0.1:4173/showroom"
if "file" in sys.argv:
    base = Path(__file__).resolve().parents[2].joinpath("Vanity_Store.html").as_uri() + "#/showroom"

# Read the matrices the renderer actually submitted to WebGL. Ignore shadow
# and environment-map passes, which use other camera projections.
probe = """
const gl = WebGL2RenderingContext.prototype;
const uniform = gl.getUniformLocation, matrix = gl.uniformMatrix4fv;
const names = new WeakMap();
let mainPass = false;
gl.getUniformLocation = function(program, name) {
    const location = uniform.apply(this, arguments);
    if(location)names.set(location,name);
    return location;
};
gl.uniformMatrix4fv = function(location,transpose,values){
    const name = names.get(location);
    // The polished floor has a separate reflected camera on an offscreen framebuffer.
    if(this.getParameter(this.DRAW_FRAMEBUFFER_BINDING)!==null)return matrix.apply(this,arguments);
    if(name==='projectionMatrix'){
        mainPass = Math.abs(values[5] - 1/Math.tan(16*Math.PI/180)) < 0.01 && values[11]===-1;
        if(mainPass)window.lens = [...values];
    }
    if(name==='viewMatrix' && mainPass)window.view = [...values];
    return matrix.apply(this,arguments);
};
"""
def close(a, b):
    return all(math.isclose(x, y, abs_tol=0.0001) for x, y in zip(a, b, strict=True))

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"),
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    page = browser.new_page(viewport={"width":width,"height":height},
                            reduced_motion="reduce" if mobile else "no-preference")
    page.set_default_timeout(90000)
    page.add_init_script(probe)
    errors, requests = [], []
    page.on("pageerror", lambda e: errors.append(str(e)[:160]))
    page.on("console", lambda e: errors.append(e.text[:160]) if e.type=="error" else None)
    page.on("request", lambda r: requests.append(r.url[:100]))
    page.goto(base + "/view?mode=" + mode + "&model=" + model)
    page.wait_for_selector("[data-ready=true],.loadError")
    assert not page.locator(".loadError").count(), errors
    if mode == "combo":
        page.locator(".tiles button").nth(1).click()
    page.wait_for_function("window.view && window.lens")
    if "manual" in sys.argv:
        page.mouse.move(width*.33, height*.43)
        page.mouse.down()
        page.mouse.move(width*.375, height*.42,steps=3)
        page.mouse.up()
        page.mouse.wheel(0,-100)
    def pose(state):
        page.wait_for_selector('[data-camera="'+state+'"]')
        page.evaluate("() => new Promise(done => requestAnimationFrame(()=>requestAnimationFrame(()=>done())))")
        return page.evaluate("[view,lens,document.querySelector('.liveRoot').dataset.mood]")
    start, lens, mood = pose("in" if "manual" in sys.argv else "showroom")
    assert abs(start[2]) > .05
    page.evaluate("""window.before=document.querySelector('canvas');window.modes=[];
        new MutationObserver(()=>modes.push(document.querySelector('#stage').dataset.camera))
        .observe(document.querySelector('#stage'),{attributes:true,attributeFilter:['data-camera']})""")
    page.screenshot(path=label+"0.jpg")
    count = len(requests)
    page.click(".info .gold")
    front, front_lens, final_mood = pose("front")
    page.screenshot(path=label+"1.jpg")
    assert page.evaluate("before===document.querySelector('canvas')")
    assert close(front[:12], [1,0,0,0,0,1,0,0,0,0,1,0]), front
    assert close(lens,front_lens) and mood == final_mood
    # At a fixed orbit radius, view translation Z incorporates the tilt and target height.
    assert close([start[14]-front[13]*start[6]],[front[14]]), (start,front)
    page.click(".back")
    returned, end_lens, end_mood = pose("showroom")
    assert page.evaluate("before===document.querySelector('canvas')")
    assert close(start,returned) and close(lens,end_lens) and mood == end_mood
    if mode == "combo":
        assert page.locator(".tiles button").nth(1).get_attribute("aria-pressed") == "true"
    assert len(requests)==count, requests[count:]
    transitions = page.evaluate("modes")
    assert ("moving" in transitions) != mobile
    assert not errors, errors
    print(label,transitions,"PASS. Same canvas, lens, zoom and room. No new requests. Original view restored.")
    browser.close()
