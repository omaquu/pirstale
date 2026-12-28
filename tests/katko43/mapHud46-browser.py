"""Offline Chrome probe: uv run --offline --no-project --with playwright python tests/katko43/mapHud46-browser.py [existing screenshot dir]"""
import json, subprocess, sys
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

entry = r"""
import {begin53} from './src/katko/layout53.mjs';
import {sky41} from './src/katko/cycle41.mjs';
import {sidebarWidth} from './src/katko/sidebar36.mjs';
import {ink} from './src/katko/ink35.mjs';
import {hud} from './src/katko/hud35.mjs';
import {menu} from './src/katko/menus35.mjs';
import {townReady} from './src/katko/town35.mjs';
import {create42,create46,enable46,dispatch42} from './src/katko/realm42.mjs';
import {transfer} from './src/katko/rival35.mjs';
import {coords,startSites} from './src/katko/land.mjs';
import {leaders} from './src/katko/pirstale.mjs';
import {heroTag47} from './src/katko/city47.mjs';
import {commander49} from './src/katko/artillery49.mjs';
import {bindRealm} from './src/katko/realm.mjs';
const canvas=document.querySelector('canvas'), c=canvas.getContext('2d');
const cv=document.createElement('canvas'), g=create42(100000,14), [x,y]=coords(g.at), camera={x,y,z:1.03};
cv.gameHUD=true;document.body.prepend(cv);canvas.style.pointerEvents='none';
const s={g,cv,map:true,layout53:{saved:{},panels:[]},sun41:sky41(9),log:[],mx:-500,my:-500,stack:[],
 open(...args){s.menu=args;s.m=args[0]==='routes52'?{tab:'routes52',page:0}:null},
 close(){s.m=null},swap(){s.close();s.menu=['town']},
 center(){s.target=null;Object.assign(camera,{x,y})},select(id){s.target=id;draw()},ride(id){s.rideTo=id},
 send(k,a,b){dispatch42(g,{id:'hud-'+g.rev,k,a,b,rev:g.rev},g.last)}};
function draw(){
 c.clearRect(0,0,canvas.width,canvas.height);
 const u=ink(canvas,s);begin53(s,u);hud(s,u);
 if(s.m){s.areas.length=0;menu(s,{...u,W:u.W<740?u.W:u.W-sidebarWidth(u.W,u.H,g.strategy46)})}
}
const pick=(x,y)=>s.areas.findLast(a=>x>=a.x&&x<a.x+a.w&&y>=a.y&&y<a.y+a.h);
window.onpointermove=e=>{s.mx=e.clientX;s.my=e.clientY;draw()};
window.onclick=e=>{pick(e.clientX,e.clientY)?.fn(e.clientX,e.clientY);draw()};
const resize=()=>{
 canvas.width=canvas.logicalWidth=innerWidth;canvas.height=canvas.logicalHeight=innerHeight;
 cv.style.width=(g.strategy46?innerWidth:innerWidth-sidebarWidth(innerWidth,innerHeight))+'px';draw();
};
townReady.then(()=>{
 for(const row of leaders)row.art42=row.name.toLowerCase();
 Object.assign(window,{s,g,leaders,draw,resize,camera,heroTag47,commander49,sidebarWidth,sky41,
  activate(){enable46(g,g.last);draw()},
  capture(){transfer(g,startSites(g.seed).find(p=>p.kind==='fort'),'player');draw()},
  reset(){Object.assign(g,create46(100000,14));s.center();draw()}});
 resize();window.stopWorld=bindRealm(cv,()=>g,camera,()=>s.target,()=>null,s.select,s.ride,pick);
});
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
html='<meta charset=utf-8><meta name=katko43 content=1><style>body{margin:0;background:#171820}canvas{position:absolute;height:100%}</style><canvas></canvas><script>const ART='+json.dumps(art)+'</script>'
def local(route):
    p=urlparse(route.request.url)
    if p.hostname!='hud.test':return route.abort()
    if p.path=='/':return route.fulfill(content_type='text/html',body=html)
    file=(root/p.path[1:]).resolve()
    if not file.is_relative_to(root) or not file.is_file():return route.abort()
    route.fulfill(path=file)

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    page=browser.new_page(has_touch=True,offline=True,viewport={'width':1440,'height':900})
    errors=[]
    page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
    page.on('pageerror',lambda exc:(errors.append(str(exc)),print(exc)))
    page.route('**/*',local)
    page.goto('http://hud.test/#qa')
    page.add_script_tag(content=bundle)
    page.wait_for_function('!!window.draw',timeout=20000)
    ev=page.evaluate
    def shot(name,w=1440,h=900):
        page.set_viewport_size({'width':w,'height':h})
        ev('s.mx=s.my=-500;resize()');page.wait_for_timeout(300);ev('draw()')
        if len(sys.argv)>1:page.screenshot(path=str(Path(sys.argv[1])/('map46-'+name+'.png')))
    def click(title,touch=False):
        xy=ev('t=>{const a=s.areas.find(a=>a.title===t);return a&&[a.x+a.w/2,a.y+a.h/2]}',title)
        assert xy,title
        (page.touchscreen.tap if touch else page.mouse.click)(*xy)
    def titles():return ev('s.areas.map(a=>a.title)')
    page.wait_for_function('!!s.cv.stats',timeout=20000)
    shot('legacy');assert 'Rauta' in titles() and 'Varasto' in titles()
    ev('activate()');shot('initial')
    def rail(limit):
        box=ev("s.areas.find(a=>!a.title && a.x+a.w===innerWidth && a.y===0)")
        assert box and box['w']==ev('sidebarWidth(innerWidth,innerHeight,g.strategy46)')<=limit,box
        assert ev("s.layout53.panels.filter(a=>['sidebar','mapNav'].includes(a.key)).map(a=>a.key)")==['sidebar']
        for name in ('Kaupunki','Retkikartta','Pienoiskartta','Vuorokaudenaika','Päiväkirja'):
            assert ev('([title,left])=>s.areas.filter(a=>a.title===title).length===1 && s.areas.some(a=>a.title===title && a.x>=left)',[name,box['x']]),name
        return box
    rail(235)
    for name,tab in [('Päivän matkat','day47'),('Sankarit','heroes'),('Joukot','cards'),('Vahvistukset','craft'),('Valtakunta','realm'),('Asetukset','settings'),('Vuorokaudenaika','cycle41'),('Kaupunki','town')]:
        click(name);assert ev('s.menu')==[tab],name
    click('Piilota työkalut');shot('folded');rail(235)
    assert 'Vahvistukset' not in titles()
    click('Näytä työkalut');assert 'Vahvistukset' in titles()
    shot('monitor',3500,2000);box=rail(265)
    assert box['h']<=1300 and ev('s.cv.clientWidth===innerWidth')
    # The nav, chart and roster are a single draggable panel. Old separate
    # mapNav placement must neither detach the links nor intercept travel.
    ev('s.layout53.saved={sidebar:[0.18,.78],mapNav:[.85,.3]};draw()')
    assert ev('''()=>{
      const p=s.layout53.panels.find(a=>a.key==='sidebar');
      return p.x<innerWidth/2 && p.y>0 && ['Kaupunki','Retkikartta','Pienoiskartta','Sara','Asetukset'].every(t=>{
        const a=s.areas.find(a=>a.title===t);return a && a.x>=p.x && a.y>=p.y && a.x+a.w<=p.x+p.w && a.y+a.h<=p.y+p.h});
    }''')
    click('Pienoiskartta');assert ev('s.target===g.at')
    click('Retkikartta');assert ev('s.target===null')
    click('Asetukset');assert ev('s.menu')==['settings']
    ev('s.layout53.saved={};draw()')
    shot('expanded')
    assert [a for a in titles() if a.startswith('Tietoa · ')]==['Tietoa · '+key for key in ('Kupari','Malmi','Voimakide','Eväs')], titles()
    for key,name in zip(('gold','ore','crystal','food'),('Kupari','Malmi','Voimakide','Eväs')):
        click('Tietoa · '+name);assert ev('s.menu')==['resources42',key]
    assert 'Sara' in titles() and 'Rauta' not in titles()
    assert not any(t.startswith(('Linna · ','Reservi · ')) for t in titles())
    # Keep the physical ID legible separately from the active name on desktop.
    assert ev("""()=>{
      const p=CanvasRenderingContext2D.prototype,fill=p.fillText,labels=[];
      const old=g.strategy46.catapults;
      try {
        p.fillText=function(text,...args){labels.push(text);return fill.call(this,text,...args)};
        g.strategy46.catapults=[commander49(g)];draw();
        return labels.includes('Sara') && labels.includes(heroTag47(g,g.leader)) && labels.includes('Katapultit 1/2');
      }finally{p.fillText=fill;g.strategy46.catapults=old;draw()}
    }"""), 'Active commander: name, physical tag and equipment'
    # Map inputs use the real bindRealm event handlers and projection.
    old_camera=ev('camera')
    page.mouse.move(510,410);page.mouse.down();page.mouse.move(634,430,steps=4);page.mouse.up()
    assert ev('camera.x')!=old_camera['x']
    page.mouse.wheel(0,-120);page.wait_for_function('camera.z>1.03')
    before=ev('g.ap')
    click('Retkikartta');assert ev('camera.x')==old_camera['x'] and ev('g.ap')==before
    page.mouse.dblclick(496,412);assert ev('s.rideTo && s.rideTo===s.target')
    click('Retkikartta')
    # The compass and pointer must agree even away from the centre.
    xy=ev("""()=>{const {x,y,w}=s.areas.find(a=>a.title==='Pienoiskartta');
       return [x+w/2+w*125/122/13,y+w/2]}""")
    page.mouse.click(*xy);assert ev("s.target===(Number(g.at.split(',')[0])+1)+','+g.at.split(',')[1]")
    click('Retkikartta')
    assert ev("""()=>{
      const p=CanvasRenderingContext2D.prototype,fill=p.fillText,labels=[];
      try {
        p.fillText=function(text,...args){labels.push(text);return fill.call(this,text,...args)};
        s.walk=Object.assign(g.at.split(',').map(Number),{sight:g,ap:g.ap,spent:3});draw();
        if(!labels.includes(`${g.ap-3} / 14 LP`) || labels.includes('Retkijoukko · 15'))return false;
        labels.length=0;s.walk.spent=g.ap-.5;draw();
        return labels.includes('0,5 / 14 LP') && labels.includes('Keskitä');
      }finally{p.fillText=fill;s.walk=null;draw()}
    }"""), 'Live meter must retain the last half point and identify the centre action'
    click('Sara');assert ev('s.menu')==['heroSeat43','scout',ev('g.home')]
    assert ev('s.hover37')=={'hero':True,'id':1}
    click('Retki · Kekälesusi');assert ev('s.menu')==['card',0]
    assert ev('s.hover37')=={'hero':False,'id':0}
    assert len([t for t in titles() if t.startswith('Vapaa paikka ')])==3
    ev('g.posts42[0].scoutSlots45=[null,null,null,null,null,null,0];draw()')
    assert ev("s.areas.find(a=>a.title==='Retki · Kekälesusi').y > s.areas.find(a=>a.title==='Retki · Paasikarju').y")
    click('Vapaa paikka 5');assert ev('s.menu')==['cards']
    click('Sotajoukko');assert ev('s.menu')==['cards']
    click('Komentaja');assert ev('s.menu')==['hero',ev('g.leader')]
    click('Värvää');assert ev('s.menu')==['train41']
    click('Tuotantokohteet');assert ev('s.menu')==['production']
    click('Usvalinna');assert ev('s.menu')==['town']
    assert 'Päivänvaihto' in titles() and not {'Lopeta vuoro','Aloita päivä','Päivä päätetty'} & set(titles()),titles()
    click('Päivänvaihto');assert ev('s.menu')==['day47'] and ev('g.day')==1
    # The static print may be cached; only the live overlay should tick.
    assert ev("""()=>{
      const p=CanvasRenderingContext2D.prototype,fill=p.fillText,labels=[];
      const daily=g.strategy46.daily47, next=daily.next;
      try {
        p.fillText=function(text,...args){labels.push(text);return fill.call(this,text,...args)};
        daily.next=g.last+86400000;draw();
        if(!labels.includes('24:00:00'))return false;
        labels.length=0;s.synced38=performance.now()-3723100;draw();
        if(!labels.includes('22:57:57')||labels.includes('24:00:00'))return false;
        labels.length=0;s.synced38=performance.now()-86401000;draw();
        return labels.includes('00:00:00') && !labels.includes('Aloita päivä') && g.day===1;
      }finally{p.fillText=fill;daily.next=next;delete s.synced38;draw()}
    }"""), 'Live countdown must track server epoch and clamp at zero'

    click('Päiväkirja');assert ev('s.menu')==['report']
    ev('capture()');click('Seuraava kaupunki')
    assert ev('s.railCity44===g.posts42[1].id')
    assert 'Sara' in titles() and 'Rauta' not in titles(), titles()
    before=ev('g.wings[0].ap')
    click('Valitse retkeläinen')
    assert ev('g.leader===g.posts42[1].scout') and ev('g.ap')==before
    assert 'Sara' not in titles() and ev('leaders[g.leader].name') in titles()
    ev("g.army=[0,1,2,3,4,5,24];g.troops42=Object.fromEntries(g.army.map(i=>[i,3]));g.ready.fill(10);g.bag.fill(11);g.posts42[1].scoutRanks46={0:2,24:3};draw()")
    for name,w,h in [('wide',2560,1080),('desktop',1280,720),('touch',390,844),('short',844,390),('low',568,320),('narrow',320,568)]:
        shot(name,w,h);rail(265)
        if w<900:
            click('Kätkön toiminnot',True);assert ev('s.menu')==['routes52']
            for _ in range(ev('s.pages')):
                if 'Asetukset' in titles():break
                click('Lisää ›',True)
            click('Asetukset',True);assert ev('s.menu')==['settings']
            click('Kaupunki',True);assert ev('s.menu')==['town']
        assert len([t for t in titles() if t.startswith('Retki · ')])==7,titles()
        assert ev("""s.areas.filter(a=>a.title).every(a=>a.w>0 && a.h>0 && a.x>=0 && a.y>=0 &&
          a.x+a.w<=innerWidth+.01 && a.y+a.h<=innerHeight+.01 &&
          (a.x>=innerWidth-sidebarWidth(innerWidth,innerHeight,g.strategy46)-.01 || a.x+a.w<=innerWidth-sidebarWidth(innerWidth,innerHeight,g.strategy46)+.01))"""),name
        assert ev("""s.areas.filter(a=>a.title).every(a=>!s.areas.some(b=>a!==b && b.title && !['Retkiloki','Varasto'].includes(b.title) &&
          a.x+a.w/2>b.x && a.x+a.w/2<b.x+b.w && a.y+a.h/2>b.y && a.y+a.h/2<b.y+b.h))"""),name
        click('Pienoiskartta',True);assert ev('s.target===g.at')
        assert not {'Kohteet','Valikko'} & set(titles())
        click('Retkikartta',True);assert ev('s.target===null')
        click('Retki · Kekälesusi',True);assert ev('s.menu')==['card',0]
        click('Värvää',True);assert ev('s.menu')==['train41']
        click('Päivänvaihto',True);assert ev('s.menu')==['day47']
        ev('s.target="1,2"');click('Keskitä retkeläiseen',True);assert ev('s.target===null')
    ev('g.pending.push({at:g.home,hero:null});g.ap=3.5;draw()')
    for name,w,h in [('alert',1280,720),('alert-touch',320,568),('alert-low',568,320)]:
        shot(name,w,h)
        assert ev("s.areas.filter(a=>a.title.startsWith('Retki · ')).every(a=>a.h>=24 && a.w>=24)"),name
        click('Puolusta',True);assert ev('s.menu')==['defend']
        click('Päivänvaihto',True);assert ev('s.menu')==['day47']
    ev('reset()');shot('empty')
    assert ev('[g.stock.gold,g.stock.ore,g.stock.crystal,g.stock.food]')==[300,60,8,120]
    assert ev("""()=>{
      const p=CanvasRenderingContext2D.prototype,paint=p.drawImage,keys=[];
      try {
        p.drawImage=function(img,...args){if(img.key)keys.push(img.key);return paint.call(this,img,...args)};
        g.level.castle=2;draw();g.level.castle=1;draw();
        return keys.includes(g.people+':2') && keys.includes(g.people+':1');
      }finally{p.drawImage=paint;g.level.castle=1;draw()}
    }"""), 'Compass should distinguish a village from its timber fort'
    assert not any(t.startswith('Retki · ') for t in titles())
    assert len([t for t in titles() if t.startswith('Vapaa paikka ')])==7
    click('Värvää');assert ev('s.menu')==['train41']
    ev('g.posts42[0].scout=null;draw()');assert 'Sara' not in titles()
    click('Nimeä retkeläinen');assert ev('s.menu')==['assign42','scout',ev('g.home')]
    ev("g.pending.push({at:g.home,hero:null});draw()")
    click('Usvalinna');assert ev('s.menu')==['defend']
    click('Päivänvaihto');assert ev('s.menu')==['day47']
    click('Puolusta');assert ev('s.menu')==['defend']
    assert not errors,errors
    print('PASS:', browser.version, 'offline: single rail, drawer, fold, move, map drag/zoom/double-click, minimap, stocks, 7 slots, half LP, cities, clocks, siege, touch and resize')
    browser.close()