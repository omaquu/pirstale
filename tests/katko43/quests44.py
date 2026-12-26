"""Run from the checkout: uv run --with playwright python tests/katko43/quests44.py.
In-memory bundle, isolated local assets; no server, accounts or build output.
"""
import os
import subprocess
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
public = root / 'public'
# Derive asset URLs from the source tree, not the last shared build.
manifest = r"""
import {readdirSync} from 'node:fs';
import {art42} from './src/katko/soldier42-art.mjs';
const images={};
for(const root of ['./art','../cards/nyx/usvavala'])
  for(const name of readdirSync('public/katko43/'+root))
    if(/\.(webp|png)$/.test(name))images[name.split('.')[0]]=root+'/'+name;
for(let i=0;i<30;i++)if(images[art42(i)])images[i]=images[art42(i)];
for(const kind of ['Beast','Soldier'])images['pack42'+kind]=`../cards/katko43/wrapper${kind}.webp`;
process.stdout.write('const ART='+JSON.stringify(images));
"""
art = subprocess.check_output(['node','--input-type=module','-e',manifest],cwd=root)
out = os.environ.get('QUESTS44_SHOTS')
shots = Path(out) / 'quests44' if out else None
if shots:
    shots.mkdir(exist_ok=True)
entry = r"""
import { create43, dispatch42 } from './src/katko/realm42.mjs';
import { chaptersFor } from './src/katko/chronicle40.mjs';
import { lesson42 } from './src/katko/guide42data.mjs';
import { townReady } from './src/katko/town35.mjs';
import { menu } from './src/katko/menus35.mjs';
import { ink } from './src/katko/ink35.mjs';
const canvas = document.querySelector('canvas'), c=canvas.getContext('2d');
const s=window.s={g:create43(100,4),m:{tab:'guide40'},stack:[],plots:[],map:false,reduce:true,mx:-1,my:-1,
  open(tab,key,plot){if(s.m)s.stack.push(s.m);s.m={tab,key,plot,page:0}},
  close(){s.m=null;s.stack=[]}, back(){s.m=s.stack.pop()},
  send(k,a,b,after){dispatch42(s.g,{k,a,b,rev:s.g.rev},s.g.last);after?.()},
  swap(){s.map=!s.map}, select(id){s.destination=id}
};
const fill=c.fillText.bind(c);
c.fillText=function(t,x,y,...args){if(this===c)s.text.push(String(t));return fill(t,x,y,...args)};
function draw(){
  canvas.width=innerWidth;canvas.height=innerHeight;
  c.fillStyle='#241c22';c.fillRect(0,0,innerWidth,innerHeight);
  s.text=[];const u=ink(canvas,s);
  if(['guide40','resources42','house','confirm','train41'].includes(s.m?.tab)) menu(s,u);
}
window.draw=draw;
window.sync=due=>{dispatch42(s.g,{k:'sync'},due);s.synced38=null;draw()};
window.current=()=>{s.close();s.open('guide40');draw()};
window.pick=i=>{s.m={tab:'guide40',key:i};draw()};
window.sweep=()=>chaptersFor(s.g).map((q,i)=>{
  pick(i);
  const p=lesson42(s.g,q), out=s.areas.filter(a=>a.w<=0||a.h<=0||a.x<0||a.y<0||a.x+a.w>innerWidth+.01||a.y+a.h>innerHeight+.01);
  return {id:q.id,bounds:out.length,goal:s.text.includes(p.goal),reward:p.prizes.every(r=>s.text.includes(r.label)),
    story:s.text.join(' ').includes(p.story),steps:p.steps.every(step=>s.text.join(' ').includes(step))};
});
canvas.onpointerdown=e=>{s.areas.findLast(a=>a.x<=e.x&&a.y<=e.y&&a.x+a.w>e.x&&a.y+a.h>e.y)?.fn();draw()};
townReady.then(()=>{draw();window.ready=true}).catch(e=>{window.failure=String(e)});
"""
build = "require('esbuild').build({stdin:{contents:require('fs').readFileSync(0,'utf8'),resolveDir:process.cwd()},bundle:true,write:false,platform:'browser'}).then(b=>process.stdout.write(b.outputFiles[0].contents))"
bundle = subprocess.check_output(['node','-e',build], input=entry.encode(), cwd=root)

def serve(r):
    url = urlparse(r.request.url)
    if url.hostname != 'quests.invalid':
        return r.abort()
    if url.path == '/katko43/':
        return r.fulfill(content_type='text/html',body='<meta charset=utf-8><meta name=katko43><style>body{margin:0}canvas{display:block}</style><canvas></canvas><script src="qa.js"></script>')
    if url.path == '/katko43/qa.js':
        return r.fulfill(content_type='text/javascript',body=art+b';\n'+bundle)
    path=(public/url.path.lstrip('/')).resolve()
    if path.is_relative_to(public) and path.is_file():
        return r.fulfill(path=path)
    return r.abort()

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome',headless=True)
    print('Chrome', browser.version, shots)
    pg=browser.new_page(viewport={'width':1280,'height':720},has_touch=True)
    errors=[]
    pg.on('pageerror',lambda e: (errors.append(str(e)),print(e)))
    pg.on('requestfailed',lambda r: errors.append(r.url))
    pg.route('**/*',serve)
    pg.goto('https://quests.invalid/katko43/')
    pg.wait_for_function('window.ready||window.failure')
    assert pg.evaluate('window.ready'), (pg.evaluate('window.failure'),errors)
    def click(label, touch=False):
        a=pg.evaluate('t=>{const a=s.areas.find(a=>a.title===t);return a&&[a.x+a.w/2,a.y+a.h/2]}',label)
        assert a, (label,pg.evaluate('s.areas.map(a=>a.title)'))
        (pg.touchscreen.tap if touch else pg.mouse.click)(*a)
    def snap(name):
        pg.wait_for_timeout(160)
        pg.evaluate('draw()')
        if shots:
            pg.screenshot(path=shots/(name+'.png'))
    snap('start')
    click('Avaa Kylä')
    assert pg.evaluate("s.m.tab==='house' && s.m.key==='castle' && !s.g.chronicle.done.castle")
    click(pg.evaluate("s.areas.find(a=>a.title.startsWith('Päivitä')).title"))
    pg.evaluate('current()')
    click('Lunasta palkinto')
    assert pg.evaluate("s.g.chronicle.next===1 && s.text.some(t=>t.includes('02:00:00'))")
    pg.evaluate('s.synced38=performance.now()-1500;draw()')
    assert pg.evaluate("s.text.some(t=>t.includes('01:59:59'))")
    snap('timer')
    click('Resurssit');click('Tehtävät');click('›',True)
    assert pg.evaluate('s.m.key===2')
    click('Nykyinen tehtävä')
    assert pg.evaluate('s.m.key==null')
    click('Kuormapiha')
    assert pg.evaluate("s.m.tab==='confirm' && s.m.key==='dock' && !('dock' in s.g.plots)")
    click('Rakenna')
    pg.evaluate('sync(s.g.chronicle.keepDue);current()')
    for _ in range(2):
        click('Lunasta palkinto')
    click('Sulatto');click('Rakenna')
    pg.evaluate("sync(s.g.construction.find(a=>a.k==='smelt').end);current()")
    click('Lunasta palkinto')
    pg.evaluate('sync(s.g.last+15000)')
    click('Sulatto');click('Kerää erät')
    pg.evaluate('current()')
    click('Lunasta palkinto')
    snap('recruit')
    click('Värvää')
    assert pg.evaluate("s.areas.filter(a=>a.title.startsWith('Avaa · ')).length>1")
    click('Avaa · Keihäsmies');click('Lisää · Keihäsmies');click('Kouluta · Keihäsmies × 2')
    pg.evaluate('current()')
    assert pg.evaluate("s.text.some(t=>t.includes('00:30:00'))")
    pg.evaluate('sync(s.g.chronicle.firstDue)')
    click('Lunasta palkinto');click('Avaa reservi')
    assert pg.evaluate('s.reserveOpen43 && !s.m && s.g.chronicle.next===6')
    pg.evaluate('''() => {
      s.send('transfer43',[-1,0,24,0],s.g.home);current();
    }''')
    click('Lunasta palkinto')
    pg.evaluate('sync(s.g.drills[0].end)')
    click('Avaa reservi')
    pg.evaluate("s.send('transfer43',[-1,1,24,0],s.g.home);current()")
    click('Lunasta palkinto');click('Retkikartalle')
    assert pg.evaluate('s.map && !s.m && s.g.chronicle.next===8')
    print('Kylä → Kuormapiha → Sulatto → keruu → Värvää → Reservi → Linna ja Retki → kartta OK')
    for w,h in [(1280,720),(2560,1080),(390,844),(282,730),(844,390),(568,320),(320,568)]:
        pg.set_viewport_size({'width':w,'height':h})
        checks=pg.evaluate('sweep()')
        assert len(checks)==13
        failures=[row for row in checks if row['bounds'] or not all(row[k] for k in ['goal','reward','steps','story'])]
        print(w,h,len(checks),'pages, errors:',failures)
        pg.evaluate('pick(12)');snap('end-'+str(w))
        if w==1280 and shots:
            for i in range(13):
                pg.evaluate('pick',i)
                snap('chapter-'+str(i+1))
        assert not failures
    pg.set_viewport_size({'width':1280,'height':720})
    pg.evaluate('''() => {
      s.g.chronicle.next=13; current();
    }''')
    click('Valmis')
    assert pg.evaluate('!s.m')
    assert not errors, errors
    pg.goto('about:blank')
    pg.unroute_all(behavior='wait')
    browser.close()
