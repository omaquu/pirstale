"""Offline Chrome: compare the opening volley with the identical unbroken fort."""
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
import {arena} from './arena35.mjs';
import {primeField41} from './arena39.mjs';
import {loadUnits43} from './units43.mjs';
const canvas=document.getElementById('hud');
async function field(equipped){
 const g=create46(1800000123456,731),fort=startSites(g.seed).find(t=>t.kind==='fort');
 const send=(k,a,b,t=g.last)=>dispatch42(g,{rev:g.rev,k,a,b},t);
 send('build46',0,1);send('hire46',24,5,g.last+20000);send('transfer43',[-1,1,24,0],g.home);
 if(equipped)send('catapult49',commander49(g),g.home);
 g.at=station37(g,fort.id);reveal(g,...coords(fort.id));send('fight',fort.id);
 const s={g,choice:0,reduce:true,mx:-5,my:-5,focus:-1,send,stack:[]};
 await loadUnits43(g.battle.units.map(u=>u.type));
 canvas.width=innerWidth;canvas.height=innerHeight;
 const draw=()=>arena(s,ink(canvas,s),1);
 draw();await new Promise(ok=>setTimeout(ok,700));draw();
 const {gl}=primeField41().engine;
 return [gl.getError(),g.battle.siege.breach??-1,g.battle.siege.cover,s.areas.length];
}
window.field49=field;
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
    page=browser.new_page();issues=[];page.route('**/*',local)
    page.on('pageerror',lambda e:issues.append(str(e)))
    page.goto('http://siege.test/');page.add_script_tag(content=bundle)
    for w,h in [(1440,900),(390,844)]:
        page.set_viewport_size(dict(width=w,height=h))
        for active in (False,True):
            status=page.evaluate('field49',active);print(w,active,status)
            assert status[:2]==[0,18 if active else -1] and status[3]>0
            page.screenshot(path=str(out/f'gate-{w}-{int(active)}.jpg'),quality=92)
    assert not issues,issues
    browser.close()
