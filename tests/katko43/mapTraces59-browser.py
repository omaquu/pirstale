"""Offline Chrome probe. Run at project root without generating shared build output."""
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
import json,subprocess
root=Path('public/katko43').resolve()
entry=r"""
import {create46} from './realm42.mjs';
import {ready} from './relief.mjs';
import {landscape} from './map35-scene.mjs';
import {paint,castlesReady} from './map35-paint.mjs';
import {defaults37} from './dev37.mjs';
import {reveal} from './vision.mjs';
import {terrain} from './land.mjs';
import {climate} from './traces.mjs';
const cv=document.querySelector('canvas'), c=cv.getContext('2d',{willReadFrequently:true});
const g=create46(1800000123456,731),opts={...defaults37,wind:1},z=172;
g.seed=732;g.at='0,0';reveal(g,0,0,20);
const draw=WebGL2RenderingContext.prototype.bufferSubData;
let updates=0;
WebGL2RenderingContext.prototype.bufferSubData=function(...args){updates++;return draw.apply(this,args)};
window.review=async()=>{
 await Promise.all([ready,castlesReady]);
 const render=landscape(),w=cv.width,h=cv.height;
 const ground=(x,y,walk,t=1)=>{
  c.clearRect(0,0,w,h);
  return render(c,g,walk,{x,y},opts,w,h,z,t,g.devWeather,x,y);
 };
 const results={};
 for(const [kind,x,y] of [['sand',-13,-5],['dune',0,5],['snow',-11,-13],['plain',0,0],['peak',-11,-10],['pack',0,0]]){
  g.devWeather=kind==='pack'?'snow':'clear';
  climate(0,'clear',null,0,0,0,0,0);
  const base=ground(x,y,null),[a,b]=base.project(x,y+.081);
  const pixels=()=>c.getImageData(a-24,b-24,48,48).data;
  const before=pixels(),plot=ground(x,y,{dx:1,dy:0,phase:0}),after=pixels();
  let changed=0;
  for(let i=0;i<before.length;i+=4)if(Math.abs(before[i]-after[i])+Math.abs(before[i+1]-after[i+1])+Math.abs(before[i+2]-after[i+2])>30)changed++;
  results[kind]={terrain:terrain(x,y,g.seed),prints:plot.stats.prints,changed};
 }
 opts.headroom=true;g.devWeather='rain';
 const frame=t=>{
  const plot=ground(0,0,null,t);
  paint(c,g,plot,opts,w,h,z,t,[],null,0,0);
  return plot;
 };
 const first=frame(2),items=first.projection.items;
 updates=0;
 const next=frame(3);
 const idleUploads=updates;
 const shifted=ground(.2,0,null,4);
 paint(c,g,shifted,opts,w,h,z,4,[],null,.2,0);
 const panUploads=updates;
 // A distant reveal may extend the resident chart, but not the meadow
 // submitted in this frustum. The camera, all visible ground and fog agree.
 reveal(g,0,0,30);
 const wider=frame(3);
 return {results,updates:idleUploads,panUploads,cached:items===next.projection.items,
   farTris:wider.stats.tris,...next.stats};
};
"""
js="""import {build} from 'esbuild';import fs from 'node:fs';
const b=await build({stdin:{contents:"""+json.dumps(entry)+""",resolveDir:process.cwd()+'/src/katko'},bundle:true,format:'iife',write:false,define:{RELIEF34:JSON.stringify(fs.readFileSync('src/katko/sources/relief34.bin','base64'))}});process.stdout.write(b.outputFiles[0].text)"""
bundle=subprocess.check_output(['node','--input-type=module','-e',js]).decode()
art=json.JSONDecoder().raw_decode((root/'boot.js').read_text(encoding='utf8').split('const ART=',1)[1])[0]
html='<meta name="katko43"><style>body{margin:0}</style><canvas width="960" height="560"></canvas><script>const ART='+json.dumps(art)+'</script>'
def local(route):
    p=urlparse(route.request.url);f=(root/p.path[1:]).resolve()
    if p.hostname!='soil.test':return route.abort()
    if p.path=='/':return route.fulfill(content_type='text/html',body=html)
    if not f.is_relative_to(root) or not f.is_file():return route.abort()
    route.fulfill(path=f)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-gpu','--use-angle=d3d11'])
    page=browser.new_page(offline=True,viewport=dict(width=960,height=560));issues=[];page.route('**/*',local)
    page.on('pageerror',lambda e:issues.append(str(e)))
    page.on('console',lambda msg:issues.append(msg.text) if msg.type=='error' else None)
    page.goto('http://soil.test/');page.add_script_tag(content=bundle)
    result=page.evaluate('review()');print(result,issues)
    browser.close()
    assert not issues,issues
    for k,row in result['results'].items():
        if k in ('plain','peak'):
            assert row['prints']==row['changed']==0,row
        else:
            assert row['prints']==1 and row['changed']>25,row
    assert result['cached'] and result['props'] and result['puddles'] and result['rainCalls']==1,result
    assert result['updates']==0,result
    assert result['panUploads']==1,result
    assert result['farTris']==result['tris'],result
