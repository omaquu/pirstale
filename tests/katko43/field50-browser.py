"""Offline Chrome: location, high ground, mouse and touch orders."""
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
import json,sys,subprocess
root=Path('public/katko43').resolve()
out=Path(sys.argv[1]);out.mkdir(exist_ok=True,parents=True)
entry=r"""
import {create46,dispatch42} from './realm42.mjs';
import {beginDefense} from './game.mjs';
import {field50} from './ground50.mjs';
import {biome} from './expedition.mjs';
import {ink} from './ink35.mjs';
import {arena} from './arena35.mjs';
import {arenaLayout} from './arena38.mjs';
import {primeField41} from './arena39.mjs';
import {loadUnits43} from './units43.mjs';
import * as C from './combat.mjs';
const canvas=document.getElementById('hud');
let s;
function site50(g,kind){
 for(let x=-60;x<=60;x++)for(let y=-30;y<=30;y++){
   const site={x,y,id:`${x},${y}`,name:'Vartioreitti',danger:0};
   if(field50(site,g.seed,biome(x,y,g.seed).id).kind===kind)return site;
 }
 throw Error(kind);
}
function draw(){arena(s,ink(canvas,s),1.2)}
window.ready50=async ([kind,unit])=>{
 const g=create46(1800000123456,125),m=site50(g,kind);
 const send=(k,a,b,t=g.last)=>dispatch42(g,{rev:g.rev,k,a,b},t);
 send('build46',0,1);send('hire46',24,6,g.last+20000);send('transfer43',[-1,1,24,0],g.home);
 g.at=m.id;
 beginDefense(g,m,{...g.invaders[0],hero:g.leader});
 const b=g.battle;
 if(b.field50.kind!==kind||!b.rival50)throw Error('wrong location or missing leader');
 if(unit){
   // Set up a specific firing line, keeping the encounter, grid, HUD and orders real.
   b.turn=0;b.command=false;
   const peak=b.field50.heights.findIndex((z,i)=>z===2&&!b.blocks.includes(i));
   const start=b.field50.heights.findIndex((z,i)=>!z&&i%11<3&&C.dist(i,peak)<=5&&C.dist(i,peak)>=2);
   if(start<0)throw Error('no shooting site');
   Object.assign(b.units[0],{type:25,cell:start,hp:36,max:36,deployed:4});
   Object.assign(b.units[1],{cell:peak,hp:100,max:100,shield:9});
 }
 s={g,choice:0,reduce:true,mx:-5,my:-5,focus:-1,send,stack:[]};
 await loadUnits43(b.units.map(u=>u.type));
 canvas.width=innerWidth;canvas.height=innerHeight;
 draw();await new Promise(ok=>setTimeout(ok,450));draw();
 const l=arenaLayout(innerWidth,innerHeight,null,1,b,false);
 if(!l.commanders50?.length)throw Error('Commander anchors missing');
 const {gl}=primeField41().engine;
 return {gl:gl.getError(),field:b.field50.name,order:C.turnOrder38(b,2),choices:unit?C.unitMoves50(b).map(x=>x.name):C.commanderMoves(b.leader).map(x=>x.name),target:b.units[1].cell,hits:s.areas.map(a=>a.title)};
};
window.hit50=prefix=>{const a=s.areas.find(a=>a.title===prefix)||s.areas.find(a=>a.title?.includes(prefix));
 if(!a)throw Error(prefix+' missing: '+s.areas.map(a=>a.title));
 return [a.x+a.w/2,a.y+a.h/2]};
canvas.addEventListener('click',e=>{
 const x=e.clientX,y=e.clientY;
 const a=s.areas.findLast(o=>x>=o.x&&x<=o.x+o.w&&y>=o.y&&y<=o.y+o.h&&(!o.contains||o.contains(x,y)));
 a?.fn?.(x,y);draw();
});
window.result50=()=>[s.choice,s.g.battle.events];
"""
js="""import {build} from 'esbuild';import fs from 'node:fs';
const b=await build({stdin:{contents:"""+json.dumps(entry)+""",resolveDir:process.cwd()+'/src/katko'},bundle:true,format:'iife',write:false,define:{RELIEF34:JSON.stringify(fs.readFileSync('src/katko/sources/relief34.bin','base64'))}});process.stdout.write(b.outputFiles[0].text)"""
bundle=subprocess.check_output(['node','--input-type=module','-e',js]).decode()
art=json.JSONDecoder().raw_decode((root/'boot.js').read_text(encoding='utf8').split('const ART=',1)[1])[0]
print('Hero asset',art.get('sara'))
html='<style>body{margin:0}</style><canvas id="hud"></canvas><script>const ART='+json.dumps(art)+'</script>'
def local(route):
    p=urlparse(route.request.url);f=(root/p.path[1:]).resolve()
    if p.path.startswith('/cards/'):f=(root.parent/p.path[1:]).resolve()
    if p.hostname!='siege.test':return route.abort()
    if p.path=='/':return route.fulfill(content_type='text/html',body=html)
    if not f.is_relative_to(root.parent) or not f.is_file():return route.abort()
    route.fulfill(path=f)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    page=browser.new_page(has_touch=True);issues=[];page.route('**/*',local)
    page.on('pageerror',lambda e:issues.append(str(e)))
    page.goto('http://siege.test/');page.add_script_tag(content=bundle)
    for w,h in [(1440,900),(390,844),(844,390)]:
        page.set_viewport_size(dict(width=w,height=h))
        checks=['grove','snow','dune','pass','shore','crag','meadow'] if w==1440 else ['snow']
        for kind in checks+['shot']:
            unit=kind=='shot'
            state=page.evaluate('ready50',['grove' if unit else kind,unit]);assert not state['gl'],state
            print(w,kind,state['field'],state['order'],flush=True)
            def press(label):
                x,y=page.evaluate('hit50',label)
                if w<1000:page.touchscreen.tap(x,y)
                else:page.mouse.click(x,y)
            press(state['choices'][1]);assert page.evaluate('result50()')[0]==1,state
            page.screenshot(path=str(out/f'{kind}-{w}.jpg'),quality=92)
            press('Hyökkää '+str(state['target']))
            events=page.evaluate('result50()')[1];assert events,issues
            if unit:assert events[0]['op']=='sunder' and events[-1]['uphill']==50,events
    assert not issues,issues
    browser.close()
