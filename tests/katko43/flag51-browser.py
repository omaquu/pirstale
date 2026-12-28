"""Offline Chrome probe: uv run --offline --no-project --with playwright python tests/katko43/flag51-browser.py [scratch-dir]"""
from pathlib import Path
from urllib.parse import urlparse
import sys
from playwright.sync_api import sync_playwright

root = Path('src/katko').resolve()
art={p.stem:p for p in Path('public/katko43/art').iterdir() if p.suffix in ['.webp','.png']}
art.update({p.stem:p for p in Path('public/cards/nyx/usvavala').glob('*.webp')})
shots = Path(sys.argv[1]) if len(sys.argv)>1 else None

def local(route):
    p = urlparse(route.request.url)
    if p.hostname != 'flags.test': return route.abort()
    if p.path == '/': return route.fulfill(content_type='text/html', body='<meta charset=utf-8><meta name=katko43 content=1><style>body{margin:0;background:#191325}canvas{touch-action:none}</style><script type=importmap>{"imports":{"three":"/three.module.js"}}</script><canvas></canvas>')
    if p.path in ['/three.module.js','/three.core.js']:
        return route.fulfill(path=Path('node_modules/three/build')/p.path[1:], content_type='text/javascript')
    if p.path[1:] in art:return route.fulfill(path=art[p.path[1:]])
    f = (root/p.path[1:]).resolve()
    if not f.is_relative_to(root) or f.suffix not in ['.mjs','.json']:return route.abort()
    route.fulfill(path=f, content_type='text/javascript' if f.suffix=='.mjs' else 'application/json')

def banners(page):
    ratios = page.evaluate('''async()=>{
      const {drawBanner39}=await import('./banner39.mjs');
      const sheet=document.querySelector('canvas');sheet.width=2160;sheet.height=930;
      const out=sheet.getContext('2d');
      function render(size,flag,t=1,owner='player',wind=1){
        const node=document.createElement('canvas');node.width=node.height=size+16;
        drawBanner39(node.getContext('2d'),10,size+8,size,t,wind,owner,'vale',flag);return node;
      }
      const counts=[];
      for(const size of [77,151]){
        const designs=new Set();
        for(let color=0;color<6;color++)for(let symbol=0;symbol<12;symbol++){
          const flag={color,symbol},img=render(size,flag);
          designs.add(img.toDataURL());
          out.drawImage(img,symbol*180+(size<100?95:0),color*155+(size<100?70:0));
        }
        counts.push(designs.size);
        const flag={color:0,symbol:1};
        const pixels=(...args)=>render(size,...args).toDataURL();
        if(pixels(flag)===pixels(flag,2)||pixels(flag,1,'player',0)!==pixels(flag,2,'player',0))throw Error('wind');
        if(pixels(null)!==pixels({color:99,symbol:0}))throw Error('invalid flag');
        if(pixels(flag)===pixels(flag,1,'rival'))throw Error('indistinguishable rival');
      }
      return counts;
    }''')
    print('Distinct flags (cached, direct)', ratios)
    if shots:page.screenshot(path=shots/'flag51-sheet.png')
    assert ratios==[72,72]

def enlist(page):
    page.evaluate('''async()=>{
      const {prepareEnlist43,enlist43}=await import('./enlist43.mjs');
      const {leaders}=await import('./pirstale.mjs');
      const {ink,image}=await import('./ink35.mjs');
      window.ART={town40vale:'/town40vale'};
      for(const h of leaders){h.instance=h.id+'-physical';ART[h.id]='/'+h.id}
      const originals=leaders.slice();
      const canvas=document.querySelector('canvas');
      window.start=(n,scale)=>{
        leaders.splice(0,leaders.length,...Array.from({length:n},(_,i)=>({...originals[i%3],instance:'hero-'+i})));
        window.calls=[];window.s={send:(...a)=>calls.push(a),route43:k=>calls.push(['route',k]),mx:-1,my:-1};
        prepareEnlist43(s,null,1);
        canvas.width=(canvas.logicalWidth=innerWidth)*scale;canvas.style.width=innerWidth+'px';
        canvas.height=(canvas.logicalHeight=innerHeight)*scale;canvas.style.height=innerHeight+'px';
        canvas.getContext('2d').scale(scale,scale);
        window.paint=()=>enlist43(s,ink(canvas,s));paint();
      };
      canvas.onpointerdown=e=>{
        const hit=s.areas.findLast(a=>e.clientX>=a.x&&e.clientX<a.x+a.w&&e.clientY>=a.y&&e.clientY<a.y+a.h);
        hit?.fn();paint();
      };
      window.ready=()=>Object.keys(ART).filter(k=>k==='town40vale'||k.startsWith('flag51-')||originals.some(h=>h.id===k)).every(k=>image(k));
      window.render=()=>{paint();return canvas.toDataURL()};
    }''')
    def click(title):
        a=page.evaluate('title=>s.areas.find(a=>a.title.startsWith(title))',title)
        assert a,title
        action=page.touchscreen.tap if w<900 else page.mouse.click
        action(a['x']+a['w']/2,a['y']+a['h']/2)
    for w,h in [(1440,900),(390,712),(320,480),(844,320),(1280,590),(568,300),(480,320),(740,245),(360,400)]:
        page.set_viewport_size({'width':w,'height':h})
        page.evaluate('start(8,innerWidth<500?2:1)')
        page.wait_for_function('ready()');page.evaluate('paint()')
        areas=page.evaluate('s.areas')
        assert sum(a['title'].startswith(('Väri · ','Tunnus · ')) for a in areas)==12,[a['title'] for a in areas]
        for i,a in enumerate(areas):
            if a['title'].startswith('Hero · ') and h>=300: assert a['w']>=74,a
            assert 0<=a['x']<=w-a['w']+.01 and 0<=a['y']<=h-a['h']+.01,a
            for b in areas[:i]:
                assert any(a[d]+a[k]<=b[d]+.01 or b[d]+b[k]<=a[d]+.01 for d,k in [('x','w'),('y','h')]),(a,b)
        click('Lisää tunnuksia');click('Tunnus · Lohikäärme');assert page.evaluate('s.enrolling.flag51.symbol')==11
        click('Lisää tunnuksia');click('Hero · Rauta');click('Väri · Safiiri');click('Tunnus · Kuunsirppi')
        # The higher-tier cards now precede Sara, even across a page boundary.
        for _ in range(8):
            if page.evaluate('s.areas.some(a=>a.title.startsWith("Hero · Sara"))'):break
            click('›')
        click('Hero · Sara')
        assert page.evaluate('s.enrolling.flag51')=={'color':2,'symbol':2}
        if shots:page.screenshot(path=shots/f'flag51-{w}.png')
        if w in [390,1440]:
            assert page.evaluate('async()=>{const frame=render();await new Promise(r=>setTimeout(r,150));return frame!==render()}')
            assert page.evaluate('s.reduce=true;render()===render()')
        click('›');click('‹');click('Vahvista sankarit')
        assert page.evaluate('calls')==[['enlist43','hero-0','hero-1']]
        assert page.evaluate('s.enrolling.flag51')=={'color':2,'symbol':2}
        page.evaluate('start(2,1)');click('Hero · Rauta');click('Valitse kaksi sankaria')
        assert page.evaluate('calls')==[]
        click('Hero · Sara');click('Vahvista sankarit')
        assert page.evaluate('calls')==[['enlist43','hero-0','hero-1']]
        assert page.evaluate('s.enrolling.flag51')=={'color':0,'symbol':0}
        if shots and w in [390,1440]:page.screenshot(path=shots/f'flag51-pair-{w}.png')
        page.evaluate('start(1,1)');click('Mirellan kauppaan')
        assert page.evaluate('calls')==[['route','shop']]
        print(w,h,'OK')

def town(page):
    page.evaluate('images=>Object.assign(ART,images)',{k:'/'+k for k in art})
    page.evaluate('''async()=>{
      const {list43}=await import('./menu43.mjs');
      await (await import('./town35.mjs')).townReady;
      const {flagMenu51}=await import('./flagView51.mjs');
      const {ink}=await import('./ink35.mjs');
      const canvas=document.querySelector('canvas');
      window.town=()=>{
        start(2,1);s.m={tab:'flag51'};s.stack=[];s.g={strategy46:{flag51:{color:0,symbol:1}}};
        window.paint=()=>{
          const rows=[],u=ink(canvas,s);u.rect(0,0,u.W,u.H,'#17101c');
          const heading=flagMenu51(s,(title,desc,fn,on,art)=>rows.push({title,desc,fn,on,art}));
          list43(s,u,{...heading,rows,close:()=>{}});
        };
        paint();
      };
    }''')
    for w,h in [(390,712),(1280,720)]:
        page.set_viewport_size({'width':w,'height':h});page.evaluate('town()')
        for title in ['Vaihda väri','Vaihda tunnus','Vahvista lippu']:
            a=page.evaluate('title=>s.areas.find(a=>a.title===title)',title)
            assert a,title
            action=page.touchscreen.tap if w<900 else page.mouse.click
            action(a['x']+a['w']/2,a['y']+a['h']/2)
        page.wait_for_function('ready()');page.evaluate('paint()')
        assert page.evaluate('calls.map(a=>a.slice(0,3))')==[['flag51',1,2]]
        assert page.evaluate('s.g.strategy46.flag51')=={'color':0,'symbol':1}
        if shots:page.screenshot(path=shots/f'flag51-town-{w}.png')
        print('Town',w,h,'OK')

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    page=browser.new_page(viewport={'width':2160,'height':930},has_touch=True)
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.route('**/*',local)
    page.goto('http://flags.test/')
    banners(page)
    enlist(page)
    town(page)
    assert not errors,errors
    browser.close()
