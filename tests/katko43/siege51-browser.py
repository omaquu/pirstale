"""Local canvas clicks only. No campaign, shared output directory or HTTP server."""
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
import json, subprocess, sys

entry=r"""
import {create46,dispatch42} from './realm42.mjs';
import {orderEngine51,enginePlan49} from './artillery49.mjs';
import {ink} from './ink35.mjs';
import {menu} from './menus35.mjs';
const cv=document.querySelector('canvas');
cv.width=innerWidth;cv.height=innerHeight;
const g=create46(1800000123456,731);
const s={g,stack:[],m:{tab:'walls',page:0},mx:-1,my:-1,focus:-1,reduce:true,
 open(tab,key,plot){s.stack.push(s.m);s.m={tab,key,plot,page:0}},
 send(k,a,b){if(window.direct)orderEngine51(g,k,a,b);else dispatch42(g,{rev:g.rev,k,a,b},g.last)},
 close(){},back(){s.m=s.stack.pop()}};
const draw=()=>{const u=ink(cv,s);u.rect(0,0,u.W,u.H,'#18292b');menu(s,u)};
function inside(a,x,y){return a.contains?a.contains(x,y):x>=a.x&&x<a.x+a.w&&y>=a.y&&y<a.y+a.h}
cv.onclick=e=>{const a=s.areas.findLast(a=>inside(a,e.clientX,e.clientY));a?.fn();draw()};
window.status51=()=>({plan:enginePlan49(g),areas:s.areas.map(({title,x,y,w,h})=>[title,x+w/2,y+h/2])});
window.buildBarracks=()=>{
 dispatch42(g,{rev:g.rev,k:'build46',a:0,b:1},g.last);
 draw();
};
window.finishBarracks=()=>{
 dispatch42(g,{rev:g.rev,k:'sync'},g.strategy46.wings[0].end);
 draw();
};
window.paint=draw;
draw();
"""
js="""import {build} from 'esbuild';import fs from 'node:fs';
const b=await build({stdin:{contents:"""+json.dumps(entry)+""",resolveDir:process.cwd()+'/src/katko'},bundle:true,format:'iife',write:false,define:{RELIEF34:JSON.stringify(fs.readFileSync('src/katko/sources/relief34.bin','base64'))}});process.stdout.write(b.outputFiles[0].text)"""
bundle=subprocess.check_output(['node','--input-type=module','-e',js]).decode()
root=Path('public/katko43').resolve()
art=json.JSONDecoder().raw_decode((root/'boot.js').read_text(encoding='utf8').split('const ART=',1)[1])[0]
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
    for w,h in [(1440,900),(390,844),(844,390)]:
        page=browser.new_page(viewport=dict(width=w,height=h),has_touch=w<900)
        issues=[]
        page.route('**/*',local)
        page.on('pageerror',lambda e:issues.append(str(e)))
        page.goto('http://siege.test/')
        page.evaluate('direct=>window.direct=direct','--isolated' in sys.argv)
        page.add_script_tag(content=bundle)
        assert not issues,issues
        def click(label,loaded,reserve):
            info=page.evaluate('status51()')
            area=next((a for a in info['areas'] if label in a[0]),None)
            assert area,(label,info)
            _,x,y=area
            assert 0<x<w and 0<y<h
            (page.touchscreen.tap if w<900 else page.mouse.click)(x,y)
            assert not issues,issues
            p=page.evaluate('status51().plan')
            assert (p['loaded'],p['reserve'])==(loaded,reserve),(label,p)
        page.evaluate("""()=>{window.prints=0;const p=CanvasRenderingContext2D.prototype,draw=p.drawImage;
          p.drawImage=function(img,...args){if(img.src?.endsWith('/catapult62.webp'))prints++;return draw.call(this,img,...args)}}""")
        click('Katapultit',0,0)
        page.wait_for_function('()=>{paint();return prints>0}',timeout=2400)
        if len(sys.argv)>1 and not sys.argv[1].startswith('--'):
            page.screenshot(path=str(Path(sys.argv[1])/f'purchase-{w}.png'))
        assert 'Kasarmi' in page.evaluate('status51().plan.buy')
        page.evaluate('buildBarracks()')
        assert 'rakenteilla' in page.evaluate('status51().plan.buy')
        page.evaluate('finishBarracks()')
        assert not page.evaluate('status51().plan.buy')
        click('Osta reserviin',0,1)
        click('1. paikka',1,0)
        click('Osta reserviin',1,1)
        click('2. paikka',2,0)
        click('2. paikka',1,1)
        click('1. paikka',0,2)
        page.close()
        print(w,h,'OK')
    browser.close()
