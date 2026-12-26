"""Root: uv run --no-project --with playwright python tests/katko43/tools45-browser.py [screenshot-dir]
Render the town table in memory. All browser requests are intercepted; no game API or saves.
"""
import json
from pathlib import Path
import subprocess
import sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

entry = r"""
import {create42} from './src/katko/realm42.mjs';
import {leaders} from './src/katko/pirstale.mjs';
import {seats42} from './src/katko/roster42.mjs';
import {formation40} from './src/katko/formation40.mjs';
import {ink,image} from './src/katko/ink35.mjs';
const canvas=document.querySelector('canvas'), c=canvas.getContext('2d');
const g=create42(100000,14);
for (const row of leaders) row.art42=row.name.toLowerCase();
const s={g,seats42:seats42(g),mx:-1,my:-1,focus:-1,open(...args){s.menu=args},build40(){s.menu=['build']}};
function draw(){
  c.clearRect(0,0,canvas.width,canvas.height);
  formation40(s,ink(canvas,s));
}
function resize(){canvas.width=innerWidth;canvas.height=innerHeight;draw()}
canvas.onpointermove=e=>{s.mx=e.clientX;s.my=e.clientY;draw()};
canvas.onclick=e=>{
  const {clientX:x,clientY:y}=e;
  s.menu=null;
  s.areas.findLast(a=>x>=a.x&&x<a.x+a.w&&y>=a.y&&y<a.y+a.h)?.fn(x,y);
  draw();
};
Object.assign(window,{s,draw,resize,ready:()=>['table42','tools45','resources36',0,1,2,3,
  leaders[0].art42,leaders[1].art42].every(key=>image(key))});
resize();
"""
build = r"""
import {build} from 'esbuild';import fs from 'node:fs';
const {outputFiles}=await build({stdin:{contents:fs.readFileSync(0,'utf8'),resolveDir:process.cwd()},
  bundle:true,format:'iife',write:false,
  define:{RELIEF34:JSON.stringify(fs.readFileSync('src/katko/sources/relief34.bin','base64'))}});
process.stdout.write(outputFiles[0].text);
"""
bundle = subprocess.check_output(['node','--input-type=module','-e',build],input=entry.encode()).decode()
root = Path('public').resolve()
art = {p.stem:'/'+p.relative_to(root).as_posix() for folder in ('katko43/art','cards/nyx/usvavala')
       for p in (root/folder).glob('*.webp')}
html = ('<meta charset=utf-8><meta name=katko43 content=1><style>body{margin:0;background:#171820}</style>'
        '<canvas></canvas><script>const ART='+json.dumps(art)+'</script>')
errors = []

def local(route):
    p = urlparse(route.request.url)
    if p.hostname == 'tools.test':
        if p.path == '/':
            return route.fulfill(content_type='text/html',body=html)
        file = (root/p.path[1:]).resolve()
        if file.is_relative_to(root) and file.is_file():
            return route.fulfill(path=file)
    errors.append(route.request.url)
    route.abort()

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome',headless=True)
    page = browser.new_page(has_touch=True,viewport={'width':1440,'height':900})
    page.on('pageerror',lambda exc:errors.append(str(exc)))
    page.route('**/*',local)
    page.goto('http://tools.test/')
    page.add_script_tag(content=bundle)
    page.wait_for_function('ready()',timeout=15000)
    ev = page.evaluate
    expected = {'Rakenna':['build'],'Muurit':['walls'],'Kidepaja':['craft'],'Tuotanto':['production'],
                'Värvää':['train41'],'Kasarmi':['cards'],'Puolustus':['defense']}
    for w,h in [(1920,1080),(1280,720),(2560,1080),(390,844),(320,568),(844,390),(540,360),(740,182),(540,180),(960,180)]:
        page.set_viewport_size({'width':w,'height':h})
        page.mouse.move(0,0)
        ev('s.g.level.castle=1;resize()')
        def shot(name):
            if len(sys.argv)>1:
                y=ev('Math.max(0,Math.floor(s.deck43.y-s.deck43.rows[0].bleed-6))')
                page.screenshot(path=str(Path(sys.argv[1])/f'tools45-{w}-{name}.png'),
                                clip={'x':0,'y':y,'width':w,'height':h-y})
        shot('T1')
        # The real table must paint all eight atlas crops, not just load the file.
        def cells():
            return ev("""()=>{
                const ctx=CanvasRenderingContext2D.prototype, drawImage=ctx.drawImage, seen=[];
                try {
                    ctx.drawImage=function(src,x,y,w,h,...rest){
                        if(src.src?.endsWith('/tools45.webp')) seen.push(y/h*3+x/w);
                        return drawImage.call(this,src,x,y,w,h,...rest);
                    };
                    draw();return seen;
                } finally {ctx.drawImage=drawImage}
            }""")
        assert cells()==list(range(8)),cells()
        def target(name):
            positions=ev('t=>s.areas.filter(a=>a.title===t).map(a=>[a.x+a.w/2,a.y+a.h/2])',name)
            assert len(positions)==1,(name,positions)
            return positions[0]
        keep=['house','castle',ev('s.g.plots.castle')]
        for name,cmd in {**expected,'Kylä':keep}.items():
            x,y=target(name)
            if w==540:
                page.mouse.move(x,y)
                assert ev('s.tip')==name
            if name=='Kidepaja' and w==1920:
                page.mouse.move(x,y)
                shot('hover')
            (page.touchscreen.tap if w<900 else page.mouse.click)(x,y)
            assert ev('s.menu')==cmd,(w,name,ev('s.menu'))
        ev('s.g.level.castle=2;draw()')
        assert not ev('s.areas.some(a=>a.title==="Kylä")')
        assert cells()==[*range(7),8],cells()
        page.mouse.click(*target('Päälinna'))
        assert ev('s.menu')==keep
        page.mouse.move(0,0)
        shot('T2')
        print(w,h,'PASS: 8 actions + T2')
    assert not errors,errors
    browser.close()
