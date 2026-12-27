"""Offline Chrome probe. Run at project root with a scratch output directory."""
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
import json,sys,subprocess
root=Path('public/katko43').resolve()
out=Path(sys.argv[1]);out.mkdir(exist_ok=True,parents=True)
entry=r"""
import {create46} from './realm42.mjs';
import {ready,art} from './relief.mjs';
import {landscape,fog} from './map35-scene.mjs';
import {paint,castlesReady} from './map35-paint.mjs';
import {riders} from './rider.mjs';
import {defaults37} from './dev37.mjs';
import {reveal} from './vision.mjs';
import {terrain,coords} from './land.mjs';
import {heroList} from './expedition.mjs';
import {trail} from './travel35.mjs';
import {track,sample} from './motion37.mjs';
import {climate} from './traces.mjs';
const cv=document.querySelector('canvas'), c=cv.getContext('2d',{willReadFrequently:true});
const g=create46(1800000123456,731),opts={...defaults37,wind:1},z=136;
g.seed=732;g.devWeather='clear';g.at='2,0';g.strategy46.flag51={color:2,symbol:4};
reveal(g,0,0,10);
const team=[{index:g.leader,at:g.at}], view={x:0,y:0};
let render;
function ground(t,yaw=defaults37.yaw){
 c.clearRect(0,0,cv.width,cv.height);
 return render(c,g,null,view,{...opts,yaw},cv.width,cv.height,z,t,'clear',2,0);
}
function pixels(){return c.getImageData(0,0,cv.width,cv.height).data}
function diff(a,b,x=0,y=0,w=cv.width,h=cv.height){
 let count=0;
 for(let j=Math.round(y);j<Math.round(y+h);j++)for(let i=Math.round(x);i<Math.round(x+w);i++){
  const k=4*(j*cv.width+i);
  if(Math.abs(a[k]-b[k])+Math.abs(a[k+1]-b[k+1])+Math.abs(a[k+2]-b[k+2])>54)count++;
 }
 return count;
}
window.review=async()=>{
 await Promise.all([ready,castlesReady]);render=landscape();
 const clean=ground(5), road=clean.roads.flat().filter(([x,y])=>Math.abs(x)<2.6&&Math.abs(y)<1.9&&Math.abs(y)>.55&&terrain(x,y,g.seed)==='plain')[0];
 const turf=[-1,0];
 const changed=[];
 for(const yaw of [defaults37.yaw,-.37]){
  climate(0,'clear',null,0,0,0,0,0);
  ground(5,yaw);const a=pixels();
  for(let i=0;i<21;i++)climate(4,'clear',{phase:i/5.2,dx:1,dy:0},i/5.2-1-5/5.2,0,g.seed,0,0);
  climate(4,'clear',null,2,0,g.seed,0,0);
  climate(4,'clear',{phase:0,dx:1,dy:0},...road.slice(0,2),g.seed,0,0);
  const plot=ground(5,yaw),b=pixels();
  changed.push([turf,road].map(([x,y])=>{const [u,v]=plot.project(x,y);return diff(a,b,u-19,v-19,38,38)}));
 }
 const plot=ground(5);
 const foe={id:'band:1,1',at:'1,1',x:1,y:1,owner:'band:1,1'};
 const zone={...plot,points:[],flora:[],invaders:[foe],projection:{},drawProps(){}};
 const ellipse=c.ellipse, rings=[];
 c.ellipse=function(...args){rings.push(args);return ellipse.apply(this,args)};
 paint(c,g,zone,opts,cv.width,cv.height,z,5,[],'1,1',2,0);
 riders(c,g,team,null,plot.project,z,5);
 c.ellipse=ellipse;
 const gl=document.createElement('canvas').getContext('webgl2');
 return {gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),road,turf,changed,rings,seed:g.seed};
};
window.march=()=>{
 const s=create46(1800000123456,731),[x,y]=coords(s.at);
 s.devWeather='clear';s.strategy46.flag51={color:2,symbol:4};
 const path=trail(s,s.at,`${x+4},${y}`),route=track([x,y],path);
 let party,plot;
 const zoom=98,options={...opts,headroom:true},mist=c.createPattern(fog(),'repeat');
 for(let t=0;t<route.duration;t+=32){
  c.fillStyle=mist;c.fillRect(0,0,960,560);
  const p=sample(route,t),walk=Object.assign([p.x,p.y],p);
  plot=render(c,s,walk,{x:x+2,y},options,960,560,zoom,6+t*.001,'clear',p.x,p.y);
  const hits=paint(c,s,plot,options,960,560,zoom,6+t*.001,[],null,p.x,p.y);
  party=riders(c,s,heroList(s),walk,plot.project,zoom,6+t*.001,1,hits);
 }
 return {steps:path.length,props:plot?.stats.props,prints:plot?.stats.prints,party};
};
window.poses=()=>{
 const project=(x,y)=>[180+x*140,180+y*140];
 const clean=()=>{c.fillStyle='#84934d';c.fillRect(0,0,cv.width,cv.height)};
 const own=(color,dx,phase=.25)=>{
  clean();g.strategy46.flag51={color,symbol:4};project.sunOffset={x:dx,y:.44};
  riders(c,g,team,Object.assign([0,0],{dx:1,dy:0,phase}),project,170,5);
  return pixels();
 };
 const a=own(2,.52),b=own(1,.52),d=own(2,-.52),e=own(2,.52,.56);
 // The map strips baked cloth, not the shared receipt illustrations.
 const topInk=im=>{
  const layer=document.createElement('canvas'),ctx=layer.getContext('2d');
  ctx.drawImage(im,0,0);
  return ctx.getImageData(0,0,im.width,35).data.some((v,i)=>i%4===3&&v>64);
 };
 const original=topInk(art.ride0_4);
 let baked;
 const sites=color=>{
  clean();g.strategy46.flag51={color,symbol:4};
  const foe={id:'band:1,1',at:'1,1',x:1,y:1,owner:'band:1,1'};
  const plot={project,points:[{x:0,y:0,id:'0,0',kind:'ore',owner:'player'}],flora:[],invaders:[foe],roads:[],drawProps(){}};
  const hits=paint(c,g,plot,opts,cv.width,cv.height,115,5,[],null,2,0);
  baked=topInk(hits.find(q=>q.enemy).im);
  return pixels();
 };
 const f=sites(2),h=sites(1);
 clean();
 for(let i=0;i<8;i++){
  const p=(x,y)=>[118+235*(i%4)+x*125,198+270*Math.floor(i/4)+y*125];
  p.sunOffset={x:.12,y:.094};const angle=i*Math.PI/4;
  const walk=Object.assign([0,0],{dx:Math.cos(angle),dy:Math.sin(angle),phase:.2*i});
  riders(c,g,team,walk,p,180,4);
 }
 return {baked,original,flag:diff(a,b,95,0,182,59),shadow:diff(a,d,25,192,320,78),motion:diff(a,e,25,192,320,78),site:diff(f,h,100,0,170,92),enemy:diff(f,h,250,195,170,165)};
};
"""
js="""import {build} from 'esbuild';import fs from 'node:fs';
const b=await build({stdin:{contents:"""+json.dumps(entry)+""",resolveDir:process.cwd()+'/src/katko'},bundle:true,format:'iife',write:false,define:{RELIEF34:JSON.stringify(fs.readFileSync('src/katko/sources/relief34.bin','base64'))}});process.stdout.write(b.outputFiles[0].text)"""
bundle=subprocess.check_output(['node','--input-type=module','-e',js]).decode()
art=json.JSONDecoder().raw_decode((root/'boot.js').read_text(encoding='utf8').split('const ART=',1)[1])[0]
html='<meta name="katko43"><style>body{margin:0}</style><canvas width="960" height="560"></canvas><script>const ART='+json.dumps(art)+'</script>'
def local(route):
    p=urlparse(route.request.url);f=(root/p.path[1:]).resolve()
    if p.hostname!='horse.test':return route.abort()
    if p.path=='/':return route.fulfill(content_type='text/html',body=html)
    if not f.is_relative_to(root) or not f.is_file():return route.abort()
    route.fulfill(path=f)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-gpu','--use-angle=d3d11'])
    page=browser.new_page(offline=True,viewport=dict(width=960,height=560));issues=[];page.route('**/*',local)
    page.on('pageerror',lambda e:issues.append(str(e)))
    page.on('console',lambda msg:issues.append(msg.text) if msg.type=='error' else None)
    page.goto('http://horse.test/');page.add_script_tag(content=bundle)
    result=page.evaluate('review()');print(result,issues)
    page.screenshot(path=str(out/'horse51.png'))
    poses=page.evaluate('poses()');print(poses)
    page.screenshot(path=str(out/'horse51-poses.png'))
    march=page.evaluate('march()');print(march)
    page.screenshot(path=str(out/'horse51-march.png'))
    browser.close()
    assert not issues,issues
    assert poses['original'] and not poses['baked'],poses
    assert march['props'] and march['prints']>=10 and march['party'],march
    assert all(min(pair)>35 for pair in result['changed']),result['changed']
    assert not result['rings'],result['rings']
    assert poses['flag']>100 and poses['site']>100 and poses['enemy']==0,poses
    assert poses['shadow']>550 and poses['motion']>30,poses
