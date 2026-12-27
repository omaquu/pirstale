"""Root: uv run --offline --no-project --with playwright python tests/katko43/champions50-browser.py [screenshot-dir]"""
import json
from pathlib import Path
import subprocess
import sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

entry = r"""
import {champions50} from './src/katko/champions50.mjs';
import {layout50} from './src/katko/battleHud50.mjs';
import {leaders} from './src/katko/combat.mjs';
import {image} from './src/katko/ink35.mjs';
const heroes='Halla Kaiku Kajo Luoto Naava Otava Pihka Rauta Sara Sointu Sumu Vaski'.split(' ');
const names='Hallavartio Sysivartio Usvavaeltajat Routavartio Korpivaeltajat Savuvartio'.split(' ');
const c=document.querySelector('canvas').getContext('2d',{willReadFrequently:true});
const s={g:{people:'elf'},reduce:false}, u={c};
const b={field50:{},command:true,leader:0,rival50:{name:names[0],profile:0}};
const l={commanders50:[{x:85,y:85,d:150},{x:255,y:85,d:150}]};
function draw(battle=b,t=0){champions50(s,u,l,battle,t)}
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
function frame(battle,t){
  c.clearRect(0,0,340,170);draw(battle,t);
  return c.canvas.toDataURL();
}
window.probe=async()=>{
  const empty=c.canvas.toDataURL();
  check(frame({...b,field50:null})===empty,'legacy field');
  const ids=[leaders[0].id,...heroes.map(h=>h.toLowerCase()),...[24,25,26,27,28,29].map(i=>'soldier42_'+i),'arena39-ground'];
  ids.forEach(image);
  await Promise.all([...document.images,...window.probeImages].map(i=>i.decode()));
  check(ids.every(image),'image decode');
  const one=frame({...b,rival50:null});
  check(one!==empty,'missing leader '+leaders[0].name);
  check(!c.getImageData(170,0,170,170).data.some(Boolean),'missing rival');
  frame({...b,rival50:{name:'X',profile:6}});
  check(!c.getImageData(170,0,170,170).data.some(Boolean),'phantom enemy');
  check(frame(b,0)!==frame(b,.9),'motion');
  s.reduce=true;
  check(frame(b,0)===frame(b,1.37),'reduce');
  check(frame(b)!==frame({...b,command:false}),'command glow');
  check(frame({...b,result:'Voitto'})===frame({...b,command:false}),'end of combat');
  leaders.splice(0,leaders.length,{id:'instance',name:'Halla',art42:'halla'});
  const portraits=new Set();
  for(let i=0;i<6;i++)portraits.add(frame({...b,rival50:{name:'Testi',profile:i}}));
  check(portraits.size===6,'distinct profiles without player roster');
  for(const d of [36,56,84,150]){
    for(const slot of l.commanders50)slot.d=d;
    frame(b);const rgba=c.getImageData(0,0,340,170).data;
    for(let i=3;i<rgba.length;i+=4)if(rgba[i]){
      const x=(i>>2)%170,y=(i/1360)|0;
      check(Math.abs(x-84.5)<d/2&&Math.abs(y-84.5)<d/2,'paint outside slot '+d);
    }
  }
  check(c.getTransform().isIdentity && c.globalAlpha===1,'canvas state');
  const screens=[[320,568],[390,844],[844,390],[1280,720],[1920,1080],[2560,1080]];
  for(const [w,h] of screens){
    const layout=layout50(w,h);
    c.canvas.width=w;c.canvas.height=h;
    champions50(s,u,layout,b,0);
    check(!c.getImageData(layout.x,layout.top,layout.field,layout.bottom-layout.top).data.some(Boolean),'grid overpaint '+w);
    for(const {x,y} of layout.commanders50)check(c.getImageData(x,y,1,1).data[3]===255,'missing portrait '+w);
  }
  c.canvas.width=1020;c.canvas.height=670;
  c.drawImage(image('arena39-ground'),0,0,1020,670);
  s.reduce=false;
  for(let i=0;i<12;i++){
    const name=heroes[i],j=i%6,d=i<6?160:112;
    leaders[0]={name,id:'unused',art42:name.toLowerCase()};
    const y=i<6?92:408,x=j*170+85;
    l.commanders50=[{x,y,d},{x,y:y+d,d}];
    draw({...b,command:i%2===0,units:[{side:1}],turn:0,rival50:{name:names[j],profile:j}},.2*i);
    if(i>5){l.commanders50=[{x:x-38,y:614,d:68},{x:x+31,y:614,d:48}];draw({...b,rival50:{name:names[j],profile:j}},1)}
  }
  return {profiles:portraits.size,heroes:heroes.length};
};
"""
build = """
import {build} from 'esbuild';import fs from 'node:fs';
const {outputFiles}=await build({stdin:{contents:fs.readFileSync(0,'utf8'),resolveDir:process.cwd()},bundle:true,format:'iife',write:false,
 define:{RELIEF34:JSON.stringify(fs.readFileSync('src/katko/sources/relief34.bin','base64'))}});
process.stdout.write(outputFiles[0].text);
"""
bundle = subprocess.check_output(['node','--input-type=module','-e',build],input=entry.encode()).decode()
root = Path('public').resolve()
art = json.JSONDecoder().raw_decode((root/'katko43/boot.js').read_text(encoding='utf8').split('ART=',1)[1])[0]
html = '<meta charset=utf-8><style>body{margin:0;background:#171820}</style><canvas width=340 height=170></canvas><script>const ART='+json.dumps(art)+';window.probeImages=[];window.Image=class extends Image{constructor(){super();probeImages.push(this)}}</script>'
errors=[]
def local(route):
    p=urlparse(route.request.url)
    if p.hostname=='champions.test' and p.path=='/katko43/':return route.fulfill(content_type='text/html',body=html)
    file=(root/p.path[1:]).resolve()
    if p.hostname!='champions.test' or not file.is_relative_to(root) or not file.is_file():
        errors.append(route.request.url)
        return route.abort()
    route.fulfill(path=file)

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    page=browser.new_page(viewport={'width':1020,'height':670})
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.route('**/*',local)
    page.goto('http://champions.test/katko43/')
    page.add_script_tag(content=bundle)
    assert not errors,errors
    print(browser.version,page.evaluate('probe()'))
    if len(sys.argv)>1:page.screenshot(path=str(Path(sys.argv[1])/'champions50.png'))
    browser.close()
    assert not errors,errors
