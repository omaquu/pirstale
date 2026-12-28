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
    def clear_chrome():
        layers=page.evaluate("""() => {
          const bar=document.querySelector('.v2-top-chrome');
          const style=(node,pseudo)=>{
            const s=getComputedStyle(node,pseudo);
            return [s.backgroundColor,s.backgroundImage,s.backdropFilter,s.boxShadow];
          };
          return [style(bar),style(bar,'::before'),style(bar,'::after'),
                  ...['.v2-brand-logo','.v2-nav-dock','.v2-top-right'].map(q=>style(bar.querySelector(q)))];
        }""")
        assert all(layer==['rgba(0, 0, 0, 0)','none','none','none'] for layer in layers[:4]),layers
        assert all(layer[1]!='none' and layer[2]=='none' for layer in layers[4:]),layers
    shot('desktop')
    clear_chrome()
    print('Host logo, canvas logos, background:',page.locator('.v2-brand-logo img:visible').count(),f.evaluate('s.logos'),page.locator('.v2-top-chrome').evaluate('e=>getComputedStyle(e).backgroundImage'))
    assert f.evaluate('s.logos')==0
    left=page.locator('[data-panel-id=topLeft]')
    right=page.locator('[data-panel-id=topRight]')
    def drag(panel,dx,dy):
        b=panel.locator('.v2-drag-shield').bounding_box()
        x,y=b['x']+b['width']/2,b['y']+b['height']/2
        area=iframe.bounding_box() if iframe.count() else None
        page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+dx,y+dy,steps=6)
        if area:assert iframe.bounding_box()==area,'Game area shifted during drag'
        page.mouse.up()
        if area:assert iframe.bounding_box()==area,'Game area shifted after drag'
    extra=page.get_by_role('button',name='Lisävalikko')
    def change():
        if extra.is_visible() and extra.get_attribute('aria-expanded')=='false':extra.tap()
        page.get_by_role('button',name='Muokkaa asettelua').click(timeout=2500)
    def done():page.locator('.v2-layout-edit-bar .v2-btn-gold').click(timeout=2500)
    logo=page.locator('.v2-brand-logo')
    frame_start=iframe.bounding_box()
    def stable():
        box=iframe.bounding_box()
        assert box==frame_start,('Layout changed the game area',frame_start,box)
        assert f.evaluate('[innerWidth,innerHeight]')==[box['width'],box['height']]
    chat=page.locator('[data-panel-id=chat]')
    toggle=chat.locator('.v2-qpill')
    chatbox=chat.get_by_label('Pelaajachat',exact=True)
    assert toggle.is_visible() and 'Avaa chat' in toggle.inner_text(), 'Missing room chat'
    toggle.click(timeout=2000);stable();shot('chat')
    assert chatbox.get_by_role('tab',name='Yleinen').is_visible()
    assert chatbox.get_by_role('textbox').is_visible()
    assert chatbox.evaluate('e=>getComputedStyle(e).backdropFilter')=='none'
    chatbox.get_by_title('Piilota chat').click(timeout=2000);stable()
    assert not chatbox.count()
    start_logo=logo.bounding_box()
    b=left.bounding_box()
    change()
    assert iframe.get_attribute('data-layout-edit')=='1', 'Kätkö edit mode not signalled'
    assert page.evaluate('document.elementFromPoint(900,600).matches(".katko43-frame")'), 'Iframe blocked in edit mode'
    f.evaluate("() => {window.hits=0;addEventListener('pointerdown',()=>hits++)}")
    page.mouse.click(900,600)
    assert f.evaluate('hits')==1
    assert logo.locator('.v2-drag-shield').count()==1, 'Logo cannot be moved in layout mode'
    drag(logo,30,85);done();stable()
    assert iframe.get_attribute('data-layout-edit') is None
    assert left.bounding_box()==b
    for axis,delta in zip(('x','y'),(30,85)):
        assert abs(logo.bounding_box()[axis]-start_logo[axis]-delta)<2,logo.bounding_box()
    change();drag(left,54,650);done();stable()
    print('Drag:',b,left.bounding_box())
    assert abs(left.bounding_box()['y']-b['y']-650)<2,left.bounding_box()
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
          const visible=e=>shown(box(e))&&getComputedStyle(e).visibility!=='hidden';
          const blocks=Array.from(document.querySelectorAll('.v2-brand-logo,.v2-top-chrome .v2-draggable,.katko-tools61')).filter(visible).map(box);
          const overlap=(a,b)=>a.x<b.right-.5&&a.right>b.x+.5&&a.y<b.bottom-.5&&a.bottom>b.y+.5;
          const bad=blocks.filter((a,i)=>!shown(a)||a.x<0||a.right>innerWidth+.5||a.y<46||a.bottom>innerHeight+.5||blocks.slice(i+1).some(b=>overlap(a,b)));
          const buttons=Array.from(document.querySelectorAll('.v2-top-chrome button')).filter(visible);
          const misses=buttons.filter(b=>{
            const a=box(b), clip=box(b.closest('.v2-nav-dock,.v2-top-right-row')||b);
            const x=a.x+a.width/2,y=a.y+a.height/2;
            return (x>=clip.x&&x<=clip.right&&y>=clip.y&&y<=clip.bottom&&!b.contains(document.elementFromPoint(x,y)))||buttons.some(o=>o!==b&&o.closest('.v2-draggable')===b.closest('.v2-draggable')&&overlap(a,box(o)));
          }).map(b=>b.ariaLabel||b.textContent);
          const gear=document.querySelector('[aria-label="Asetukset"]');
          const settings=visible(gear)?gear:document.querySelector('.katko-tools61');
          const r=box(settings);
          return {bad,misses,blocks,gear:settings.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),frame:box(document.querySelector('.katko43-frame'))};
        }""")
    def size(w,h,custom=False):
        page.set_viewport_size(dict(width=w,height=h));page.wait_for_timeout(120)
        f.wait_for_function("w=>document.querySelector('canvas').width===w&&document.querySelector('canvas').height===innerHeight",arg=w,timeout=3000)
        z=bounds()
        if w in [1024,390,1440,1366,844,320,2560,1350]:shot(str(w)+('-custom' if custom else ''))
        if not custom:
            assert not z['bad'] and not z['misses'] and z['gear'],(w,h,z)
        else:
            assert all(a['x']>=0 and a['right']<=w+.5 and a['y']>=46 and a['bottom']<=h+.5 for a in z['blocks']),(w,h,z)
        assert abs(z['frame']['bottom']-h)<=1 and z['frame']['width']==w,(w,h,z)
        small=w<=960 or h<=520
        assert extra.is_visible()==small
        assert z['frame']['y']==(94 if small else frame_start['y']),(w,h,z)
        if small and not custom:
            assert not right.is_visible();extra.tap();assert right.is_visible() and bounds()['gear']
            extra.tap();assert not right.is_visible() and iframe.bounding_box()['y']==94
        if not custom:assert all(a['bottom']<=z['frame']['y']+1 for a in z['blocks']),(w,h,z)
        assert f.evaluate('s.logos')==0
        if not custom:
            toggle_box=toggle.bounding_box()
            assert toggle_box['y']+toggle_box['height']<=z['frame']['y'],('Chat covers canvas',toggle_box,z)
            assert toggle.evaluate('e=>{const b=e.getBoundingClientRect();return e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))}')
    def canvas_click(name):
        x,y=f.evaluate("""name=>{const a=s.areas.find(a=>a.title===name);return [a.x+a.w/2,a.y+a.h/2]}""",name)
        b=iframe.bounding_box()
        hit=page.evaluate('([x,y])=>document.elementFromPoint(x,y)?.className',[b['x']+x,b['y']+y])
        assert hit=='katko43-frame',(name,hit,x,y,bounds())
        page.mouse.click(b['x']+x,b['y']+y)
    def map_roundtrip():
        canvas_click('Retkikartta');assert f.evaluate('s.map'),bounds()
        assert f.evaluate('s.logos')==0,('Duplicate map logo',page.viewport_size)
        assert page.locator('.v2-brand-logo img:visible').count()==int(not extra.is_visible())
        canvas_click('Kaupunki');assert not f.evaluate('s.map'),bounds()
    # Overlap deliberately; neither overlay may push the other away.
    left_before=left.bounding_box();right_before=right.bounding_box()
    change();drag(right,-360,650);done();stable()
    assert left.bounding_box()==left_before
    assert abs(right.bounding_box()['y']-right_before['y']-650)<2,right.bounding_box()
    assert abs(right.bounding_box()['x']-right_before['x']+360)<2,right.bounding_box()
    change();drag(right,295,100);done();stable();lock()
    saved=values();assert saved['layoutLocked'] and saved['panelOffsets']==dict(topLeft=dict(x=54,y=650),topRight=dict(x=-65,y=750)),saved
    positions=[a.bounding_box() for a in (left,right,logo)]
    page.mouse.move(positions[0]['x']+1,positions[0]['y']+12);page.mouse.down()
    page.mouse.move(440,560,steps=6);page.mouse.up()
    assert values()==saved and positions==[a.bounding_box() for a in (left,right,logo)]
    page.reload();f=enter();assert values()==saved
    assert positions==[a.bounding_box() for a in (left,right,logo)]
    assert page.locator('.v2-top-chrome .v2-drag-shield').count()==0
    clear_chrome();shot('moved')
    print('Logo and both panels: drag, finish, lock and reload PASS')
    sizes=[(2560,1080),(1920,1080),(1600,900),(1440,900),(1366,768),(1350,768),(1280,720),(1024,768),(844,390),(768,1024),(390,844),(320,568)]
    for w,h in sizes:size(w,h,True);map_roundtrip()
    assert saved==values()
    print('Saved layout and map roundtrips PASS',len(sizes))
    # A formerly wide layout must not stay stuck at the viewport edge after re-editing.
    size(1350,650,True)
    start=left.bounding_box()['y']
    change();drag(left,0,-36);done()
    assert abs(left.bounding_box()['y']-start+36)<2,(start,left.bounding_box(),values())
    f.evaluate("""() => {
      window.resets=0;
      addEventListener('message',e=>{if(e.source===parent&&e.origin===location.origin&&e.data?.type==='katko-layout-reset')resets++});
    }""")
    change();page.locator('.v2-layout-edit-bar .v2-btn-obsidian').click(timeout=2500);done()
    f.wait_for_function('resets===1',timeout=2000)
    assert not values()['panelOffsets']
    size(1920,1080);assert logo.bounding_box()==start_logo,logo.bounding_box()
    print('Fixed frame, independent overlays and iframe edit/reset PASS',frame_start)
    for w,h in reversed(sizes):size(w,h);map_roundtrip()
    print('Reset layout and map roundtrips PASS',len(sizes))
    def custom(opts):
        page.evaluate("opts=>localStorage.setItem('pirstale:ui-settings:v1',JSON.stringify(opts))",opts)
        page.reload();return enter()
    f=custom(dict(panelOffsets=dict(topRight=dict(x=-2400,y=-1000),topLeft=dict(x=2200,y=1200)),panelScales=dict(topRight=2,topLeft=2)))
    for w,h in [(1920,1080),(1440,900),(844,390),(390,844)]:size(w,h,True)
    f=custom(dict(panelSizes=dict(topLeft=dict(w=130,h=470),topRight=dict(w=250)),panelScales=dict(topRight=1.6,topLeft=1.6)))
    for w,h in [(1440,900),(390,844)]:size(w,h,True)
    print('Extreme offsets, zoom, vertical menu and single map logo PASS')
    # Resized empty panel space must still hit the game.
    f=custom(dict(panelOffsets=dict(topLeft=dict(x=0,y=220),topRight=dict(x=-60,y=580)),
                  panelSizes=dict(topLeft=dict(w=1050,h=240),topRight=dict(w=1250))))
    size(1920,1080,True);stable()
    for panel in [left,right]:
        box=panel.bounding_box()
        hit=page.evaluate('([x,y])=>document.elementFromPoint(x,y).className',[box['x']+32,box['y']+box['height']-22])
        assert hit=='katko43-frame',('Invisible target',hit,box)
    f=custom({});size(390,844)
    toggle.tap(timeout=2000)
    assert chatbox.get_by_role('textbox').is_visible()
    change();drag(chat,0,180);done()
    chatbox.get_by_title('Piilota chat').tap(timeout=2000)
    assert not chatbox.count() and values()['panelOffsets']['chat']
    f=custom({});size(390,844)
    extra.tap()
    # Native touch pointer capture and default scrolling must survive the iframe.
    for target in [page.locator('.v2-nav-btn').last,page.locator('.v2-nav-btn').first,page.locator('.v2-util-btn').first,page.locator('.v2-util-gear').last]:
        target.scroll_into_view_if_needed(timeout=1500)
        assert target.evaluate("e=>{const b=e.getBoundingClientRect();return e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))}"),target.inner_text()
    page.get_by_role('button',name='Muokkaa asettelua').tap(timeout=2500)
    touch=page.context.new_cdp_session(page)
    for kind,points in [('touchStart',[dict(x=200,y=65)]),('touchMove',[dict(x=200,y=245)]),('touchEnd',[])]:
        touch.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=points))
    done();assert abs(values()['panelOffsets']['topLeft']['y']-180)<2,values()
    map_roundtrip()
    f=custom({});size(1920,1080)
    toggle.click(timeout=2000);stable()
    before=chat.bounding_box();change();drag(chat,-420,370);done();stable()
    after=chat.bounding_box()
    for axis,delta in zip(('x','y'),(-420,370)):
        assert abs(after[axis]-before[axis]-delta)<2,(before,after)
    assert 'chat' in values()['panelOffsets']
    chatbox.get_by_title('Piilota chat').click(timeout=2000);stable()
    assert not chatbox.count()
    def same_pin(target,box):
        here=target.bounding_box()
        assert all(abs(here[k]-box[k])<=2 for k in ('x','y')),(here,box)
    same_pin(toggle,after)
    assert page.evaluate('([x,y])=>document.elementFromPoint(x,y).matches(".katko43-frame")',[after['x']+16,after['y']+80])
    page.reload();f=enter();toggle.click(timeout=2000);stable()
    assert chat.bounding_box()==after,(after,chat.bounding_box())
    toggle.click(timeout=2000);assert not chatbox.count()
    same_pin(toggle,after)
    change();drag(chat,-360,-220);done();pin=toggle.bounding_box()
    toggle.click();same_pin(chatbox,pin)
    page.get_by_role('button',name='Taistelu',exact=True).first.click()
    page.wait_for_function("location.hash==='#battle'&&!document.querySelector('.katko43-frame')")
    page.locator('.v2-chat-anchor .v2-chat-box').wait_for(timeout=5000)
    same_pin(page.locator('.v2-chat-anchor .v2-chat-box'),pin)
    left.get_by_role('button',name='Kätkö',exact=True).click();f=enter();stable()
    same_pin(chatbox,pin);chatbox.get_by_title('Piilota chat').click();same_pin(toggle,pin)
    print('PlayerChatBox open and collapsed drag, click-through, reload and battle roundtrip PASS')
    change();edge=left.locator('.v2-win-edge.is-e');a=edge.bounding_box()
    x,y=a['x']+3,a['y']+16
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x-100,y,steps=4);page.mouse.up()
    assert abs(values()['panelSizes']['topLeft']['w']-b['width']+100)<2,values()
    page.mouse.move(340,76);page.mouse.wheel(0,-90)
    page.wait_for_function("JSON.parse(localStorage.getItem('pirstale:ui-settings:v1')).panelScales.topLeft>1.4",timeout=3000)
    done();stable();print('Touch drag, edge resize and wheel zoom PASS')
    page.get_by_role('button',name='Asetukset',exact=True).click(timeout=2500)
    assert page.locator('.ui-settings-backdrop').evaluate('e=>getComputedStyle(e).backdropFilter')=='none'
    page.locator('.ui-settings-close').click(timeout=2500)
    page.get_by_role('button',name='Taistelu',exact=True).first.click(timeout=2500)
    page.wait_for_function("location.hash==='#battle'&&!document.querySelector('.katko43-frame')")
    assert page.locator('.katko43-sky').count()==0
    assert page.locator('.v2-brand-logo.v2-draggable').count()==0
    assert page.locator('.v2-nav-dock').evaluate('e=>getComputedStyle(e).backdropFilter')!='none'
    print('Settings and Taistelu exit PASS')
    # The very same saved offsets must survive editing outside Kätkö.
    change();drag(left,30,185);done()
    shared=values()
    assert shared['panelOffsets']['topLeft']==dict(x=30,y=185),shared
    left.get_by_role('button',name='Kätkö',exact=True).click(timeout=2500)
    f=enter();stable()
    assert values()==shared and abs(left.bounding_box()['y']-b['y']-185)<2
    print('Shared layout from Taistelu to Kätkö PASS')
    f=custom({});size(3840,2160)
    before=left.bounding_box()
    change();drag(left,2540,1820);done()
    for axis,delta in zip(('x','y'),(2540,1820)):
        assert abs(left.bounding_box()[axis]-before[axis]-delta)<2,(left.bounding_box(),values())
    assert iframe.bounding_box()['y']==frame_start['y']
    saved=values()
    page.reload();f=enter()
    assert abs(left.bounding_box()['x']-before['x']-2540)<2 and abs(left.bounding_box()['y']-before['y']-1820)<2
    size(1920,1080,True)
    left.get_by_role('button',name='Taistelu',exact=True).click(timeout=2500)
    page.wait_for_function("location.hash==='#battle'&&!document.querySelector('.katko43-frame')")
    box=left.bounding_box()
    assert box['x']+box['width']<=1920.5 and box['y']+box['height']<=1080.5,(box,values())
    assert values()==saved
    print('4K lower-right drag and viewport correction on Taistelu PASS')
    assert not errors,errors
    browser.close()
