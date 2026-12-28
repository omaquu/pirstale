"""Run from the root with uv run --offline --no-project --with playwright python tests/katko43/city46-browser.py [screenshot-dir].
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
    import {create46 as seedCity} from './realm42.mjs';
    import {heroTag47} from './city47.mjs';
    import {commanderCards} from './cardprint.mjs';
    if(sessionStorage.twins){
      leaders[0]={...leaders[1],instance:'hero-Aa-0000'};
      leaders[1]={...leaders[1],instance:'hero-BB-0000'};
      commanderCards[0]=commanderCards[1];
      window.tags=[0,1].map(i=>heroTag47(null,i));
    }
    import {prefer40} from './plant.mjs';
    window.seed45=now=>{
      const groups=JSON.parse(sessionStorage.groups);
      const g=sessionStorage.classic?create43(now,731):seedCity(now,731);
      if(sessionStorage.twins)g.heroIds42=leaders.map(h=>h.instance);
      g.rev=1;g.ap=5; // a spent day, below both commanders' movement caps
      if(groups[0].length===7){
        g.strategy46.started=now-604800000;
        g.plots={...prefer40};g.walls=1;
        Object.assign(g.level,{castle:4,dock:3,smelt:3,forge:4,grove:2,cook:3,brew:2});
        Object.assign(g.towers,{flame:3,rune:2,frost:3});
      }
      for(const row of leaders)row.art42=row.name.toLowerCase();
      for(const [j,units] of groups.entries())for(const [id,n=1] of units){
        g.ready[id]+=n;g.bag[id]=g.strategy46?1:g.ready[id]+1;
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
    if p.hostname!='city.test':return route.abort()
    if p.path=='/':return route.fulfill(content_type='text/html',body=html)
    file=(root/p.path[1:]).resolve()
    if not file.is_relative_to(root) or not file.is_file():return route.abort()
    route.fulfill(path=file)

def shot(name):
    page.wait_for_timeout(240)
    if len(sys.argv)>1:page.screenshot(path=str(Path(sys.argv[1])/('city46-'+name+'.png')))
def game(groups,w=1440,h=900,classic=False,twins=False):
    global page,ev,cdp
    page=browser.new_page(has_touch=True,viewport={'width':w,'height':h})
    page.on('pageerror',lambda exc:(errors.append(str(exc)),print(exc)))
    page.route('**/*',local)
    page.goto('http://city.test/#qa');ev=page.evaluate
    ev('groups=>sessionStorage.groups=JSON.stringify(groups)',groups)
    cdp=page.context.new_cdp_session(page)
    if twins:
        ev("""()=>{
          sessionStorage.twins=1;
          const ctx=document.querySelector('#hud').getContext('2d');
          for(const method of ['drawImage','fillText','clearRect']){
            const invoke=ctx[method].bind(ctx);
            ctx[method]=(...args)=>{
              if(method==='clearRect')window.frame47={prints:[],labels:[]};
              if(method==='drawImage' && args.length===5 && args[0].width*720===args[0].height*512)
                { const [,x,y,w,h]=args,t=ctx.getTransform();
                  const p=t.transformPoint({x:x+w/2,y:y+h/2});
                  frame47.prints.push([p.x-w/2,p.y-h/2,w,h,t.b]); }
              if(method==='fillText')frame47.labels.push(String(args[0]));
              return invoke(...args);
            };
          }
        }""")
    if classic:ev('sessionStorage.classic=1')
    mount()
def mount():
    page.add_script_tag(content=bundle)
    page.wait_for_function('window.read35 && read35().boxes.some(a=>a.drag40 || a.title==="Reservi")',timeout=60000)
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
    # Embedded canvas: real pointer routing in the game, only the parent edit
    # switch is isolated here. hub46 covers the actual PlayerHub toggle.
    page=browser.new_page(has_touch=True,viewport={'width':1440,'height':900})
    page.on('pageerror',lambda exc:errors.append(str(exc)))
    page.route('**/*',local);page.goto('http://city.test/')
    page.evaluate("sessionStorage.groups='[[[0]],[[24]],[[1,2]]]' ")
    page.set_content('<iframe style="position:fixed;inset:0;width:100%;height:100%;border:0" src="/#qa" data-layout-edit="1"></iframe>')
    frame=page.frames[1];frame.add_script_tag(content=bundle);ev=frame.evaluate
    frame.wait_for_function('window.read35 && read35().editing53 && read35().layout53.some(p=>p.key==="deck")',timeout=20000)
    cdp=page.context.new_cdp_session(page)
    def move_panel(key,x,y,dx,dy):
        rev=change()
        for kind,n in [('Start',0),('Move',.5),('Move',1),('End',1)]:
            cdp.send('Input.dispatchTouchEvent',{'type':'touch'+kind,'touchPoints':[] if kind=='End' else [{'x':x+dx*n,'y':y+dy*n}]})
        page.wait_for_timeout(300)
        panel=ev('k=>read35().layout53.find(a=>a.key===k)',key)
        assert abs(panel['dx']-dx)<=1 and abs(panel['dy']-dy)<=1,(panel,dx,dy)
        assert change()==rev and not ev('read35().menu||read35().drag40||read35().map'),errors
    move_panel('cityNav',*xy('Retkikartta'),220,-280)
    move_panel('deck',*slot('Retki',0),0,-83)
    move_panel('tools',*xy('Muurit'),-500,-340)
    shot('layout-touch')
    page.locator('iframe').evaluate("el=>el.removeAttribute('data-layout-edit')")
    frame.wait_for_function('!read35().editing53');shot('layout-play')
    drag(slot('Retki',0),slot('Linna',0),True);drag(slot('Linna',0),slot('Retki',0))
    click('Muurit',True);assert ev('!!read35().menu'),errors
    page.close();print('Embedded UI: touch move, mouse/touch deployment and moved tools OK')
    game([[[0]],[[24]],[[1,2]]],twins=True)
    def twin_test():
        prints=ev('frame47.prints');labels=ev('frame47.labels')
        assert len(prints)==2 and all(w>=145 for x,y,w,h,angle in prints) and prints[0][4]<0<prints[1][4],prints
        assert all(tag in labels for tag in ev('tags')) and len(set(ev('tags')))==2,labels
        assert 'Reservi ↑' in labels and 'Loki' in labels
        assert not any('Kutista' in text or 'Tapahtumaloki' in text for text in labels)
        assert len(ev('read35().areas.filter(a=>a[0]==="Sara")'))==2
        for i,key in enumerate(['guard','scout']):
            x,y,w,h,_=prints[i]
            page.touchscreen.tap(x+w/2,y+h/2);page.wait_for_timeout(200)
            assert ev('read35().menu.tab==="heroSeat43" && read35().menu.key')==key
            page.keyboard.press('Escape');page.wait_for_timeout(180)
    shot('twins');twin_test()
    page.mouse.move(2,120);page.wait_for_timeout(250)
    a,b=ev('frame47.prints')[:2]
    page.touchscreen.tap((a[0]+b[0]+a[2])/2,a[1]+a[3]*.4);page.wait_for_timeout(180)
    assert ev('read35().menu.key')=='scout'
    page.keyboard.press('Escape');page.wait_for_timeout(200)
    page.touchscreen.tap(a[0]+a[2]*.28,a[1]+a[3]*.11);page.wait_for_timeout(180)
    assert ev('read35().menu.key')=='guard'
    page.keyboard.press('Escape');page.wait_for_timeout(200)
    print('Two full Hero prints, separate physical tags, roles and touch hits OK')
    gate=ev('read35().g.at');assert gate!=ev('read35().g.home')
    # Keep the fixture in the disposable DB as well as the visible snapshot.
    # Periodic sync otherwise silently moves the scout home during a long drag.
    def move_fixture(at):
        ev('''at=>new Promise((resolve,reject)=>{
          const req=indexedDB.open('pirstale:retki:43',1);req.onerror=()=>reject(req.error);
          req.onsuccess=()=>{
            const db=req.result,tx=db.transaction('state','readwrite'),store=tx.objectStore('state'),q=store.get('run');
            q.onsuccess=()=>store.put({...q.result,at},'run');
            tx.onabort=()=>reject(tx.error);
            tx.oncomplete=()=>{db.close();read35().g.at=at;resolve()};
          };
        })''',at)
        page.wait_for_function('at=>read35().g.at===at&&!read35().busy',arg=at)
    def snapshot():
        return ev('''()=>{const {rev,army,ap,leader,at,posts42,troops42,ready,bag}=read35().g;
            return {rev,army,ap,leader,at,posts42,troops42,ready,bag}}''')
    before=snapshot();scout=slot('Retki',0);swap=xy('Vaihda sankareita')
    hero=ev('read35().areas.filter(a=>a[0]==="Sara")[1].slice(1)')
    page.mouse.move(*scout);page.wait_for_timeout(240)
    move_fixture('215,503');shot('away')
    assert len(ev('frame47.prints'))==1 and not ev('read35().hover'),ev('frame47.prints')
    assert not ev('read35().boxes.some(a=>a.drag40?.from===1 || /^Retki · |^Lähtöpaikat · Retki$|^Vaihda sankareita$/.test(a.title))')
    assert ev('read35().areas.filter(a=>a[0]==="Sara").length===1 && !frame47.labels.includes(tags[1]) && frame47.labels.includes(tags[0]) && !frame47.labels.includes("⇄")')
    for pos in [swap,scout,hero]:
        page.mouse.move(*pos);page.wait_for_timeout(170)
        assert not ev('read35().hover') and len(ev('frame47.prints'))==1
        page.touchscreen.tap(*pos);page.wait_for_timeout(120)
        assert not ev('read35().menu || read35().hover || read35().map || read35().reserveOpen43'),(pos,ev('[read35().menu,read35().hover,read35().map,read35().reserveOpen43]'))
    click('Reservi',True)
    reserve=ev('read35().areas.find(a=>a[0].startsWith("Reservi · ")).slice(1)')
    drag(reserve,scout,True,False)
    assert ev('read35().reserveOpen43')
    click('Reservi',True)
    move_fixture(gate);page.wait_for_timeout(220)
    assert snapshot()==before
    assert slot('Retki',0)==scout and xy('Vaihda sankareita')==swap
    move_fixture('215,503');page.wait_for_timeout(210)
    click('Retkellä · Näytä kartalla',True);page.wait_for_timeout(330);assert ev('read35().map')
    print('Remote scout: vacant seat, no swap, stack, drop or stale hover; gate return and separate map link OK')
    page.close()
    game([[[i,3] for i in [0,1,2,3,4,5,6]],[[i] for i in [24,25,26,27,28,29,7]],[[8,2]]])
    shot('full')
    def inspect_hud(touch):
        ev("""()=>{const c=document.querySelector('#hud').getContext('2d');
            const draw=c.drawImage.bind(c),text=c.fillText.bind(c);window.grain=[];window.hints=[];
            c.drawImage=(img,...args)=>{
              if(img.src?.endsWith('/fort42walnut.webp')){
                const [x,y,w,h]=args.slice(-4),p=c.getTransform().transformPoint({x:x+w/2,y:y+h/2});grain.push([p.x,p.y]);
              }return draw(img,...args)};
            c.fillText=(label,...args)=>{if(String(label).includes('Kasarmi T1'))hints.push(label);return text(label,...args)};
        }""")
        before=change();click('Katapultit · Linna 0/2',touch);shot('artillery-'+str(page.viewport_size['width']))
        assert ev('hints.length>0 && !read35().areas.some(a=>a[0].startsWith("Osta"))')
        click('Sulje katapultit',touch);assert before==change()
        for name in ['Tehtäväopas','Retkikartta']:
            assert ev('([x,y])=>grain.some(([a,b])=>Math.abs(a-x)<3&&Math.abs(b-y)<3)',xy(name)),name
    inspect_hud(False)
    assert ev('read35().areas.filter(a=>a[0]==="Päiväkirja").length===1'), 'One calendar, not two'
    assert ev('read35().nav.y>innerHeight*.6'), 'Keep the skyline free by docking navigation on the lower left'
    assert ev('read35().g.strategy46.started<=read35().g.last-604800000')
    assert ev('read35().areas.map(a=>a[0]).filter(t=>t.startsWith("Tietoa · "))')==['Tietoa · '+k for k in ('Kupari','Malmi','Voimakide','Eväs')]
    assert slot('Linna',0)[0]==slot('Retki',0)[0] and slot('Linna',0)[1]<slot('Retki',0)[1], 'Two aligned ranks required'
    page.set_viewport_size(dict(width=320,height=400));shot('short')
    page.touchscreen.tap(*slot('Linna',0));page.wait_for_timeout(200)
    assert not ev('read35().menu'), 'Quantity badge must not steal a touch on the slot centre'
    page.touchscreen.tap(*slot('Linna',0));page.wait_for_timeout(160)
    for w,h in [(390,844),(844,390),(320,568),(2560,1080),(1440,900)]:
        page.set_viewport_size(dict(width=w,height=h));shot(str(w))
        assert len(ev('read35().boxes.filter(b=>/^(Linna|Retki) · /.test(b.title))'))==14
    page.mouse.move(*slot('Linna',3));shot('hover')
    page.mouse.down();page.mouse.move(*slot('Retki',4),steps=5);shot('drag');page.keyboard.press('Escape');page.mouse.up()
    assert change()==1
    drag(slot('Linna',0),slot('Retki',6));assert ev('read35().g.troops42[0]===3')
    drag(slot('Retki',6),slot('Linna',0));assert ev('read35().g.posts42[0].troops42[0]===3')
    print('Full rows: mouse exchange in both directions and cancel OK')
    def roster():return ev('''()=>{const {leader,army,ap,posts42:[p]}=read35().g;return [leader,army,ap,p.guard,p.army,p.slots45,p.scoutSlots45]}''')
    before=roster()
    for _ in range(2):
        rev=change();click('Vaihda sankareita');verify(rev);page.wait_for_timeout(520)
    assert roster()==before,(before,roster())
    for label,key in [('Kupari','gold'),('Malmi','ore'),('Voimakide','crystal'),('Eväs','food')]:
        click('Tietoa · '+label)
        assert ev('read35().menu.tab==="resources42" && read35().menu.key')==key
        page.keyboard.press('Escape');page.wait_for_timeout(180)
    print('Two swaps, AP, all four resource links OK')
    page.set_viewport_size(dict(width=390,height=844));page.wait_for_timeout(300)
    drag(slot('Linna',6),slot('Retki',0),True);assert ev('read35().g.troops42[6]===3')
    drag(xy('Tiedot · Usvakettu'),slot('Linna',6),True);assert ev('read35().g.posts42[0].troops42[6]===3')
    drag(slot('Retki',0),xy('Reservi'),True);assert ev('!read35().g.troops42[24]')
    click('Reservi',True);shot('reserve');drag(xy('Reservi · Keihäsmies · 1'),slot('Retki',0),True)
    assert ev('read35().g.troops42[24]===1')
    click('Reservi',True);assert not ev('read35().areas.some(a=>a[0]==="Pienennä")')
    click('Retkiloki',True);shot('log');assert ev('read35().log')
    click('Pienennä loki',True);assert not ev('read35().log')
    print('Portrait: touch exchange, badge, reserve and compact log OK')
    page.set_viewport_size(dict(width=844,height=390));page.wait_for_timeout(300)
    drag(slot('Linna',0),slot('Linna',5),True);assert ev('read35().g.posts42[0].slots45[5]===0')
    page.reload();mount();assert ev('read35().g.posts42[0].slots45[5]===0')
    click('Lähtöpaikat · Linna',True);assert ev('read35().menu.tab==="position45" && read35().menu.key===0')
    page.keyboard.press('Escape');page.wait_for_timeout(200)
    click('Muurit',True);assert ev('read35().menu.tab==="walls"')
    page.keyboard.press('Escape');page.wait_for_timeout(200)
    click('Värvää',True);assert ev('read35().menu.tab==="train41"')
    print('Landscape: touch reorder, reload, formation and recruitment links OK')
    page.close()
    game([[],[],[[24,2]]],390,844);shot('empty');inspect_hud(True)
    click('Reservi',True);click('Reservi · Keihäsmies · 2',True);click('Valitse määrä',True)
    page.touchscreen.tap(*slot('Linna',6));page.wait_for_timeout(180)
    click('−',True);click('Siirrä',True)
    drag(xy('Reservi · Keihäsmies · 1'),slot('Retki',0),True)
    drag(slot('Linna',6),slot('Retki',0),True,False)
    print('Training stock: first two stacks and rejected singleton merge OK')
    page.close();game([[[0]],[[1]]],classic=True)
    assert len(ev('read35().areas.filter(a=>a[0].startsWith("Tietoa · "))'))==9
    assert slot('Linna',0)[0]!=slot('Retki',0)[0]
    drag(slot('Retki',0),slot('Retki',6));shot('classic')
    click('Pienennä',True);assert ev('read35().fold40')
    click('Avaa kokoonpano',True);assert not ev('read35().fold40')
    print('Classic mode fans, nine goods, reorder and fold OK')
    browser.close();assert not errors,errors
