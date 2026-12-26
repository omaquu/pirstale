"""Root: uv run --no-project --with playwright python tests/katko43/rail44-browser.py [screenshot-dir]
Canvas-only check: no game API, save, server or output bundle.
"""
import json, subprocess, sys
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

entry = r"""
import {sidebar,sidebarWidth} from './src/katko/sidebar36.mjs';
import {ink} from './src/katko/ink35.mjs';
import {townReady} from './src/katko/town35.mjs';
import {create42,create43,dispatch42} from './src/katko/realm42.mjs';
import {transfer} from './src/katko/rival35.mjs';
import {coords,startSites} from './src/katko/land.mjs';
import {seats42} from './src/katko/roster42.mjs';
import {leaders} from './src/katko/pirstale.mjs';
const canvas=document.querySelector('canvas'), c=canvas.getContext('2d');
const g=create42(100000,14), sites=startSites(g.seed);
const s={g,mx:-500,my:-500,open(...args){s.menu=args},swap(){s.menu=['town']},select(id){s.target=id},
 send(k,a,b){dispatch42(g,{id:'rail44-'+g.rev,k,a,b,rev:g.rev},g.last);s.seats42=seats42(g)}};
function draw(){c.clearRect(0,0,canvas.width,canvas.height);sidebar(s,ink(canvas,s))}
const pick=(x,y)=>s.areas.findLast(a=>x>=a.x&&x<a.x+a.w&&y>=a.y&&y<a.y+a.h);
canvas.onpointermove=e=>{s.mx=e.clientX;s.my=e.clientY;draw()};
canvas.onclick=e=>{pick(e.clientX,e.clientY)?.fn(e.clientX,e.clientY);draw()};
const load=async()=>{
 await townReady;
 for(const row of leaders)row.art42=row.name.toLowerCase();
 s.seats42=seats42(g);
 Object.assign(window,{s,sites,leaders,draw,change:p=>{transfer(g,p,'player');s.seats42=seats42(g);draw()},
 reset:()=>{Object.assign(g,create43(100000,14));s.seats42=seats42(g);draw()},
 resize:()=>{canvas.width=innerWidth;canvas.height=innerHeight;draw();return sidebarWidth(innerWidth,innerHeight)},
 bench:(walking=false)=>{
  const n=20, groups=30, ms=[];
  if(walking)s.walk=Object.assign(coords(g.at),{sight:g,ap:g.ap,spent:0});
  for(let i=0;i<30;i++)draw();
  for(let j=0;j<groups;j++){
   const start=performance.now();for(let i=0;i<n;i++){if(walking)s.walk.spent=i%g.ap;draw()}ms.push((performance.now()-start)/n);
  }
  s.walk=null;draw();
  ms.sort((a,b)=>a-b);return {mean:ms.reduce((a,b)=>a+b)/groups,p95:ms[Math.floor(groups*.95)]};
 }});
 window.resize();
};
load();
"""
build = r"""
import {build} from 'esbuild';import fs from 'node:fs';
const source=fs.readFileSync(0,'utf8');
const {outputFiles}=await build({stdin:{contents:source,resolveDir:process.cwd()},bundle:true,format:'iife',minify:true,write:false,
 define:{RELIEF34:JSON.stringify(fs.readFileSync('src/katko/sources/relief34.bin','base64'))}});
process.stdout.write(outputFiles[0].text);
"""
bundle = subprocess.check_output(['node','--input-type=module','-e',build],input=entry.encode()).decode()
root = Path('public').resolve()
art = {prefix+p.stem:'/'+p.relative_to(root).as_posix() for folder,prefix in [('katko43/art',''),('katko43/art/depth','d'),('cards/nyx/usvavala',''),('cards/nyx/usvavala/depth','d')] for p in (root/folder).iterdir() if p.suffix in ('.webp','.png')}
for i in range(12,30):art[str(i)]=art[('beast42_' if i<24 else 'soldier42_')+str(i)]
html='<meta charset=utf-8><meta name=katko43 content=1><style>body{margin:0;background:#171820}</style><canvas></canvas><script>const ART='+json.dumps(art)+'</script>'
def local(route):
    p=urlparse(route.request.url)
    if p.hostname!='rail.test':return route.abort()
    if p.path=='/':return route.fulfill(content_type='text/html',body=html)
    file=(root/p.path[1:]).resolve()
    if not file.is_relative_to(root) or not file.is_file():return route.abort()
    route.fulfill(path=file)

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    page=browser.new_page(has_touch=True,viewport={'width':1440,'height':900})
    errors=[]
    page.on('pageerror',lambda exc:(errors.append(str(exc)),print(exc)))
    page.route('**/*',local)
    page.goto('http://rail.test/')
    page.add_script_tag(content=bundle)
    page.wait_for_function('!!window.draw',timeout=20000)
    ev=page.evaluate
    def shot(name,w=1440,h=900):
        page.set_viewport_size({'width':w,'height':h})
        rail=ev('resize()');page.wait_for_timeout(250);ev('draw()')
        if len(sys.argv)>1:page.screenshot(path=str(Path(sys.argv[1])/('rail44-'+name+'.png')),clip={'x':w-rail,'y':0,'width':rail,'height':h})
    def click(title,touch=False):
        xy=ev('t=>{const a=s.areas.find(a=>a.title===t);return a&&[a.x+a.w/2,a.y+a.h/2]}',title)
        assert xy,title
        (page.touchscreen.tap if touch else page.mouse.click)(*xy)
    shot('initial')
    print('Chrome',browser.version,ev('s.areas.map(a=>a.title)'))
    print('1440x900 warm sidebar CPU ms per redraw (batches of 20)',[ev('bench()') for _ in range(3)])
    print('Same chart, LP changing each redraw',[ev('bench(true)') for _ in range(3)])
    assert 'Rautakolo' not in ev('s.areas.map(a=>a.title)')
    assert not {'Sumu','Vaski','Kuunsärmä'} & set(ev('s.areas.map(a=>a.title)'))
    click('Pienoiskartta');assert ev('s.target===s.g.at');ev('s.target=null;draw()')
    assert ev('''()=>{
      const fill=CanvasRenderingContext2D.prototype.fillText,labels=[];
      try {
        CanvasRenderingContext2D.prototype.fillText=function(text,...args){labels.push(text);return fill.call(this,text,...args)};
        s.walk=Object.assign(s.g.at.split(',').map(Number),{sight:s.g,ap:s.g.ap,spent:3});draw();
        return labels.includes('Liike   11 / 14 LP')&&!labels.includes('Puolustaja');
      }finally{CanvasRenderingContext2D.prototype.fillText=fill;s.walk=null;draw()}
    }'''), 'Changing LP must not repaint the city, cards or troops'
    click('Rauta');assert ev('s.menu')==['heroSeat43','guard',ev('s.g.home')]
    assert ev('s.hover37')=={'id':0,'hero':True}
    click('Retki · Kekälesusi');assert ev('s.menu')==['card',0]
    assert ev('s.hover37')=={'id':0,'hero':False}
    click('Tuotantokohteet');assert ev('s.menu')==['production']
    click('Usvalinna');assert ev('s.menu')==['town']
    page.mouse.move(0,0)
    ev("for(const p of sites)if(['ore','shards','cave'].includes(p.kind))change(p)")
    ev("change(sites.find(p=>p.kind==='fort'))")
    click('Seuraava kaupunki')
    selected=ev('s.g.posts42[1]');names=ev('leaders.map(h=>h.name)')
    assert ev('s.railCity44')==selected['id']
    click('Edellinen kaupunki');assert ev('s.railCity44===s.g.home')
    click('Seuraava kaupunki')
    page.mouse.move(0,0)
    shot('border')
    assert [name for name in names if name in ev('s.areas.map(a=>a.title)')]==[names[selected[k]] for k in ('guard','scout')]
    before=ev('s.g.wings[0].ap')
    click(names[selected['scout']]);assert ev('s.g.leader')==selected['scout'] and ev('s.g.ap')==before
    page.mouse.move(0,0)
    ev('''()=>{
      const g=s.g;g.posts42[1].work43={k:'castle',to:4,start:90000,end:110000};
      for(const row of [g.posts42[1],g]){
        row.army=[0,1,2,3,4,5,6];row.troops42=Object.fromEntries(row.army.map(i=>[i,1]));
      }
      g.ready.fill(3);g.bag.fill(4);draw();
    }''')
    def bounded():
        assert ev('s.areas.every(a=>a.w>0 && a.h>0 && a.x>=s.areas[0].x-.01 && a.y>=0 && a.x+a.w<=innerWidth+.01 && a.y+a.h<=innerHeight+.01)'),ev('s.areas')
    for name,w,h in [('wide',2560,1080),('desktop',1280,720),('touch',390,844),('short',844,390),('narrow',320,568)]:
        shot(name,w,h);bounded()
        assert ev('s.areas.some(a=>a.title==="Lopeta vuoro")')
        previous=ev('s.pages44?.[2]||0')
        click('Seuraava reservi',name=='touch');assert ev('s.pages44[2]')!=previous
        if name=='touch':
            click('Seuraava kaupunki',True);assert ev('s.railCity44===s.g.home')
            click('Seuraava kaupunki',True);assert ev('s.railCity44')==selected['id']
        page.mouse.move(0,0)
    ev('reset()');shot('empty');bounded()
    assert not ev("s.areas.some(a=>a.title.startsWith('Retki · '))")
    click('Värvää');assert ev('s.menu')==['train41']
    click('Lopeta vuoro');assert ev('s.g.day')==2
    ev('s.g.posts42[0].scout=null;draw()')
    assert 'Sara' not in ev('s.areas.map(a=>a.title)')
    click('Nimeä retkeläinen');assert ev('s.menu')==['assign42','scout',ev('s.g.home')]
    ev("s.g.pending.push({at:s.g.home,hero:null});draw()")
    click('Usvalinna');assert ev('s.menu')==['defend']
    assert not errors,errors
    print('PASS: selected city, assignments, troops, movement, siege, empty slots, turn, touch and resize')
    browser.close()
