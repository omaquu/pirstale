"""Run from repo root: uv run --no-project --with playwright --with pillow python tests/katko43/village45-browser.py EXISTING_OUTPUT_DIR
Only intercepted requests to local files; no API, server, saved games, or production bundles.
"""
import base64, io, json, subprocess, sys
from pathlib import Path
from urllib.parse import urlparse
from PIL import Image
from playwright.sync_api import sync_playwright

output = Path(sys.argv[1])
assert output.is_dir()
entry = r"""
import {create43,dispatch42} from './src/katko/realm42.mjs';
import {townReady,paintTown,townArt,houseArt36} from './src/katko/town35.mjs';
import {imageRect} from './src/katko/town35layout.mjs';
import {sky41} from './src/katko/cycle41.mjs';
import {twilight41} from './src/katko/lighting41.mjs';
import {lightGlass41} from './src/katko/windows41.mjs';
import {reveal} from './src/katko/vision.mjs';
import {fort39} from './src/katko/fort39.mjs';
import {settleDistricts43} from './src/katko/province43.mjs';
import {coords,startSites} from './src/katko/land.mjs';
import {sidebarWidth} from './src/katko/sidebar36.mjs';
import {landscape} from './src/katko/map35-scene.mjs';
import {castlesReady,paint,hitArt} from './src/katko/map35-paint.mjs';
const cv=document.querySelector('canvas'), c=cv.getContext('2d');
const start=create43(100000,14), fort=startSites(start.seed).find(p=>p.kind==='fort');
const paid=structuredClone(start);
dispatch42(paid,{id:'village45-start',rev:paid.rev,k:'upgrade',a:'castle'},paid.last);
const due=paid.construction[0].end;
const finished=structuredClone(paid);
dispatch42(finished,{id:'village45-finish',rev:finished.rev,k:'sync'},due);
function cut(x,y,w,h){
 const a=document.createElement('canvas');a.width=w;a.height=h;
 a.getContext('2d').drawImage(cv,-Math.round(x),-Math.round(y));return a.toDataURL().split(',')[1];
}
Promise.all([townReady,castlesReady]).then(()=>{
 const landscapeDraw=landscape();
 let prev;
 const text=c.fillText.bind(c);let badge;
 c.fillText=(label,x,y,...rest)=>{
  if(/^T[1-5]$/.test(label))badge=c.getTransform().e;
  text(label,x,y,...rest);
 };
 const walls=new Map();
 function wallHeight(im){
  if(!im)return 0;
  if(!walls.has(im)){
   const {width:w,height:h}=im,data=im.getContext('2d').getImageData(0,0,w,h).data;
   let peak=0;
   for(let x=0;x<w;x++){
    let n=0;for(let y=0;y<h;y++)if(data[(x+y*w)*4+3]>100)n++;
    peak=Math.max(peak,n);
   }
   walls.set(im,peak);
  }
  return walls.get(im);
 }
 window.probe=({people='vale',level=1,wall=0,hour=12,job=false,zoom=100,width=1440,height=742,pan=0,map=false,card=false,full=false,remote=false,phone=false})=>{
  const g=structuredClone(job?paid:level===2?finished:start);
  if(job)g.last=due;
  if(level>2)g.level.castle=level;
  g.people=people;g.walls=wall;
  const t=1.25,sky=sky41(hour),stage=Math.min(g.level.castle,5),frame=townArt[people].castle[stage-1];
  if(phone){
   const z=width<740?.78:1.03;
   width-=sidebarWidth(width,height);
   zoom=Math.max(Math.min(width/13.5,height/7.9),height/8.1)*z;
  }
  cv.width=width;cv.height=height;
  if(card){houseArt36(c,people,'castle',level,0,0,width,height);return cut(0,0,width,height)}
  if(map){
   const [x,y]=coords(remote?fort.id:g.home);
   if(remote){
    g.strongholds43={[fort.id]:2};g.owners[fort.id]='player';reveal(g,x,y);
    g.posts42.push({id:fort.id,work43:{k:'castle',to:3,start:g.last-50,end:g.last}});
    if(!job)settleDistricts43(g);
   }
   badge=null;
   const opts={pitch:phone?.76:.83,yaw:phone?.22:0,wind:1,hour,headroom:true};
   const plot=landscapeDraw(c,g,null,{x,y:y+(phone?1:-1)},opts,width,height,zoom,t,'clear',x,y);
   const hits=paint(c,g,plot,opts,width,height,zoom,t,[],null,x,y);
   const q=hits.find(item=>item.id===(remote?fort.id:g.home));const {im,w,h}=q;
   const same=prev===plot.projection.items;prev=plot.projection.items;
   const f=fort39(g,q.site);
   if(im.key!==(f.people==='ember'&&f.level>2?'iron':f.people)+':'+f.level)throw Error('wrong painting: '+im.key);
   const [u,v]=plot.project(x,y);
   return {level:f.level,art:im.key,w,h,badge,wall:wallHeight(q.curtain?.im),same,calls:plot.stats.propCalls,
    extra:plot.stats.props-prev.length,
    toe:(q.x+w*im.toe-u)/zoom,gate:hitArt(q,q.x+w*im.gate,q.y-h*.18),corner:hitArt(q,q.x-.49*w,q.y-h*.99),
    url:full?cut(0,0,width,height):cut(u-268,v-382,380,417)};
  }
  const boxes=paintTown(c,g,t,null,pan,sky),a=boxes[g.plots.castle];
  twilight41(c,boxes,g,t,sky);
  const [l,top,w,h]=imageRect(a,frame);
  const url=full?cut(0,0,width,height):cut(a.x-222,a.y-411,442,470);
  c.clearRect(0,0,width,height);lightGlass41(c,frame,l,top,w,h,1);
  const mask=c.getImageData(l,top,Math.ceil(w),Math.ceil(h)).data;
  let windows=0,spikes=0;
  for(let i=3;i<mask.length;i+=4)if(mask[i]>160){
   windows++;
   const p=i>>2,dx=p%Math.ceil(w)/w,dy=Math.floor(p/Math.ceil(w))/h;
   if((dx<.17||dx>.84)&&dy>.61)spikes++;
  }
  return {level:stage,x:a.x,y:a.y,w,h,workers:boxes.workers41.length,windows,spikes,
   gate:a.contains(a.x,a.y)&&a.contains(a.x,a.y-3),corner:a.contains(l+w*.01,top+h*.01),url};
 };
});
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
html='<meta charset=utf-8><meta name=katko43 content=1><style>body{margin:0;background:#171820}</style><canvas></canvas><script>const ART='+json.dumps(art)+'</script>'
def local(route):
    p=urlparse(route.request.url)
    if p.hostname!='village.test':return route.abort()
    if p.path=='/':return route.fulfill(content_type='text/html',body=html)
    file=(root/p.path[1:]).resolve()
    if not file.is_relative_to(root) or not file.is_file():return route.abort()
    route.fulfill(path=file)

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    page=browser.new_page(has_touch=True,viewport={'width':1440,'height':900})
    errors=[]
    page.on('pageerror',lambda exc:(errors.append(str(exc)),print(exc)))
    page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
    page.route('**/*',local)
    page.goto('http://village.test/')
    page.add_script_tag(content=bundle)
    page.wait_for_function('!!window.probe',timeout=20000)
    ev=page.evaluate
    def image(data):
        return Image.open(io.BytesIO(base64.b64decode(data))).convert('RGB')
    def draw(**kw):
        if kw.get('map'):
            kw.setdefault('width',720); kw.setdefault('height',580)
        q=ev('params=>probe(params)',kw)
        return image(q.pop('url')),q
    people=('vale','elf','iron','ember')
    records=[]
    for mode in ('town','map'):
        group=mode=='map'
        size=(380,417) if group else (442,470)
        grid=Image.new('RGB',(size[0]*5,size[1]*4))
        for row,race in enumerate(people):
            for i in range(5):
                im,r=draw(map=group,people=race,level=i+1)
                records.append(dict(view=mode,people=race,**r))
                grid.paste(im,(size[0]*i,size[1]*row))
        grid.save(output/(mode+'.jpg'),quality=94)
        for level in [1,2]:
            im,r=draw(map=group,level=level,full=True)
            im.save(output/f'{mode}-T{level}.png')
        grid=Image.new('RGB',(size[0]*4,size[1]*2))
        for j in range(2):
            for i,params in enumerate([{'job':True},{'level':2,'wall':1},{'level':3,'wall':2},{'level':5,'wall':3}]):
                im,r=draw(map=group,hour=12 if j==0 else 0,**params)
                grid.paste(im,(size[0]*i,size[1]*j))
                records.append(dict(view=mode,hour=12 if j==0 else 0,params=params,**r))
        grid.save(output/(mode+'-walls.jpg'),quality=94)
    (output/'stats.json').write_text(json.dumps(records,indent=2))
    assert not errors,errors
    for group in (records[:20],records[28:48]):
        for i in range(0,20,5):
            stages=group[i:i+5]
            assert all(q['gate'] and not q['corner'] for q in stages),stages
            assert stages[0]['w']<.62*stages[4]['w'],stages
            assert all(1.06<b['w']/a['w']<1.46 for a,b in zip(stages,stages[1:])),stages
    for r in records[:20]:
        assert r['windows']>=20 and (r['level']!=2 or r['spikes']==0),r
        assert (r['x'],r['y'])==(records[0]['x'],records[0]['y'])
    assert records[20]['level']==1 and records[20]['workers']==2 and records[1]['workers']==0
    assert records[48]['level']==1 and records[48]['extra']==3 and records[29]['extra']==0
    for record in records[28:]:
        assert abs(record['toe']+.18)<1e-6 and record['calls']==2,record
    wall=[r['wall'] for r in records[48:52]]
    assert wall[0]==0 and all(b>=a+10 for a,b in zip(wall,wall[1:])),wall
    remote=None
    for job in [True,True,False]:
        im,r=draw(map=True,remote=True,job=job)
        assert (r['level'],r['extra'])==((2,3) if job else (3,0)),r
        if job and remote is not None:assert r['same'] and im.tobytes()==remote.tobytes()
        if not job:assert not r['same']
        remote=im
    for width,height in [(390,615),(844,305),(2560,720)]:
        # Same world surface and scroll crop as hud35, panned to the western plot.
        for level in (1,2,5):
            im,r=draw(width=max(width,round(height*1.94)),height=height,pan=-1,level=level,full=True)
            assert r['gate'] and not r['corner'] and r['x']<width and r['y']-r['h']>0,r
            im.crop((0,0,width,height)).save(output/f'town-{width}-T{level}.png')
            im,r=draw(width=width,height=844 if width==390 else height,map=True,level=level,phone=True,full=True)
            assert r['gate'] and not r['corner'] and r['calls']==2,r
            im.save(output/f'map-{width}-T{level}.png')
            assert r['badge']>=16,r
    cards=Image.new('RGB',(1150,860))
    for i,race in enumerate(people):
        for level in range(1,6):
            card=image(ev('params=>probe(params)',dict(people=race,card=True,width=230,height=215,level=level)))
            assert card.getbbox() and abs(sum(card.getbbox()[::2])/2-115)<10
            cards.paste(card,((level-1)*230,i*215))
        for level in (1,2):
            for z in [80,170,260]:
                _,r=draw(map=True,people=race,level=level,zoom=z,width=1180,height=960)
                assert r['gate'] and not r['corner'] and abs(r['toe']+.18)<1e-6,r
    cards.save(output/'cards.jpg',quality=94)
    assert not errors,errors
    print('OK: 4 cultures × 5 town, card and WebGL levels; paid upgrade, remote completion, zoom, phone and wide. Curtain heights:',wall)
    browser.close()
