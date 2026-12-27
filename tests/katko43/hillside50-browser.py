"""Offline Chrome: isolated staged terrain on the production battle renderer."""
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
import json,sys,subprocess
root=Path('public/katko43').resolve()
out=Path(sys.argv[1]);out.mkdir(exist_ok=True,parents=True)
entry=r"""
import {create46,dispatch42} from './realm42.mjs';
import {arenaLayout} from './arena38.mjs';
import {region39} from './arena39-camera.mjs';
import {poses39} from './arena39-motion.mjs';
import {field50} from './ground50.mjs';
import {startSites,coords} from './land.mjs';
import {station37} from './nav37.mjs';
import {reveal} from './vision.mjs';
import {ink} from './ink35.mjs';
import {arena} from './arena35.mjs';
import {primeField41} from './arena39.mjs';
import {loadUnits43} from './units43.mjs';
const canvas=document.getElementById('hud');
async function field(kind){
 const g=create46(1800000123456,731),fort=startSites(g.seed).find(t=>t.kind==='fort');
 const send=(k,a,b,t=g.last)=>dispatch42(g,{rev:g.rev,k,a,b},t);
 send('build46',0,1);send('hire46',24,5,g.last+20000);send('transfer43',[-1,1,24,0],g.home);

 g.at=station37(g,fort.id);reveal(g,...coords(fort.id));send('fight',fort.id);
 const b=g.battle;
 // Use real stacks and rigs. Relocate a stack to a summit for contact checks.
 b.siege=null;b.siteKind='ore';b.biome={id:'grass'};b.blocks=[12,63];
 b.field50=field50({kind:'ore',x:10,y:15},g.seed,b.biome.id);b.field50.kind=kind;
 b.units[0].cell=b.field50.heights.indexOf(2);
 const s={g,choice:0,reduce:true,mx:-5,my:-5,focus:-1,send,stack:[]};
 await loadUnits43(g.battle.units.map(u=>u.type));
 canvas.width=innerWidth;canvas.height=innerHeight;
 const draw=()=>arena(s,ink(canvas,s),1);
 draw();await new Promise(ok=>setTimeout(ok,700));draw();
 const {gl,shader}=primeField41().engine;
 const root=shader.resolve().fieldRoot,set=gl.uniform4f;
 const roots=[];
 gl.uniform4f=function(loc,x,y,z,w){
   if(loc===root)roots.push([x,y,z]);
   return set.call(this,loc,x,y,z,w);
 };
 // A matched flat frame checks both WebGL camera and shadow submissions.
 const original=b.field50;
 b.field50={...original,seed:original.seed^1,heights:Array(77).fill(0)};
 draw();const flat=roots.splice(0);
 b.field50=original;draw();gl.uniform4f=set;
 const l=arenaLayout(innerWidth,innerHeight,null,1,b),[a]=poses39(l,b.units,null,0,1);
 const areas=b.field50.heights.map((_,i)=>region39(l.hex(i)));
 const seen=areas.filter((area,i)=>{
   const p=l.point(i);
   return area.contains(...p)&&areas.filter(r=>r.contains(...p)).length===1&&p[0]>=l.x&&p[0]<=l.x+l.field&&p[1]>=l.top&&p[1]<=l.bottom;
 }).length;
 const raised=roots.filter(([x,y,z],i)=>Math.hypot(x-a.x,z-a.z)<1e-5&&Math.abs(y-flat[i][1]-.42)<1e-5).length;
 return [gl.getError(),seen,a.lift,s.areas.length,l.tilt,raised];
}
window.hillside50=field;
"""
js="""import {build} from 'esbuild';import fs from 'node:fs';
const b=await build({stdin:{contents:"""+json.dumps(entry)+""",resolveDir:process.cwd()+'/src/katko'},bundle:true,format:'iife',write:false,define:{RELIEF34:JSON.stringify(fs.readFileSync('src/katko/sources/relief34.bin','base64'))}});process.stdout.write(b.outputFiles[0].text)"""
bundle=subprocess.check_output(['node','--input-type=module','-e',js]).decode()
art=json.JSONDecoder().raw_decode((root/'boot.js').read_text(encoding='utf8').split('const ART=',1)[1])[0]

html='<style>body{margin:0}</style><canvas id="hud"></canvas><script>const ART='+json.dumps(art)+'</script>'
def local(route):
    p=urlparse(route.request.url);f=(root/p.path[1:]).resolve()
    if p.path.startswith('/cards/'):f=(root.parent/p.path[1:]).resolve()
    if p.hostname!='hill.test':return route.abort()
    if p.path=='/':return route.fulfill(content_type='text/html',body=html)
    if not f.is_relative_to(root.parent) or not f.is_file():return route.abort()
    route.fulfill(path=f)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    page=browser.new_page(offline=True);issues=[];page.route('**/*',local)
    page.on('pageerror',lambda e:issues.append(str(e)))
    page.goto('http://hill.test/');page.add_script_tag(content=bundle)
    for w,h,kind in [(1440,900,'pass'),(390,844,'grove'),(844,390,'shore')]:
        page.set_viewport_size(dict(width=w,height=h))
        status=page.evaluate('hillside50',kind);print(w,kind,status)
        assert status[:2]==[0,77] and .36<=status[2]<=.54 and status[3]>0 and status[5]==2
        page.screenshot(path=str(out/f'hillside50-{w}.jpg'),quality=92)
    assert not issues,issues
    browser.close()
