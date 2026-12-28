"""Offline Chrome: real local campaign, field renderer, HUD and pointer picking."""
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
import json,sys,subprocess
root=Path('public/katko43').resolve()
out=Path(sys.argv[1]);out.mkdir(exist_ok=True,parents=True)
entry=r"""
import {create46,dispatch42} from './realm42.mjs';
import {commander49} from './artillery49.mjs';
import {startSites,coords} from './land.mjs';
import {station37} from './nav37.mjs';
import {reveal} from './vision.mjs';
import {ink} from './ink35.mjs';
import {begin53} from './layout53.mjs';
import {arena} from './arena35.mjs';
import {primeField41} from './arena39.mjs';
import {loadUnits43} from './units43.mjs';
const canvas=document.getElementById('hud');
import * as C from './combat.mjs';
async function field(){
 const g=create46(1800000123456,731),fort=startSites(g.seed).find(t=>t.kind==='fort');
 const send=(k,a,b,t=g.last)=>dispatch42(g,{rev:g.rev,k,a,b},t);
 send('build46',0,1);send('hire46',24,5,g.last+20000);send('transfer43',[-1,1,24,0],g.home);
 send('catapult49',commander49(g),g.home);
 g.at=station37(g,fort.id);reveal(g,...coords(fort.id));send('fight',fort.id);
 const s={g,choice:0,reduce:true,mx:-5,my:-5,focus:-1,send,stack:[]};
 await loadUnits43(g.battle.units.map(u=>u.type));
 canvas.width=innerWidth;canvas.height=innerHeight;
 const b=g.battle;
 if(!b.field50)throw Error('Missing strategy field');
 s.layout53={saved:{}};
 let labels,faces;
 const draw=()=>{
   const u=ink(canvas,s),{txt,face,c}=u;labels=[];faces=[];
   u.txt=(text,x,y,...args)=>{
     if(['NYT','SEURAAVANA'].includes(text))labels.push([text,x+c.getTransform().e,y+c.getTransform().f]);
     txt(text,x,y,...args);
   };
   u.face=(id,hero,x,y,w,...args)=>{
     faces.push([hero?C.leaders[id].name:C.cards[id].name,x+c.getTransform().e,y+c.getTransform().f,w]);
     face(id,hero,x,y,w,...args);
   };
   begin53(s,u);arena(s,u,1);
 };
 window.shift53=(key='skills',distance=130)=>{
   const panel=()=>s.layout53.panels.find(a=>a.key===key);
   const capture=()=>{
     const {x,y,w,h}=panel();
     return canvas.getContext('2d').getImageData(x+12,y+6,w-24,h-12).data;
   };
   const before=capture(),p=panel();
   s.layout53.saved[key]=[p.x/(canvas.width-p.w),(p.y+distance)/(canvas.height-p.h)];draw();
   const after=capture();
   return [panel().dy,before.reduce((n,x,i)=>n+(Math.abs(x-after[i])>5),0)/after.length];
 };
 canvas.onpointerdown=e=>{
   const x=e.clientX,y=e.clientY;
   s.areas.findLast(a=>a.contains?a.contains(x,y):x>=a.x&&x<a.x+a.w&&y>=a.y&&y<a.y+a.h)?.fn();draw();
 };
 window.state50=mode=>{
   if(mode){
     s.choice=0;s.auto=mode==='auto';b.command=['hero','auto'].includes(mode);
     const order=C.turnOrder38({...b,command:true},b.units.length+1);
     b.turn=mode==='last'?order.at(-1):mode==='beforeOwn'?order[order.indexOf(b.units.findIndex(v=>!v.side))-1]:b.units.findIndex(v=>v.side===+(mode==='enemy'));
     if(mode==='beforeOwn'&&b.turn===-1)b.command=true;
     draw();
   }
   const idx=C.turnOrder38(b,2)[1],v=b.units[idx];
   const moves=b.command?C.commanderMoves(b.leader):C.unitMoves50(b);
   return {command:b.command,next:idx===-1?C.leaders[b.leader].name:C.cards[v.type].name,side:v?.side??0,n:v?C.count(v):1,
     now:b.command?C.leaders[b.leader].name:C.cards[C.active(b).type].name,labels,faces,
     panels:s.layout53.panels,choice:s.choice,areas:s.areas.map(({title,x,y,w,h})=>[title,x+w/2,y+h/2]),
     buttons:moves.map(m=>m.name),gl:primeField41().engine.gl.getError()};
 };
 draw();await new Promise(ok=>setTimeout(ok,650));draw();
}
window.field50=field;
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
    if p.hostname!='hud.test':return route.abort()
    if p.path=='/':return route.fulfill(content_type='text/html',body=html)
    if not f.is_relative_to(root.parent) or not f.is_file():return route.abort()
    route.fulfill(path=f)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    page=browser.new_page(has_touch=True);issues=[];page.route('**/*',local)
    page.on('pageerror',lambda e:issues.append(str(e)))
    page.goto('http://hud.test/');page.add_script_tag(content=bundle)
    for w,h in [(1440,900),(390,844),(844,390),(320,568),(568,320),(667,375),(320,480)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.evaluate('field50()')
        def state(mode=None):
            v=page.evaluate('state50',mode)
            assert v['gl']==0 and not issues,(v,issues)
            return v
        def click(box):
            (page.touchscreen.tap if w<955 else page.mouse.click)(*box[1:])
        def check_queue(v):
            q=next(p for p in v['panels'] if p['key']=='turns')
            assert not any(p['key']=='next' for p in v['panels'])
            assert [a[0] for a in v['labels']]==['NYT','SEURAAVANA'],v['labels']
            assert [a[0] for a in v['faces'][:2]]==[v['now'],v['next']],v['faces']
            left,right=v['faces'][:2]
            assert left[1]<=q['x']+12 and left[1]+left[3]<right[1]<=left[1]+q['w']/2
            assert v['labels'][0][1]<right[1]<v['labels'][1][1]
            assert abs(left[2]-right[2])<2
            for _,x,y,width in [*v['faces'][:2],*[a+[0] for a in v['labels']]]:
                assert q['x']<=x and x+width<=q['x']+q['w'] and q['y']<=y and y+width*720/512<=q['y']+q['h']
                assert width==0 or width>=36
            assert not any(a[0].startswith(('Vuoro 1 ·','Vuoro 2 ·')) for a in v['areas'])
        for mode in ('hero','unit','last','beforeOwn','enemy','auto'):
            v=state(mode);areas=v['areas']
            check_queue(v)
            if mode in ('hero','unit','last','enemy'):
                page.screenshot(path=str(out/f'{mode}-{w}x{h}.jpg'),quality=94)
            skills=[a for a in areas if a[0] in v['buttons']]
            print(w,mode,v['next'],v['side'],v['n'],skills)
            if mode=='beforeOwn' and v['command']:
                assert not v['side'] and skills and v['buttons'][0] in [a[0] for a in skills]
            elif mode in ('enemy','auto','last','beforeOwn'):
                assert not skills
                if mode=='auto':continue
                if mode!='enemy':assert not v['side']
            else:
                assert skills and all(a[2]<h*.33 for a in skills),areas
                if mode=='unit':assert len(skills)==len(v['buttons']) and len(skills)>1
                click(skills[-1]);assert state()['choice']==v['buttons'].index(skills[-1][0])
            nxt=next((a for a in areas if a[0].startswith('Seuraavana')),None)
            now=next((a for a in areas if a[0].startswith('Nyt ·')),None)
            assert now and nxt and v['now'] in now[0] and v['next'] in nxt[0],areas
            assert now[1]<nxt[1] and now[2]==nxt[2] and now[2]>h*.7,areas
            assert ('Vihollinen' if v['side'] else 'Oma') in nxt[0] and '×'+str(v['n']) in nxt[0]
            for target in [now,nxt]:
                click(target);opened=state();close=opened['areas'];assert len(close)==1 and close[0][0]=='Sulje',close
                assert opened['faces'][-1][0] in target[0]
                click(close[0]);check_queue(state())
        if w==1440:
            v=state('unit');dy,error=page.evaluate('shift53()');print('moved skill pixels:',dy,error)
            assert dy==130 and error<.12,(dy,error)
            v=state();click(next(a for a in v['areas'] if a[0]==v['buttons'][-1]));assert state()['choice']==len(v['buttons'])-1
            dy,error=page.evaluate("shift53('turns',-150)");assert dy==-150 and error<.12,(dy,error)
            moved=state();check_queue(moved);click(next(a for a in moved['areas'] if a[0].startswith('Seuraavana')))
            assert state()['areas'][0][0]=='Sulje'
            page.evaluate('field50()')
        v=state('hero');click(next(a for a in v['areas'] if a[0]==v['buttons'][0]))
        click(next(a for a in state()['areas'] if a[0].startswith('Hyökkää ')))
        assert state()['buttons']!=v['buttons']
    assert not issues,issues
    browser.close()