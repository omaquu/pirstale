"""Offline Chrome: compare mounted pixels to the actual WebGL prop silhouette.
Run from the repo root. In-memory bundle only; no server or shared build.
"""
from pathlib import Path
from urllib.parse import urlparse
import json, subprocess
from playwright.sync_api import sync_playwright

entry = r"""
import {create46} from './realm42.mjs';
import {ready} from './relief.mjs';
import {landscape} from './map35-scene.mjs';
import {paint,castlesReady} from './map35-paint.mjs';
import {riders} from './rider.mjs';
import {defaults37} from './dev37.mjs';
import {reveal} from './vision.mjs';
import {coords} from './land.mjs';
import {trail} from './travel35.mjs';
import {track,sample} from './motion37.mjs';
window.check = async () => {
 await Promise.all([ready,castlesReady]);
 const render=landscape(),w=420,h=340,z=176,t=4.4,cv=document.createElement('canvas');
 const c=cv.getContext('2d',{willReadFrequently:true}),rows=[];
 const pixels=()=>c.getImageData(0,0,cv.width,cv.height).data;
 for(const [seed,from,to,tree] of [[731,'210,500','211,500',true],[0,'614,390','613,390',false]]){
  const g=create46(1800000123456,seed),[a,b]=coords(from);
  g.at=from;g.devWeather='clear';reveal(g,a,b,6);
  const path=trail(g,from,to),route=track([a,b],path);
  if(path.length!==1||path[0].id!==to)throw Error('not a legal paid edge');
  const state=sample(route,route.duration*.5),walk=Object.assign([state.x,state.y],state);
  for(const [yaw,dpr] of [[0,1],[defaults37.yaw,1.25],[0,2],[Math.PI,1]]){
   cv.width=w*dpr;cv.height=h*dpr;c.setTransform(dpr,0,0,dpr,0,0);
   const opts={...defaults37,yaw,wind:2};
   const plot=render(c,g,walk,{x:state.x,y:b},opts,w,h,z,t,'clear',...walk);
   // Isolate one real foreground painting from the surveyed cells. The GPU
   // supplies the reference image, including wind, lighting and its alpha.
   plot.flora=plot.flora.filter(p=>Math.floor(p.x)===Math.floor(state.x)&&Math.floor(p.y)===b&&p.tree===tree);
   if(plot.flora.length!==1)throw Error('missing obstacle');
   Object.assign(plot,{roads:[],points:[],invaders:[],projection:{}});
   c.clearRect(0,0,w,h);
   const hits=paint(c,g,plot,opts,w,h,z,t,[],null,...walk),prop=pixels();
   if(hits.length)throw Error('scenery became a selectable site');
   const q=plot.projection.items[0];
   if(.41*q.w>q.radius*z+1e-6)throw Error('painted footing wider than the lane clearance: '+q.art);
   const draw=list=>{c.clearRect(0,0,w,h);riders(c,g,[{index:g.leader,at:from}],walk,plot.project,z,t,opts.wind,list);return pixels()};
   const bare=draw([]),masked=draw(hits);
   let opaque=0,hidden=0,open=0,lost=0,changed=0;
   for(let i=3;i<bare.length;i+=4){
    if(bare[i]<245)continue;
    if(prop[i]>=252){opaque++;if(masked[i]<=12)hidden++}
    if(prop[i]===0){open++;if(masked[i]<225)lost++}
    if(Math.abs(bare[i]-masked[i])>18)changed++;
   }
   rows.push({tree,dpr,front:yaw===Math.PI,opaque,hidden,open,lost,changed});
  }
 }
 return rows;
};
"""
js = """import {build} from 'esbuild';import fs from 'node:fs';
const b=await build({stdin:{contents:""" + json.dumps(entry) + """,resolveDir:process.cwd()+'/src/katko'},bundle:true,format:'iife',write:false,define:{RELIEF34:JSON.stringify(fs.readFileSync('src/katko/sources/relief34.bin','base64'))}});process.stdout.write(b.outputFiles[0].text)"""
bundle = subprocess.check_output(['node','--input-type=module','-e',js]).decode()
root = Path('public/katko43').resolve()
art = {p.stem:'./art/'+p.name for p in (root/'art').iterdir() if p.suffix in ('.png','.webp')}
html = '<meta name="katko43"><script>const ART='+json.dumps(art)+'</script>'
def local(route):
    url=urlparse(route.request.url)
    if url.hostname!='occlusion.test':return route.abort()
    if url.path=='/':return route.fulfill(content_type='text/html',body=html)
    f=(root/url.path[1:]).resolve()
    if not f.is_relative_to(root) or not f.is_file():return route.abort()
    route.fulfill(path=f)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-gpu','--use-angle=d3d11'])
    page=browser.new_page(offline=True);issues=[];page.route('**/*',local)
    page.on('pageerror',lambda e:issues.append(str(e)))
    page.on('console',lambda msg:issues.append(msg.text) if msg.type=='error' else None)
    page.goto('http://occlusion.test/');page.add_script_tag(content=bundle)
    rows=page.evaluate('check()');browser.close()
    for r in rows:print(r)
    assert not issues,issues
    for r in rows:
        assert r['opaque']>200 and r['open']>200 and r['lost']<10,r
        if r['front']:assert r['changed']==0,r
        else:assert r['hidden']>.98*r['opaque'],r
