"""Run from the checkout with Playwright, Chrome and a scratch output path."""
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
import json,sys,subprocess
root=Path('public').resolve()
out=Path(sys.argv[1]);out.mkdir(exist_ok=True,parents=True)
entry=r"""
import {create46} from './src/katko/realm42.mjs';
import {ready} from './src/katko/relief.mjs';
import {height} from './src/katko/land.mjs';
import {fly63} from './src/katko/dragon63.mjs';
import {mapRides} from './src/katko/relief.mjs';
import {dress63} from './src/katko/portrait63.mjs';
import {riders} from './src/katko/rider.mjs';
import {leaders} from './src/katko/pirstale.mjs';
import {commanderKit43} from './src/katko/catalog42.mjs';
import {usvavala} from './src/cards/usvavala.mjs';
import {mount63,mountMenu63} from './src/katko/mount63.mjs';
import {registerScenery} from './src/katko/occlusion59.mjs';
import {ink} from './src/katko/ink35.mjs';
import {list43} from './src/katko/menu43.mjs';
import {begin53} from './src/katko/layout53.mjs';
const cv=document.querySelector('canvas'),c=cv.getContext('2d',{willReadFrequently:true});
const g=create46(1800000123456,731),s={g,m:{tab:'mount63',page:0},stack:[],mx:-1,my:-1,focus:-1,layout53:{saved:{},panels:[]}};
leaders.splice(0,leaders.length,...usvavala.map((hero,i)=>({...commanderKit43(hero.name),instance:'copy-'+i,stats:{},draft:{hero}})));
g.heroIds42=leaders.map(h=>h.instance);g.leader=leaders.findIndex(h=>h.id==='halla');g.seed=732;
let lake=0;while(height(lake,0,g.seed)>=0)lake++;
const menu=()=>{
 cv.width=cv.logicalWidth=innerWidth;cv.height=cv.logicalHeight=innerHeight;
 const u=ink(cv,s);begin53(s,u);
 const rows=[],labels=mountMenu63(s,(title,desc,fn,on,art)=>rows.push({title,desc,fn,on,art}));
 list43(s,u,{rows,...labels,close:()=>{}});
};
window.bounds=()=>{
 let minX=999,maxX=0,minY=999,maxY=0;
 cv.width=cv.height=512;c.translate(256,390);
 for(let d=0;d<8;d++)for(let i=0;i<36;i++)fly63(c,dress63(mapRides['ride0_'+d],d,mount63(g)),300,i/36*2*Math.PI/4.5,d);
 const px=c.getImageData(0,0,512,512).data;
 for(let i=0;i<px.length;i+=4)if(px[i+3]){const x=i/4%512,y=Math.floor(i/2048);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}
 return [minX-64,maxX-64,minY-48,maxY-48];
};
window.onclick=e=>{s.areas.findLast(a=>e.clientX>=a.x&&e.clientX<a.x+a.w&&e.clientY>=a.y&&e.clientY<a.y+a.h)?.fn();menu()};
function draw(dir,hour=12,t=1,x=175,y=280,zoom=220,sea=false,hide=false){
 const a=sea?lake:0,p=(i,j)=>[x+(i-a)*100,y+j*100];p.hour63=hour;p.sunOffset={x:.12,y:.12};
 const walk=Object.assign([a,0],{dx:Math.cos(dir*Math.PI/4),dy:Math.sin(dir*Math.PI/4),phase:.4});
 const hits=[];
 if(hide){const im=document.createElement('canvas');im.getContext('2d').fillRect(0,0,300,150);
 registerScenery(hits,[{x,y:y+150,w:900,h:600,tree:false,im}])}
 return riders(c,g,[{index:g.leader,at:`${a},0`}],walk,p,zoom,t,1,hits)[0];
}
function data(...args){
 cv.width=cv.height=360;let boat;
 const fn=c.drawImage;c.drawImage=function(...a){if(a[0].src?.includes('boat'))boat=[a[0].src,...a.slice(1),this.getTransform().toString(),this.imageSmoothingQuality];fn.apply(this,a)};
 const state=draw(...args);c.drawImage=fn;
 const d=c.getImageData(0,0,360,360).data;let light=0,count=0;
 for(let j=0;j<d.length;j+=4)if(d[j+3]>160){count++;light+=d[j]+d[j+1]+d[j+2]}
 return {state,light,count,boat};
}
function sheet(prints=false){
 const leader=g.leader;cv.width=1280;cv.height=prints?900:870;
 for(let i=0;i<12;i++){
  if(prints)g.leader=i;
  const x=i%4*320,y=Math.floor(i/4)*290;
  c.fillStyle=i>=8&&!prints?'#2b3246':'#808977';c.fillRect(x,y,320,290);
  draw(prints?1:i%8,i>=8&&!prints?1:12,1+i*.11,x+160,y+222,205);
  c.fillStyle='white';c.fillText(leaders[g.leader].name,x+8,y+18);
 }
 g.leader=leader;
}
ready.then(()=>{Object.assign(window,{g,s,menu,sheet,data,leaders,look:()=>mount63(g),dress63,mapRides});menu()});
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
html='<meta charset=utf-8><meta name=katko43 content=1><style>body{margin:0;background:#171820}canvas{position:absolute}</style><canvas></canvas><script>const ART='+json.dumps(art)+'</script>'
def local(route):
    p=urlparse(route.request.url)
    if p.hostname!='hud.test':return route.abort()
    if p.path=='/':return route.fulfill(content_type='text/html',body=html)
    file=(root/p.path[1:]).resolve()
    if not file.is_relative_to(root) or not file.is_file():return route.abort()
    route.fulfill(path=file)

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    page=browser.new_page(has_touch=True,offline=True,viewport={'width':740,'height':650})
    errors=[]
    page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
    page.on('pageerror',lambda exc:(errors.append(str(exc)),print(exc)))
    page.route('**/*',local)
    page.goto('http://hud.test/#qa')
    page.add_script_tag(content=bundle)
    page.wait_for_function('!!window.look')
    ev=page.evaluate
    def click(title):
        xy=ev('t=>{const a=s.areas.find(a=>a.title===t);return a&&[a.x+a.w/2,a.y+a.h/2]}',title)
        assert xy,title
        page.touchscreen.tap(*xy)
    def shot(name,action):
        ev(action);page.screenshot(path=str(out/(name+'.png')),full_page=True)
    assert ev('''()=>{const image=dress63(mapRides.ride0_1,1,look());
      if(!image.rider64||!image.steed64)return false;
      const alpha=(img,y,h)=>img.getContext('2d').getImageData(0,y,img.width,h).data.some((v,i)=>i%4===3&&v>128);
      return alpha(image.rider64,0,180)&&!alpha(image.steed64,0,100)&&alpha(image.steed64,250,100)&&!alpha(image.rider64,290,90);
    }'''), 'Separate transparent rider and horse paintings required'
    # The legs must extend from the waist to the stirrups on the rider layer,
    # never on the horse. Sample at 2x, excluding the hem and the horse's legs.
    legs=ev('''()=>Array.from({length:8},(_,d)=>{
      const a=dress63(mapRides['ride0_'+d],d,look()).rider64;
      const alpha=a.getContext('2d').getImageData(0,0,a.width,a.height).data;
      const rows=[];
      for(let y=200;y<288;y++){
        const xs=[];
        for(let x=0;x<a.width;x++)if(alpha[(y*a.width+x)*4+3]>100)xs.push((x-a.width/2)/2);
        rows.push(xs);
      }
      return {joined:rows.slice(0,72).every(r=>r.length>=5),foot:rows.slice(72).flat()};
    })''')
    for d,leg in enumerate(legs):
        foot=leg['foot'];assert leg['joined'] and foot,('missing leg',d)
        if d in (2,6):assert min(foot)<-18 and max(foot)>18 and all(abs(x)>8 for x in foot),d
        if d in (0,4):assert max(x*(1 if d==0 else -1) for x in foot)>9,d
    day,night=ev('[data(1),data(1,0)]')
    print('day/night',day,night)
    assert day['count'] and day['light']>night['light']*1.12
    assert ev('''()=>{const i=g.leader;const prints=leaders.map((_,j)=>{g.leader=j;return data(1).light});g.leader=i;return new Set(prints).size===leaders.length}''')
    shot('prints','sheet(true)');shot('horse','sheet()');shot('menu','menu()')
    click('Mies');assert ev('look().gender')=='male'
    assert abs(ev('data(1).light')-day['light'])>20000
    shot('male','sheet()');ev('menu()');click('Nainen');click('Lohikäärme')
    assert ev('look().dragon')
    page.reload();page.add_script_tag(content=bundle);page.wait_for_function('!!window.look')
    assert ev('look().dragon && look().mode==="female"')
    for i in range(8):
        a,b=ev('i=>[data(i),data(i,12,1.35)]',i)
        assert a['state']['dir']==i and a['state']['dragon'] and a['count']!=b['count'],(i,a,b)
    assert not ev('data(1,12,1,175,280,220,false,true).count')
    water=ev('data(1,12,1,175,280,220,true)')
    assert water['state']['sea'] and not water['state']['dragon']
    shot('dragon','sheet()');ev('menu()');click('Hevonen')
    boat=ev('data(1,12,1,175,280,220,true)')
    # Compare exact source, transform and wake position. Chrome may round a
    # few edge pixels differently after the full contact sheet readback.
    assert boat['state']==water['state'] and boat['boat'] and boat['boat']==water['boat']
    assert abs(boat['count']/water['count']-1)<.01 and abs(boat['light']/water['light']-1)<.01
    assert not ev('look().dragon')
    bounds=ev('bounds()');print('flight bounds',bounds)
    assert min(bounds[0],bounds[2])>0 and max(bounds[1],bounds[3])<383
    page.set_viewport_size(dict(width=375,height=700));shot('phone','menu()')
    click('Lohikäärme');assert ev('look().dragon')
    print('directions / occlusion / sea / touch / reload OK',errors)
    assert not errors,errors
    browser.close()
