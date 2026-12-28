"""Run from the root with uv run --offline --no-project --with playwright python -B tests/katko43/layout53-browser.py [screenshot-dir].
Native ES modules, real iframe pointer routes and disposable IndexedDB. No build or server.
"""
import base64, json, sys
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

src=Path('src/katko').resolve()
public=Path('public').resolve()
art={prefix+p.stem:'/'+p.relative_to(public).as_posix() for folder,prefix in [('katko43/art',''),('katko43/art/depth','d'),('cards/nyx/usvavala',''),('cards/nyx/usvavala/depth','d')] for p in (public/folder).iterdir() if p.suffix in ('.webp','.png')}
for i in range(12,30):art[str(i)]=art[('beast42_' if i<24 else 'soldier42_')+str(i)]
art['people41.low']=base64.b64encode((public/'katko43/art/people41.low').read_bytes()).decode()
relief=base64.b64encode((src/'sources/relief34.bin').read_bytes()).decode()
style='<meta charset=utf-8><style>html,body,iframe,#game,canvas{position:absolute;inset:0;width:100%;height:100%;margin:0;border:none;overflow:hidden;touch-action:none}#hud{pointer-events:none}</style>'
host=style+'<iframe data-layout-edit="1" src="/game#qa"></iframe><button>Valmis</button>'
html=style+'<meta name=katko43><main id=game><canvas id=hud></canvas></main><script>const ART='+json.dumps(art)+', RELIEF34='+json.dumps(relief)+'</script>'+"""
<script type=importmap>{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/","three/":"/three/"}}</script>
<script type=module>
// Limit the terrain decode queue just as the hosted campaign does. Remove
// the network marker before loading client.mjs to select local dispatch.
const {ready}=await import('/src/katko/relief.mjs');await ready;
document.querySelector('[name=katko43]').remove();
const {create46}=await import('/src/katko/realm42.mjs');
const {leaders}=await import('/src/katko/pirstale.mjs');
const g=create46(Date.now(),731);
for(const row of leaders)row.art42=row.name.toLowerCase();
for(const [id,h] of [[0,g.posts42[0]],[24,g]]){g.ready[id]=g.bag[id]=h.troops42[id]=1;h.army.push(id)}
g.ready[1]=2;g.bag[1]=1;g.rev=1;
await new Promise((ok,no)=>{
 const req=indexedDB.open('pirstale:retki:43',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('state').put(g,'run');
 req.onsuccess=()=>{req.result.close();ok()};req.onerror=no;
});
await import('/src/katko/play35.mjs');
</script>"""

def serve(route):
    p=urlparse(route.request.url)
    if p.hostname!='layout.test':return route.abort()
    if p.path in ('/','/game'):return route.fulfill(content_type='text/html',body=host if p.path=='/' else html)
    root=src.parent if p.path.startswith('/src/') else public
    file=(root/p.path[5 if root==src.parent else 1:]).resolve()
    if p.path.startswith('/three/'):
        root=Path('node_modules/three').resolve()
        file=(root/p.path[7:]).resolve()
    if not file.is_relative_to(root) or not file.is_file():return route.abort()
    route.fulfill(path=file,content_type={'.js':'text/javascript','.mjs':'text/javascript','.json':'application/json'}.get(file.suffix))

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    page=browser.new_page(viewport={'width':1440,'height':900},has_touch=True)
    errors=[]
    page.on('requestfailed',lambda r:print('Request failed:',r.url,r.failure))
    page.on('console',lambda m:print(m.text[:240]) if m.type=='error' else None)
    page.on('pageerror',lambda e:(errors.append(str(e)),print(e)))
    page.route('**/*',serve);page.goto('https://layout.test/')
    frame=page.frames[1];ev=frame.evaluate
    frame.wait_for_function('window.read35 && read35().editing53 && read35().layout53.some(p=>p.key==="deck")',timeout=30000)
    def panel(key):return ev('key=>read35().layout53.find(a=>a.key===key)',key)
    def xy(title):return ev('t=>read35().areas.find(a=>a[0]===t)?.slice(1)',title)
    def pause():page.wait_for_timeout(230)
    def edit(on):
        page.locator('iframe').evaluate('(el,on)=>el.dataset.layoutEdit=on?"1":"0"',on)
        frame.wait_for_function('on=>read35().editing53===on',arg=on);pause()
    def drag(x,y,dx,dy):
        page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+dx,y+dy,steps=6);page.mouse.up();pause()
    def shot(name):
        if len(sys.argv)>1:page.screenshot(path=str(Path(sys.argv[1])/('layout53-'+name+'.png')))
    pause();rev=ev('read35().g.rev')
    # The game's secondary key handler must not eat native iframe focus travel.
    for key in ['Tab','Shift+Tab']:
        frame.locator('#hud').focus();page.keyboard.press(key)
        assert ev("document.activeElement.id!=='hud'"),key
    page.mouse.move(*xy('Muurit'));page.mouse.wheel(0,100);pause()
    p=panel('deck');assert p['scale']<1,p
    drag(p['x']+p['w']-10,p['y']+p['h']-10,-p['w']*.18,-p['h']*.18)
    p=panel('deck');assert .76<p['scale']<.8,p
    drag(p['x']+.5*p['w'],p['y']+.6*p['h'],80,-100)
    moved=panel('deck');assert abs(moved['x']-p['x']-80)<2 and abs(moved['y']-p['y']+100)<2,moved
    for k in ['tools','guide','cityNav']:
        q=panel(k);assert q['scale']==moved['scale'] and moved['x']<=q['x']<=moved['x']+moved['w']-q['w']+1,q
    assert ev('read35().g.rev')==rev
    print('Scaled deck',moved);shot('edit');edit(False);shot('play')
    page.touchscreen.tap(*xy('Reservi'));pause();assert ev('read35().reserveOpen43')
    page.touchscreen.tap(*xy('Reservi'));pause();assert not ev('read35().reserveOpen43')
    page.mouse.click(*xy('Päiväkirja'));pause();assert ev('read35().menu.tab')=='report'
    edit(True);q=panel('menu:report');drag(q['x']+50,q['y']+28,-220,0)
    movedReport=panel('menu:report');assert abs(movedReport['x']-q['x']+220)<2
    shot('report');edit(False);page.mouse.click(*xy('×'));pause();assert not ev('read35().menu')
    page.mouse.click(*xy('Muurit'));pause();assert ev('read35().menu.tab')=='walls'
    page.keyboard.press('Escape');pause();assert not ev('read35().menu')
    def unit(n):return ev('n=>read35().boxes.find(a=>a.drag40?.from===n)',n)
    a,b=unit(1),unit(0);x,y=a['x']+a['w']*.42,a['y']+a['h']*.41
    page.mouse.move(x,y);pause();assert ev('read35().hover?.id')==24
    drag(x,y,b['x']+b['w']*.5-x,b['y']+b['h']*.5-y)
    frame.wait_for_function('read35().g.army[0]===0',timeout=3500)
    assert ev('read35().g.rev')==rev+1
    print('Touch drawer, journal drag, close, Muurit, hover and deployed troop swap OK')
    page.reload();frame=page.frames[1];ev=frame.evaluate
    frame.wait_for_function('window.read35 && read35().layout53.some(p=>p.key==="deck")')
    assert panel('deck')==moved
    page.set_viewport_size({'width':390,'height':844});pause();assert panel('deck')['scale']==1
    page.mouse.move(160,680);page.mouse.wheel(0,100);pause();assert panel('deck')['scale']<1
    shot('phone');page.set_viewport_size({'width':1440,'height':900});pause();assert panel('deck')==moved
    assert not errors,errors
    browser.close();print('Reload, phone layout isolation and restoration OK')
