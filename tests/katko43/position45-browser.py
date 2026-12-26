"""Run from the root with uv run --no-project --with playwright python tests/katko43/position45-browser.py [screenshot-dir].
Chrome, disposable IndexedDB, actual play35 pointer handlers and dispatch42. No server or output bundle.
"""
import base64, json, subprocess, sys
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

build = r"""
import {build} from 'esbuild';import fs from 'node:fs';
const {outputFiles}=await build({entryPoints:['src/katko/play35.mjs'],bundle:true,format:'iife',minify:true,write:false,
 define:{RELIEF34:JSON.stringify(fs.readFileSync('src/katko/sources/relief34.bin','base64'))},
 plugins:[{name:'isolated-campaign',setup(ctx){
  ctx.onLoad({filter:/[\\/]client\.mjs$/},args=>{
   const src=fs.readFileSync(args.path,'utf8').replace('if (account43) return liveSend43(cmd);','').replace('if(!r.result&&!demo&&cmd.k===\'sync\')','if(!r.result&&!demo&&cmd.k===\'sync\'&&!window.seed45)').replace('r.result ?? (demo ? village(now) : create43(now))','r.result ?? seed45(now)');
   return {contents:src+`
    window.seed45=now=>{
      const g=create43(now,731);g.rev=1;g.level.castle=2;g.walls=1;
      for(const row of leaders)row.art42=row.name.toLowerCase();
      const groups=JSON.parse(sessionStorage.groups);
      for(const [j,units] of groups.entries())for(const [id,n=1] of units){
        g.bag[id]=(g.ready[id]+=n)+1;
        if(j<2){const h=j?g:g.posts42[0];h.army.push(id);h.troops42[id]=n}
      }
      return g;
    };
   `};
  });
 }}]});
process.stdout.write(outputFiles[0].text);
"""
bundle=subprocess.check_output(['node','--input-type=module','-e',build]).decode()
root=Path('public').resolve()
art={prefix+p.stem:'/'+p.relative_to(root).as_posix() for folder,prefix in [('katko43/art',''),('katko43/art/depth','d'),('cards/nyx/usvavala',''),('cards/nyx/usvavala/depth','d')] for p in (root/folder).iterdir() if p.suffix in ('.webp','.png')}
for i in range(12,30):art[str(i)]=art[('beast42_' if i<24 else 'soldier42_')+str(i)]
art['people41.low']=base64.b64encode((root/'katko43/art/people41.low').read_bytes()).decode()
html='<meta charset=utf-8><meta name=katko43 content=1><style>html,body,#game,canvas{position:absolute;inset:0;width:100%;height:100%;margin:0;overflow:hidden;touch-action:none;user-select:none}body{background:#12131d}#hud{pointer-events:none}</style><main id=game><canvas id=hud></canvas></main><script>const ART='+json.dumps(art)+'</script>'
def local(route):
    p=urlparse(route.request.url)
    if p.hostname!='position.test':return route.abort()
    if p.path=='/':return route.fulfill(content_type='text/html',body=html)
    file=(root/p.path[1:]).resolve()
    if not file.is_relative_to(root) or not file.is_file():return route.abort()
    route.fulfill(path=file)

def shot(name):
    page.wait_for_timeout(240)
    if len(sys.argv)>1:page.screenshot(path=str(Path(sys.argv[1])/('position45-'+name+'.png')))
def game(groups,w=1440,h=900):
    global page,ev,cdp
    page=browser.new_page(has_touch=True,viewport={'width':w,'height':h})
    page.on('pageerror',lambda exc:(errors.append(str(exc)),print(exc)))
    page.route('**/*',local)
    page.goto('http://position.test/#qa');ev=page.evaluate
    ev('groups=>sessionStorage.groups=JSON.stringify(groups)',groups)
    cdp=page.context.new_cdp_session(page)
    mount()
def mount():
    page.add_script_tag(content=bundle)
    page.wait_for_function('window.read35 && read35().boxes.some(a=>a.drag40 || a.title==="Reservi")',timeout=20000)
    page.wait_for_timeout(250)
def xy(title):
    pos=ev('t=>read35().areas.find(a=>a[0]===t)?.slice(1)',title)
    assert pos,(title,ev('read35().areas.map(a=>a[0])'))
    return pos
def click(title,touch=False):
    (page.touchscreen.tap if touch else page.mouse.click)(*xy(title));page.wait_for_timeout(130)
def slot(side,index):
    return ev('([side,i])=>read35().areas.filter(a=>a[0].startsWith(side+" · "))[i]?.slice(1)',[side,index])
def change():
    rev=ev('read35().g.rev');return rev
def verify(rev):
    page.wait_for_timeout(180)
    assert change()==rev+1,(rev,change(),ev('[read35().error,read35().ledger42.slice(0,2),read35().menu,read35().boxes.filter(a=>a.drag40).map(a=>a.title)]'))
def drag(src,dst,touch=False,ok=True):
    rev=change();x,y=src;X,Y=dst
    def send(kind,x,y):cdp.send('Input.dispatchTouchEvent',{'type':'touch'+kind,'touchPoints':[] if kind=='End' else [{'x':x,'y':y}]})
    if touch:send('Start',x,y)
    else:page.mouse.move(x,y);page.wait_for_timeout(160);page.mouse.down()
    for i in range(1,6):
        a=x+(X-x)*i/5;b=y+(Y-y)*i/5
        if touch:send('Move',a,b)
        else:page.mouse.move(a,b)
    assert ev('read35().drag40'),(src,dst)
    if touch:send('End',X,Y)
    else:page.mouse.up()
    if ok:verify(rev)
    else:page.wait_for_timeout(130);assert change()==rev
    assert not ev('read35().drag40')

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    errors=[];print('Chrome',browser.version)
    game([[[24,3],[0]],[[24],[25]]])
    shot('table')
    drag(slot('Linna',0),slot('Retki',0))
    assert ev('read35().g.troops42[24]===4')
    drag(slot('Retki',0),slot('Linna',6))
    assert ev('read35().g.posts42[0].troops42[24]===4')
    assert ev('read35().boxes.filter(a=>a.drag40?.from===0&&a.drag40.id===24)[0].drag40.i===6')
    print('Mouse: merge and return to #7 passed')
    drag(slot('Retki',1),slot('Linna',6))
    assert ev('read35().g.posts42[0].troops42[25]===1 && read35().g.troops42[24]===4')
    page.set_viewport_size(dict(width=390,height=844));page.wait_for_timeout(250)
    drag(slot('Retki',1),slot('Linna',4),True)
    assert ev('read35().g.posts42[0].troops42[24]===1 && read35().g.troops42[24]===3')
    shot('mobile')
    drag(xy('Tiedot · Jousimies'),slot('Retki',6),True)
    assert ev('read35().g.troops42[25]===1')
    print('Last group swap, portrait touch split and quantity drag passed')
    page.close()
    game([[],[],[[24,2]]])
    click('Reservi');drag(xy('Reservi · Keihäsmies · 2'),slot('Linna',0))
    drag(xy('Reservi · Keihäsmies · 1'),slot('Retki',0))
    drag(slot('Linna',0),slot('Retki',0),ok=False)
    shot('last')
    drag(slot('Linna',0),slot('Linna',6))
    drag(slot('Retki',0),slot('Retki',6))
    page.reload();mount()
    assert ev('read35().g.posts42[0].slots45[6]===24 && read35().g.posts42[0].scoutSlots45[6]===24')
    print('Two initial identical recruits, illegal merge refusal and both gaps preserved on reload')
    click('Kasarmi');shot('barracks');click('Lähtöpaikat');shot('preview')
    click('Heksa 7');rev=change();click('Heksa 4');verify(rev)
    assert ev('read35().g.posts42[0].slots45[3]===24')
    click('Retki');page.set_viewport_size(dict(width=390,height=844));page.wait_for_timeout(240)
    click('Heksa 7',True);shot('preview-mobile');rev=change();click('Heksa 3',True);verify(rev)
    assert ev('read35().g.posts42[0].scoutSlots45[2]===24')
    click('Takaisin');assert ev('read35().menu.tab==="cards"')
    page.keyboard.press('Escape');page.wait_for_timeout(120)
    click('Lähtöpaikat · Retki',True);assert ev('read35().menu.key===1')
    print('Kasarmi, both interactive previews, touch, back, fan header passed')
    page.close()
    game([[[i] for i in [0,1,2,3,4,5,6]],[[i] for i in [24,25,26,27,28,29,7]]])
    # Freeze an off-centre grab, compare the real draw transform across the centre line.
    ev("""()=>{const c=document.querySelector('#hud').getContext('2d'),draw=c.drawImage;
      c.drawImage=function(...args){
        if(Math.abs(this.globalAlpha-.88)<.001 && args.length===5){
          const {a,b,e,f}=this.getTransform();window.ghost45=[e,f,args[3],Math.atan2(b,a)]
        }
        return draw.apply(this,args)
      }}""")
    rev=change();x,y=map(round,slot('Linna',3));x+=4;y-=15
    page.mouse.move(x,y);page.wait_for_timeout(240)
    p=ev('read35().boxes.find(a=>a.drag40?.from===0&&a.drag40.i===3).drag40.print')
    page.mouse.down()
    for X,Y in [(698,590),(872,605)]:
        page.mouse.move(X,Y,steps=4);page.wait_for_timeout(130)
        seen=ev('ghost45');want=[p['x']+X-x,p['y']+Y-y,p['w'],p['angle']]
        assert all(abs(a-b)<.1 for a,b in zip(seen,want)),(seen,want)
    shot('drag');page.keyboard.press('Escape');page.mouse.up();assert change()==rev
    print('Off-centre grab, actual print transform and Escape passed')
    shot('full');drag(slot('Linna',3),slot('Retki',3));drag(slot('Retki',3),slot('Linna',3))
    click('Lähtöpaikat · Linna');shot('full-preview');click('Retki');shot('full-scout')
    for w,h in [(390,844),(844,390),(2560,1080)]:
        page.set_viewport_size(dict(width=w,height=h));shot('full-scout-'+str(w))
    print('7 + 7, full-row exchange and preview sizes passed')
    browser.close();assert not errors,errors
