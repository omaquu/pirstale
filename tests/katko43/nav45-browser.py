"""Root: uv run --no-project --with playwright python tests/katko43/nav45-browser.py [screenshot-dir]
Exercise PlayerHub and the real Kätkö canvas controls in memory; no API, server or dist.
"""
import json, subprocess, sys
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

build = r"""
import {build} from 'esbuild'; import fs from 'node:fs';
const opts={loader:{'.webp':'empty'},jsx:'automatic',bundle:true,format:'iife',minify:true,write:false,outdir:'nav45',
  define:{'import.meta.env':JSON.stringify({BASE_URL:'/',PROD:true}),'process.env.NODE_ENV':'"production"',
    RELIEF34:JSON.stringify(fs.readFileSync('src/katko/sources/relief34.bin','base64'))},
  plugins:[{name:'offline',setup(b){
    // Bypass only the hosted availability probe in this browser fixture.
    b.onLoad({filter:/Katko43\.tsx$/},({path})=>({loader:'tsx',contents:fs.readFileSync(path,'utf8')
      .replace(/if \(isBrowserLocalTable\(\)\) \{ setMode\('maintenance'\); return \}/,"setMode('active'); return")}));
    b.onResolve({filter:/^\//},args=>({external:true,path:args.path}));
  }}]};
const out={}, source=JSON.parse(fs.readFileSync(0,'utf8'));
for(const name of ['hub','frame']){
 const contents=source[name];
 const {outputFiles}=await build({...opts,stdin:{contents,resolveDir:process.cwd(),loader:'tsx'}});
 for(const f of outputFiles)out['/'+name+f.path.slice(f.path.lastIndexOf('.'))]=f.text;
}
process.stdout.write(JSON.stringify(out));
"""
hub = """
import './src/styles.css'; import {createRoot} from 'react-dom/client';
import PlayerHub from './src/player/PlayerHub';
createRoot(document.getElementById('root')).render(<PlayerHub/>);
"""
frame = """
import {ink} from './src/katko/ink35.mjs';
import {crown,navigation,logFrame} from './src/katko/chrome38.mjs';
import {strip} from './src/katko/ornament36.mjs';
const cv=document.querySelector('canvas'),s={map:false,g:{day:1,xp:0,stock:{}},swap(){s.map=!s.map},open(name){s.menu=name}};
const town=new Image();town.src='/katko43/art/town40vale.webp';
function draw(){
 cv.width=innerWidth;cv.height=innerHeight;
 if(town.naturalWidth)cv.getContext('2d').drawImage(town,0,0,innerWidth,innerWidth*town.height/town.width);
 const u=ink(cv,s), sprite=u.sprite; s.logos=0;
 u.sprite=(key,...args)=>{if(key==='logo')s.logos++;return sprite(key,...args)};
 if(s.map)strip(s,u,innerWidth,(...a)=>logFrame(u,...a));
 else navigation(s,u,innerWidth,crown(s,u,innerWidth));
}
cv.onclick=e=>{const {clientX:x,clientY:y}=e;s.areas.findLast(a=>x>=a.x&&x<a.x+a.w&&y>=a.y&&y<a.y+a.h)?.fn();draw()};
town.decode().then(()=>{window.s=s;window.onresize=draw;draw()});
"""
files = json.loads(subprocess.check_output(['node','--input-type=module','-e',build], input=json.dumps(dict(hub=hub,frame=frame)).encode()))
root = Path('public').resolve()
files['/play/']='<meta charset=utf-8><link href=/hub.css rel=stylesheet><div id=root></div><script src=/hub.js></script>'
files['/katko43/index.html']='''<meta charset=utf-8><style>body{margin:0;overflow:hidden;background:#779fbd}</style>
<canvas></canvas><script>const ART={}</script><script src=/frame.js></script>'''
def local(route):
    url=urlparse(route.request.url)
    if url.hostname!='nav.test' or url.path.startswith('/api/'):return route.abort()
    if url.path in files:
        mime={'.js':'text/javascript','.css':'text/css'}.get(Path(url.path).suffix,'text/html')
        return route.fulfill(content_type=mime+';charset=utf-8',body=files[url.path])
    path=(root/url.path.lstrip('/')).resolve()
    if path.is_relative_to(root) and path.is_file():return route.fulfill(path=path)
    route.abort()

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    page=browser.new_page(viewport={'width':1920,'height':1080},has_touch=True)
    errors=[]
    page.on('pageerror',lambda e:(errors.append(str(e)),print(e)))
    page.route('**/*',local)
    page.goto('https://nav.test/play/#hideout')
    iframe=page.locator('.katko43-frame')
    def enter():
        f=iframe.element_handle(timeout=10000).content_frame()
        f.wait_for_function('!!window.s',timeout=8000)
        return f
    f=enter()
    def shot(name):
        if len(sys.argv)>1:page.screenshot(path=str(Path(sys.argv[1])/('nav45-'+name+'.png')),clip={'x':0,'y':0,'width':page.viewport_size['width'],'height':min(370,page.viewport_size['height'])})
    shot('desktop')
    print('Host logo, canvas logos, background:',page.locator('.v2-brand-logo img:visible').count(),f.evaluate('s.logos'),page.locator('.v2-top-chrome').evaluate('e=>getComputedStyle(e).backgroundImage'))
    assert f.evaluate('s.logos')==0
    left=page.locator('[data-panel-id=topLeft]')
    right=page.locator('[data-panel-id=topRight]')
    def drag(panel,dx,dy):
        b=panel.locator('.v2-drag-shield').bounding_box()
        x,y=b['x']+b['width']/2,b['y']+b['height']/2
        page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+dx,y+dy,steps=6);page.mouse.up()
    def change():page.get_by_role('button',name='Muokkaa asettelua').click(timeout=2500)
    def done():page.locator('.v2-layout-edit-bar .v2-btn-gold').click(timeout=2500)
    b=left.bounding_box()
    change();drag(left,54,170);done()
    print('Drag:',b,left.bounding_box())
    assert abs(left.bounding_box()['y']-b['y']-170)<2
    assert page.locator('.v2-top-chrome').evaluate('e=>getComputedStyle(e).backgroundImage')=='none'
    assert page.evaluate("""() => {
      const sky=document.querySelector('.katko43-sky');
      return sky?.getContext('2d').getImageData(0,0,1,1).data[3]===255;
    }""")
    def values():return page.evaluate("JSON.parse(localStorage.getItem('pirstale:ui-settings:v1'))")
    def lock():page.get_by_role('button',name='Lukitse asettelu',exact=True).click(timeout=2500)
    def bounds():
        return page.evaluate("""() => {
          const box=e=>e.getBoundingClientRect(), shown=b=>b.width && b.height;
          const blocks=Array.from(document.querySelectorAll('.v2-brand-logo,.v2-top-chrome .v2-draggable'),box);
          const overlap=(a,b)=>a.x<b.right-.5&&a.right>b.x+.5&&a.y<b.bottom-.5&&a.bottom>b.y+.5;
          const bad=blocks.filter((a,i)=>!shown(a)||a.x<0||a.right>innerWidth+.5||a.y<46||a.bottom>innerHeight+.5||blocks.slice(i+1).some(b=>overlap(a,b)));
          const buttons=Array.from(document.querySelectorAll('.v2-top-chrome button'));
          const misses=buttons.filter(b=>{
            const a=box(b), clip=box(b.closest('.v2-nav-dock,.v2-top-right-row'));
            const x=a.x+a.width/2,y=a.y+a.height/2;
            return (x>=clip.x&&x<=clip.right&&y>=clip.y&&y<=clip.bottom&&!b.contains(document.elementFromPoint(x,y)))||buttons.some(o=>o!==b&&o.closest('.v2-draggable')===b.closest('.v2-draggable')&&overlap(a,box(o)));
          }).map(b=>b.ariaLabel||b.textContent);
          const settings=document.querySelector('[aria-label="Asetukset"]');
          const r=box(settings);
          return {bad,misses,blocks,gear:settings.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),frame:box(document.querySelector('.katko43-frame'))};
        }""")
    def size(w,h,custom=False):
        page.set_viewport_size(dict(width=w,height=h));page.wait_for_timeout(120)
        f.wait_for_function("w=>document.querySelector('canvas').width===w&&document.querySelector('canvas').height===innerHeight",arg=w,timeout=3000)
        z=bounds()
        if w in [1024,390,1440,1366,844,320,2560,1350]:shot(str(w)+('-custom' if custom else ''))
        assert not z['bad'] and not z['misses'] and z['gear'],(w,h,z)
        assert abs(z['frame']['bottom']-h)<=1 and z['frame']['width']==w,(w,h,z)
        assert all(a['bottom']<=z['frame']['y']+1 for a in z['blocks']),(w,h,z)
        assert f.evaluate('s.logos')==0
    def canvas_click(name):
        x,y=f.evaluate("""name=>{const a=s.areas.find(a=>a.title===name);return [a.x+a.w/2,a.y+a.h/2]}""",name)
        b=iframe.bounding_box()
        hit=page.evaluate('([x,y])=>document.elementFromPoint(x,y)?.className',[b['x']+x,b['y']+y])
        assert hit=='katko43-frame',(name,hit,x,y,bounds())
        page.mouse.click(b['x']+x,b['y']+y)
    def map_roundtrip():
        canvas_click('Retkikartta');assert f.evaluate('s.map'),bounds()
        assert f.evaluate('s.logos')==0,('Duplicate map logo',page.viewport_size)
        assert page.locator('.v2-brand-logo img:visible').count()==1
        canvas_click('Kaupunki');assert not f.evaluate('s.map'),bounds()
    change();drag(right,-65,90);done();lock()
    saved=values();assert saved['layoutLocked'] and saved['panelOffsets']==dict(topLeft=dict(x=54,y=170),topRight=dict(x=-65,y=90)),saved
    positions=[a.bounding_box() for a in (left,right)]
    page.mouse.move(positions[0]['x']+1,positions[0]['y']+12);page.mouse.down()
    page.mouse.move(440,560,steps=6);page.mouse.up()
    assert values()==saved and positions==[a.bounding_box() for a in (left,right)]
    page.reload();f=enter();assert values()==saved
    assert positions==[a.bounding_box() for a in (left,right)]
    assert page.locator('.v2-top-chrome .v2-drag-shield').count()==0
    print('Both panels: drag, finish, lock and reload PASS')
    sizes=[(2560,1080),(1920,1080),(1600,900),(1440,900),(1366,768),(1350,768),(1280,720),(1024,768),(844,390),(768,1024),(390,844),(320,568)]
    for w,h in sizes:size(w,h,True);map_roundtrip()
    assert saved==values()
    print('Saved layout and map roundtrips PASS',len(sizes))
    # A formerly wide layout must not stay stuck at the viewport edge after re-editing.
    start=left.bounding_box()['y']
    change();drag(left,0,-36);done()
    assert abs(left.bounding_box()['y']-start+36)<2,(start,left.bounding_box(),values())
    change();page.locator('.v2-layout-edit-bar .v2-btn-obsidian').click(timeout=2500);done()
    assert not values()['panelOffsets']
    for w,h in reversed(sizes):size(w,h);map_roundtrip()
    print('Reset layout and map roundtrips PASS',len(sizes))
    def custom(opts):
        page.evaluate("opts=>localStorage.setItem('pirstale:ui-settings:v1',JSON.stringify(opts))",opts)
        page.reload();return enter()
    f=custom(dict(panelOffsets=dict(topRight=dict(x=-2400,y=-1000),topLeft=dict(x=2200,y=1200)),panelScales=dict(topRight=2,topLeft=2)))
    for w,h in [(1920,1080),(1440,900),(844,390),(390,844)]:size(w,h,True);map_roundtrip()
    f=custom(dict(panelSizes=dict(topLeft=dict(w=130,h=470),topRight=dict(w=250)),panelScales=dict(topRight=1.6,topLeft=1.6)))
    for w,h in [(1440,900),(390,844)]:size(w,h,True);map_roundtrip()
    print('Extreme offsets, zoom, vertical menu and single map logo PASS')
    f=custom({});size(390,844)
    # Native touch pointer capture and default scrolling must survive the iframe.
    for target in [page.locator('.v2-nav-btn').last,page.locator('.v2-nav-btn').first,page.locator('.v2-util-btn').first,page.locator('.v2-util-gear').last]:
        target.scroll_into_view_if_needed(timeout=1500)
        assert target.evaluate("e=>{const b=e.getBoundingClientRect();return e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))}"),target.inner_text()
    page.get_by_role('button',name='Muokkaa asettelua').tap(timeout=2500)
    touch=page.context.new_cdp_session(page)
    for kind,points in [('touchStart',[dict(x=200,y=65)]),('touchMove',[dict(x=200,y=195)]),('touchEnd',[])]:
        touch.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=points))
    done();assert abs(values()['panelOffsets']['topLeft']['y']-130)<2,values()
    map_roundtrip()
    f=custom({});size(1920,1080)
    change();edge=left.locator('.v2-win-edge.is-e');a=edge.bounding_box()
    x,y=a['x']+3,a['y']+16
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x-100,y,steps=4);page.mouse.up()
    assert abs(values()['panelSizes']['topLeft']['w']-b['width']+100)<2,values()
    page.mouse.move(340,76);page.mouse.wheel(0,-90)
    page.wait_for_function("JSON.parse(localStorage.getItem('pirstale:ui-settings:v1')).panelScales.topLeft>1.4",timeout=3000)
    done();print('Touch drag, edge resize and wheel zoom PASS')
    page.get_by_role('button',name='Asetukset',exact=True).click(timeout=2500)
    page.locator('.ui-settings-close').click(timeout=2500)
    page.get_by_role('button',name='Taistelu',exact=True).first.click(timeout=2500)
    page.wait_for_function("location.hash==='#battle'&&!document.querySelector('.katko43-frame')")
    assert page.locator('.katko43-sky').count()==0
    print('Settings and Taistelu exit PASS')
    assert not errors,errors
    browser.close()
