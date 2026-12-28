"""Local Chrome: play35, native modules, no build, disposable IndexedDB.
Run with uv run --offline --no-project --with playwright python -B tests/katko43/amount59-browser.py [screenshot-dir]
"""
import base64
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
root=Path(__file__).resolve().parents[2]/'src'
base='http://amount.test/'
def local(route):
    p=urlparse(route.request.url)
    if p.hostname!='amount.test':return route.abort()
    if p.path=='/':return route.fulfill(content_type='text/html',body='<meta charset=utf-8><style>body{background:#251822;touch-action:none;margin:0}</style><script type=importmap>{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script><main id=game><canvas id=hud></canvas></main><script>window.ART={}</script>')
    if p.path.startswith('/three/'):
        folder,relative=root.parent/'node_modules'/'three',p.path[7:]
    elif p.path.startswith('/art/'):
        folder,relative=root.parent/'public',p.path[5:]
    else:
        folder,relative=root,p.path[1:]
    src=(folder/relative).resolve()
    if not src.is_relative_to(folder) or not src.is_file():return route.abort()
    if folder.name=='public':return route.fulfill(path=src)
    return route.fulfill(path=src,content_type='application/json' if src.suffix=='.json' else 'text/javascript')
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    page=browser.new_page(has_touch=True,viewport={'width':390,'height':844});page.route('**/*',local)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base)
    page.set_content('<iframe style="position:fixed;inset:0;width:100%;height:100%;border:0" src="/#qa"></iframe>');frame=page.frames[1]
    artRoot=root.parent/'public'
    art={prefix+p.stem:'/art/'+p.relative_to(artRoot).as_posix() for folder,prefix in [('katko43/art',''),('katko43/art/depth','d'),('cards/nyx/usvavala',''),('cards/nyx/usvavala/depth','d')] for p in (artRoot/folder).iterdir() if p.suffix in ('.webp','.png')}
    for i in range(12,30):art[str(i)]=art[('beast42_' if i<24 else 'soldier42_')+str(i)]
    art['people41.low']=base64.b64encode((artRoot/'katko43/art/people41.low').read_bytes()).decode()
    frame.evaluate('([a,r])=>{window.ART=a;window.RELIEF34=r}',[art,base64.b64encode((root/'katko/sources/relief34.bin').read_bytes()).decode()])
    frame.evaluate("""async ()=>{
      const {create46}=await import('/katko/realm42.mjs');
      const g=create46(Date.now(),731);g.rev=1;g.ready[24]=6;g.bag[24]=1;
      localStorage.setItem('pirstale:katko:layout53:v1',JSON.stringify({deck:[0.5,0.65,0.8]}));
      await new Promise((ok,no)=>{const req=indexedDB.open('pirstale:retki:43',1);req.onupgradeneeded=()=>req.result.createObjectStore('state');req.onsuccess=()=>{const t=req.result.transaction('state','readwrite');t.objectStore('state').put(g,'run');t.oncomplete=ok;t.onabort=no}});
      await import('/katko/play35.mjs');
    }""")
    frame.wait_for_function('window.read35 && read35().boxes.some(a=>a.title==="Reservi")',timeout=30000)
    assert frame.evaluate('read35().layout53.find(a=>a.key==="deck").scale')==0.8
    def xy(prefix):
        xy=frame.evaluate('p=>read35().areas.find(a=>a[0].startsWith(p))?.slice(1)',prefix)
        assert xy,(prefix,frame.evaluate('read35().areas.map(a=>a[0])'));return xy
    def tap(prefix):page.touchscreen.tap(*xy(prefix));page.wait_for_timeout(175)
    def shot(name):
        if len(sys.argv)>1:page.screenshot(path=str(Path(sys.argv[1])/f'amount59-{name}.png'))
    def verify(rev,guard,scout):
        frame.wait_for_function('r=>read35().g.rev>=r&&!read35().busy',arg=rev,timeout=5000)
        state=frame.evaluate('[read35().g.rev,read35().g.posts42[0].troops42[24]??0,read35().g.troops42[24]??0]')
        assert state==[rev,guard,scout],state
    tap('Reservi');tap('Reservi · ');shot('selected')
    tap('Valitse määrä');tap('Linna · Vapaa');tap('Siirrettävä määrä');shot('slider')
    verify(1,0,0);tap('Siirrä');verify(2,4,0)
    def drag(src,dst,shift=True):
        page.mouse.move(*xy(src));page.wait_for_timeout(120)
        if shift:page.keyboard.down('Shift')
        page.mouse.down();page.mouse.move(*xy(dst),steps=7);page.mouse.up()
        if shift:page.keyboard.up('Shift')
        page.wait_for_timeout(210)
    drag('Linna · Keihäsmies','Retki · Vapaa')
    xy('Siirrettävä määrä');page.keyboard.press('Escape');page.wait_for_timeout(150)
    verify(2,4,0)
    drag('Linna · Keihäsmies','Retki · Vapaa')
    page.keyboard.press('ArrowLeft');page.wait_for_timeout(125);tap('Siirrä')
    verify(3,2,2)
    drag('Reservi · Keihäsmies','Retki · Keihäsmies',False)
    verify(4,2,4)
    assert not errors,errors
    print('Chrome real play35 scaled quantity HUD and touch hit areas passed')
    browser.close()
