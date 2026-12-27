"""Local canvas clicks only. No campaign, shared output directory or HTTP server."""
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
import json, subprocess, sys

entry=r"""
import {create46,dispatch42} from './realm42.mjs';
import {ink} from './ink35.mjs';
import {menu} from './menus35.mjs';
import {routeRail52} from './routeRail52.mjs';
import {sky41} from './cycle41.mjs';
const cv=document.querySelector('canvas'),g=create46(1800000123456,731);
cv.width=innerWidth;cv.height=innerHeight;
const s={g,stack:[],m:null,mx:-1,my:-1,focus:-1,reduce:true,sun41:sky41(18.5),city40:{h:innerHeight*.72},
 open(tab,key,plot){if(s.m)s.stack.push(s.m);s.m={tab,key,plot,page:0}},
 send(k,a,b){dispatch42(g,{rev:g.rev,k,a,b},g.last)},
 close(){s.m=null;s.stack=[]},back(){s.m=s.stack.pop()}};
const draw=()=>{const u=ink(cv,s);u.rect(0,0,u.W,u.H,'#18292b');if(s.m)menu(s,u);else routeRail52(s,u,u.W,8)};
function inside(a,x,y){return a.contains?a.contains(x,y):x>=a.x&&x<a.x+a.w&&y>=a.y&&y<a.y+a.h}
cv.onclick=e=>{const a=s.areas.findLast(a=>inside(a,e.clientX,e.clientY));a?.fn();draw()};
window.view52=()=>({tab:s.m?.tab,areas:s.areas.map(({title,x,y,w,h})=>[title,x+w/2,y+h/2])});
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
    if p.hostname!='sigil.test':return route.abort()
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
        page.goto('http://sigil.test/')
        page.add_script_tag(content=bundle)
        assert not issues,issues
        def click(label,tab):
            info=page.evaluate('view52()');area=next((a for a in info['areas'] if a[0].startswith(label)),None)
            if not area and label=='Vahvistukset':
                click('Kätkön toiminnot','routes52');return click(label,tab)
            assert area,(label,info)
            _,x,y=area
            assert 0<x<w and 0<y<h
            (page.touchscreen.tap if w<900 else page.mouse.click)(x,y)
            assert not issues,issues
            assert page.evaluate('view52().tab')==tab,(label,tab,page.evaluate('view52()'))
        def shot(name):
            page.wait_for_timeout(160);page.screenshot(path=str(Path(sys.argv[1])/f'{name}-{w}.png'))
        click('Vuorokaudenaika','cycle41');shot('aika');click('×',None)
        click('Vahvistukset','craft');shot('vahvistukset');click('Tuuli','rune52');shot('tuuli');click('‹','craft')
        click('Kallio','rune52');click('‹','craft')
        if 'Linnan suoja' not in str(page.evaluate('view52()')):click('Lisää','craft')
        click('Linnan suoja','ward52');shot('suoja');click('×',None)
        print(w,h,'OK'); page.close()
    browser.close()
