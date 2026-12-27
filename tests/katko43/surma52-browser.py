"""Isolated Chrome: current Kätkö arena, replay clock and native WebGL inspection."""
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
import {arena,replay} from './arena35.mjs';
import {arenaLayout} from './arena38.mjs';
import {primeField41} from './arena39.mjs';
import {loadUnits43} from './units43.mjs';
import * as C from './combat.mjs';
const canvas=document.getElementById('hud');
import {draw35} from './idolView.mjs';
let s,clip,original;
const wait=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
function site50(g,kind){
 for(let x=-60;x<=60;x++)for(let y=-30;y<=30;y++){
   const site={x,y,id:`${x},${y}`,name:'Vartioreitti',danger:0};
   if(field50(site,g.seed,biome(x,y,g.seed).id).kind===kind)return site;
 }
 throw Error(kind);
}
window.ready=async()=>{
 const g=create46(1800000123456,125),m=site50(g,"meadow");
 const send=(k,a,b,t=g.last)=>dispatch42(g,{rev:g.rev,k,a,b},t);
 send('build46',0,1);send('hire46',24,6,g.last+20000);send('transfer43',[-1,1,24,0],g.home);
 g.at=m.id;
 beginDefense(g,m,{...g.invaders[0],hero:g.leader});
 const b=g.battle;
 b.command=false;b.turn=0;
 const troop=(side,cell,type)=>({...b.units[side],side,cell,type,hp:C.cards[type].hp*2,max:C.cards[type].hp*2,deployed:2,rune:null,shield:0});
 b.units=[[0,37,4],[1,39,2],[0,13,4],[1,20,0],[0,58,3],[1,63,8]].map(a=>troop(...a));
 if(b.units.some(v=>b.blocks.includes(v.cell)))throw Error('obstacle '+b.blocks);
 original=structuredClone(b);
 send('act',39,0);
 clip=replay(original,b,'act',39,0);clip.start=0;
 s={g,choice:0,reduce:false,mx:-5,my:-5,focus:-1,send,stack:[]};
 canvas.width=innerWidth;canvas.height=innerHeight;
 await loadUnits43(b.units.map(u=>u.type));
 const {gl}=primeField41().engine;
 const counts=[],draw=gl.drawArrays.bind(gl);
 gl.drawArrays=(m,i,n)=>{if(m===gl.POINTS)counts.push(n);draw(m,i,n)};
 window.frame=async p=>{
  g.battle=p<0?original:b;s.anim=p<0?null:clip;
  const paint=()=>arena(s,ink(canvas,s),p<0?.61:p*clip.duration/1000);
  paint();await wait();counts.length=0;paint();
  return {counts,err:gl.getError(),center:arenaLayout(innerWidth,innerHeight,s.anim,p,g.battle).point(37)};
 };
 window.view=(yaw,pitch,clip,time)=>{
  const {pose}=draw35(canvas,4,0,yaw,pitch,0,true,false,{size:1024,scale:.76,clip,time,shadow:false});
  if(gl.getError()||!pose.flat.every(Number.isFinite))throw Error('pose');
  return canvas.toDataURL();
 };
 await frame(-1);await new Promise(r=>setTimeout(r,500));
 return [clip.skill,clip.events,gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)];
};
"""
js="""import {build} from 'esbuild';import fs from 'node:fs';
const b=await build({stdin:{contents:"""+json.dumps(entry)+""",resolveDir:process.cwd()+'/src/katko'},bundle:true,format:'iife',write:false,define:{RELIEF34:JSON.stringify(fs.readFileSync('src/katko/sources/relief34.bin','base64'))}});process.stdout.write(b.outputFiles[0].text)"""
bundle=subprocess.check_output(['node','--input-type=module','-e',js]).decode()
art=json.JSONDecoder().raw_decode((root/'boot.js').read_text(encoding='utf8').split('const ART=',1)[1])[0]
print('Hero asset',art.get('sara'))
html='<style>body{margin:0}</style><canvas id="hud"></canvas><script>const ART='+json.dumps(art)+'</script>'
fetched=set()
def local(route):
    p=urlparse(route.request.url);f=(root/p.path[1:]).resolve()
    if p.path.startswith('/cards/'):f=(root.parent/p.path[1:]).resolve()
    if p.hostname!='surma.test':return route.abort()
    if p.path=='/':return route.fulfill(content_type='text/html',body=html)
    if not f.is_relative_to(root.parent) or not f.is_file():return route.abort()
    if f.suffix in (".low",".high",".bin"): fetched.add(f.name)
    route.fulfill(path=f)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-gpu','--use-angle=d3d11'])
    page=browser.new_page(viewport={"width":1680,"height":1000});issues=[];page.route('**/*',local)
    page.on('console',lambda msg:issues.append(msg.text) if msg.type=='error' else None)
    page.on('pageerror',lambda e:issues.append(str(e)))
    page.goto('http://surma.test/');page.add_script_tag(content=bundle)
    import base64
    print(page.evaluate('ready()'))
    for tag,p in [('arena',-1),('valmistelu',.235),('osuma',.43),('palautus',.91)]:
        info=page.evaluate('frame',p)
        print(tag,info)
        assert info['err']==0 and {32768,65536,8192}.issubset(info['counts'])
        page.screenshot(path=out/(tag+'.png'))
    for tag,yaw,pitch,clip,t in [('idle',.78,.6,'idle',0),('top',0,1.5708,'idle',0),('side',0,0,'idle',0),('opposite',3.14159,0,'idle',0),('front',1.5708,.2,'idle',0),('wind',.78,.6,'attack',.21),('contact',.78,.6,'attack',.38),('walk',.78,.6,'walk',.25),('back',-1.57,.3,'idle',0),('under',0,-1.57,'idle',0)]:
        data=page.evaluate('a=>view(...a)',[yaw,pitch,clip,t]);(out/(tag+'.png')).write_bytes(base64.b64decode(data.split(',')[1]))
    print('models',sorted(fetched));assert not issues,issues
    assert {'surma52-4.low','surma52-4.high','surma52-4.bin'} <= fetched
    assert not {'4.low','4.high','rig42-4.bin'} & fetched
    browser.close()
