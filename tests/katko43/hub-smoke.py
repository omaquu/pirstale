"""Run from the repository root after a VITE_BASE=/ build. Disposable loopback only."""
import re,base64, json, os, time, sqlite3, uuid, hmac, hashlib, secrets, tempfile, subprocess, threading, functools
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from urllib.request import urlopen,Request
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
    def copyfile(self,*args):
        try: super().copyfile(*args)
        except (BrokenPipeError,ConnectionAbortedError,ConnectionResetError):pass
base='http://127.0.0.1:19044';api='http://127.0.0.1:19043'
shots=Path(os.environ.get('KATKO_QA_DIR','dist'))
def enc(s):return base64.urlsafe_b64encode(s).decode().rstrip('=')
with tempfile.TemporaryDirectory() as tmp:
    db=Path(tmp)/'qa.sqlite';con=sqlite3.connect(db)
    for path in sorted(Path('migrations').glob('*.sql')):con.executescript(path.read_text(encoding='utf8'))
    key=secrets.token_hex(32);owner=str(uuid.uuid4());now=int(time.time()*1000)
    data={'profileId':owner,'name':'Koe','exp':now+240000,'provider':'local'}
    raw=enc(json.dumps(data).encode()); data['token']=raw+'.'+enc(hmac.new(key.encode(),raw.encode(),hashlib.sha256).digest())
    con.execute('insert into profiles values(?,?,?)',(owner,json.dumps({'gold':500,'personalChests':3,'heroPackInventory':{'usvavala':4}}),now));con.commit();con.close()
    env={k:v for k,v in os.environ.items() if k.upper() in ('SYSTEMROOT','TEMP','TMP','PATH','WINDIR','USERPROFILE')}
    admin=secrets.token_hex(32)
    server=subprocess.Popen(['node','server/hosted-api.mjs'],env=dict(env,PIRSTALE_SQLITE_PATH=str(db),PORT='19043',PLAYER_SESSION_SECRET=key,PIRSTALE_ALLOWED_ORIGINS=base,PIRSTALE_KATKO43='1',PIRSTALE_ADMIN_TOKEN=admin),stdout=subprocess.PIPE)
    class Static(ThreadingHTTPServer):
        request_queue_size=128
    static=Static(('127.0.0.1',19044),functools.partial(Quiet,directory='dist'));threading.Thread(target=static.serve_forever,daemon=True).start()
    try:
        assert b'127.0.0.1:19043' in server.stdout.readline()
        threading.Thread(target=lambda: server.stdout.read(),daemon=True).start()
        assert json.load(urlopen(api+'/api/katko43/status'))['enabled']
        def post(query,**args):
            req=Request(api+'/api/workshop/table?'+query,json.dumps(args).encode(),{'Authorization':'Player '+data['token'],'Content-Type':'application/json'})
            return json.load(urlopen(req))
        def add():post('character=1',profile=owner,action=str(uuid.uuid4()),packId='usvavala')
        add()
        with sync_playwright() as pw:
            b=pw.chromium.launch(channel='chrome',headless=True);q=b.new_page(viewport={'width':1440,'height':900});errors=[];issues=[]
            q.add_init_script("""{const orig=Image.prototype.decode;Image.prototype.decode=function(){const t=Error().stack;return orig.call(this).catch(e=>{console.warn('DECODE',this.src.slice(0,120),t.slice(0,360));throw e})}}""")
            q.on('console',lambda m:print(m.text[:510]) if m.text.startswith('DECODE') else None)
            if os.environ.get('KATKO_QA_BUILD')=='1':
                from build45 import watch_portrait, check_buildings
                watch_portrait(q)
            q.on('pageerror' ,lambda e: errors.append(str(e)[:180]+str(e.stack)[:170]))
            q.on('response',lambda r:issues.append((r.status,r.url.split('?')[0][-80:])) if r.status>=400 else None)
            # A release bundle pins its API base. Forward only those requests to
            # our real disposable server; the test must never write to HP705.
            def local(route):
                url=route.request.url
                prefix='https://pirstale-api.omaquu.com/'
                if not url.startswith(prefix+'api/'):return route.abort()
                r=route.fetch(url=api+'/'+url[len(prefix):],max_redirects=0,timeout=14000)
                route.fulfill(response=r)
            q.route(re.compile(r'^https?://(?!127\.0\.0\.1:1904[34]/)'),local)
            q.on('requestfailed',lambda r:print('FAILED',r.url.split('?')[0][-50:],r.failure) if 'ABORTED' not in str(r.failure) else None)
            q.add_init_script('if (top===self) {sessionStorage.setItem("pirstale.account.session", JSON.stringify('+json.dumps(data)+'));sessionStorage.setItem("pirstale.api.override",'+json.dumps(api)+')}')
            q.add_init_script("if (location.pathname==='/katko43/index.html')history.replaceState(null,'','#qa')")
            def enter():
                f=q.locator('iframe[title="Kätkö 0.43"]');f.wait_for(timeout=20000);frame=f.element_handle().content_frame();q.wait_for_timeout(600)
                frame.wait_for_function('()=>window.read35&&read35().areas.length&&!read35().busy',timeout=20000)
                rev=q.evaluate('document.querySelector(\'meta[name=pirstale-build]\')?.content')
                if rev:
                    assert frame.url.endswith(f'?v={rev}#qa'),frame.url
                    assert frame.evaluate('v=>[...document.scripts].filter(s=>s.src.endsWith("?v="+v)).length',rev)==2
                host=f.bounding_box()
                for selector in ('.v2-nav-btn[aria-pressed=true]', '.v2-util-btn:has-text("Peliwiki")','button[aria-label="Asetukset"]'):
                    button=q.locator(selector).first
                    b=button.bounding_box(); assert b['y']+b['height']<=host['y']+1,(b,host)
                    assert button.evaluate('(b)=>{let r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}'),selector
                return frame
            def frame_click(x,y):
                box=frame.frame_element().bounding_box()
                q.mouse.click(box['x']+x,box['y']+y)
            def labels():return frame.evaluate('read35().areas.map(a=>a[0])')
            def click(name):
                z=frame.evaluate('n=>read35().areas.find(a=>a[0]===n)||read35().areas.find(a=>a[0].startsWith(n))',name);assert z,(name,labels());frame_click(*z[1:]);q.wait_for_timeout(300);frame.wait_for_function('!read35().busy');assert not frame.evaluate('read35().error'),frame.evaluate('read35().error')
            try:
                q.emulate_media(reduced_motion='no-preference')
                q.goto(base+'/play/#battle',wait_until='domcontentloaded')
                dock=q.locator('.v2-dock-btn[title*=henkilökohtaista]').first
                dock.wait_for(timeout=10000)
                with q.expect_response(lambda r:'open_personal_chests' in r.url and r.request.method=='POST') as ans:
                    dock.press('Enter',timeout=5500)
                receipt=ans.value.json();assert receipt['ok'] and receipt['count']==3
                stage=q.locator('.v2-chest-drop-stage.is-open');stage.wait_for(timeout=7000)
                assert not q.locator('.v2-chest-loot-item').first.is_visible()
                q.screenshot(path=str(shots/'chest43-open.jpg'))
                q.locator('.v2-chest-loot-reveal[data-revealed=true]').wait_for(timeout=4000)
                flights=q.locator('.v2-chest-loot-item').evaluate_all('els=>els.map(e=>{const a=e.getAnimations()[0];if(!a)return null; a.pause();a.currentTime=0;const r=e.firstElementChild.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})')
                origin=stage.bounding_box(); print('Flight origins:',flights,'Chest:',origin)
                assert len(flights)==3 and all(f and abs(f[0]-origin['x']-origin['width']/2)<2 and abs(f[1]-origin['y']-origin['height']*.56)<2 for f in flights)
                q.locator('.v2-chest-loot-item').evaluate_all('els=>els.forEach((e,i)=>{e.getAnimations()[0].currentTime=660})')
                q.screenshot(path=str(shots/'chest43-flight.jpg'))
                q.locator('.v2-chest-loot-item').evaluate_all('els=>els.forEach(e=>e.getAnimations()[0].finish())')
                q.wait_for_timeout(1450)
                assert q.locator('.v2-chest-loot-item strong').all_text_contents()==[i['label'] for i in receipt['items']]
                for w,h in [(1440,900),(390,844),(844,390)]:
                    q.set_viewport_size(dict(width=w,height=h));q.wait_for_timeout(300)
                    q.screenshot(path=str(shots/f'chest43-{w}.jpg'))
                    assert q.locator('.v2-chest-loot-item, .v2-chest-loot-reveal button').evaluate_all('els=>els.every(e=>{const r=e.getBoundingClientRect();return r.x>=0&&r.right<=innerWidth+1&&r.y>=0&&r.bottom<=innerHeight+1})'),(w,h)
                q.set_viewport_size(dict(width=1440,height=900))
                q.locator('.v2-chest-loot-reveal').get_by_text('Sulje',exact=True).click(timeout=4000)
                print('Chest 3/3 real items, flight and mobile: PASS')
                q.goto(base+'/play/#hideout',wait_until='domcontentloaded');frame=enter();assert 'Mirellan kauppaan' in labels(),labels();print('Needs second free Hero: PASS')
                assert not set(labels()).intersection({'Taistelu','Varasto','Korttipaja','Päivitä'}),labels()
                add();add()
                frame.wait_for_function("read35().areas.some(a=>a[0]==='Valitse kaksi sankaria')",timeout=12000)
                for w,h in [(3360,1440),(1280,720),(390,844),(844,390),(1440,900)]:
                    q.set_viewport_size(dict(width=w,height=h));q.wait_for_timeout(300)
                    boxes=frame.evaluate('read35().boxes');cta=next(a for a in boxes if a['title']=='Valitse kaksi sankaria')
                    assert cta['w']>=min(360,w-32) and cta['h']>=(44 if h<450 else 56),cta
                    assert frame.evaluate('read35().boxes.every(a=>a.y>=0&&a.x>=0&&a.x+a.w<=innerWidth+1&&a.y+a.h<=innerHeight+1)'),boxes
                    assert max(a['y']+a['h'] for a in boxes if a['title'].startswith('Hero ·'))<cta['y'],boxes
                    q.screenshot(path=str(shots/f'enlist44-{w}.jpg'))
                heroes=[n for n in labels() if n.startswith('Hero ·')];assert len(heroes)==3,labels()
                click(heroes[0]);click(heroes[2]);click('Vahvista');frame.wait_for_function('read35().g && read35().menu');print('Hero & tutorial',frame.evaluate('read35().seats42'))
                assert frame.evaluate('!read35().g.bag.some(Boolean) && !read35().g.ready.some(Boolean) && !read35().g.packs && !read35().g.soldierPacks')
                if os.environ.get('KATKO_QA_BUILD')=='1':
                    check_buildings(q,frame,click,labels,shots)
                q.evaluate("location.hash='shop'")
                soldier=q.locator('article[aria-label="Soldier-pakka"] button')
                beast=q.locator('article[aria-label="Beast-pakka"] button')
                soldier.wait_for(timeout=15000)
                q.wait_for_function('document.querySelectorAll("article[aria-label$=pakka] button:enabled").length===2',timeout=12000)
                q.wait_for_timeout(1200);q.screenshot(path=str(shots/'mirella43-shelf.jpg'))
                with q.expect_response(lambda r:'katko43=1' in r.url and r.request.method=='POST' and r.request.post_data_json.get('op')=='packShop') as result:
                    soldier.click(timeout=5500)
                assert result.value.ok, result.value.status
                q.wait_for_timeout(650);assert beast.is_disabled() and soldier.is_disabled()
                order=result.value.json()
                q.evaluate("location.hash='hideout'");frame=enter();assert 'Avaa Kylä' in labels()
                assert order['packs']['Soldier']==1 and order['g']['chronicle']['done']['pack']
                q.screenshot(path=str(shots/'hub43-guide.jpg'));click('Avaa Kylä');click('Päivitä')
                assert frame.evaluate('read35().g.chronicle.done.castle && read35().g.level.castle===1 && read35().g.construction[0].to===2')
                for _ in range(3):
                    if frame.evaluate('!!read35().menu'):q.keyboard.press('Escape');q.wait_for_timeout(130)
                click('Tehtäväopas');click('Lunasta palkinto');assert frame.evaluate('read35().g.chronicle.next===1');q.keyboard.press('Escape');q.wait_for_timeout(300)
                click('Retkikartta');frame.wait_for_function('!!read35().stats',timeout=12000);q.wait_for_timeout(1800);q.screenshot(path=str(shots/'hub43-map.jpg'));print('Castle timer, reward & map: PASS');click('Kaupunki');click('Kasarmi');click('Pakkakammio');click('Avaa Soldier');q.locator('dialog.pack-dialog[open]').wait_for(timeout=7500);q.wait_for_timeout(1800);q.screenshot(path=str(shots/'hub43-open.jpg'));print('Main pack animation: PASS')
                q.reload(wait_until='domcontentloaded');frame=enter();assert frame.evaluate('read35().g.chronicle.next===1 && read35().g.construction[0].to===2');q.keyboard.press('Escape');q.wait_for_timeout(250);q.locator('.v2-nav-btn').filter(has_text='Taistelu').click();q.wait_for_function("location.hash==='#battle' && !document.querySelector('iframe[title=\"Kätkö 0.43\"]')");print('Reload & return: PASS')
                q.evaluate("location.hash='inventory'");q.get_by_text('Joukot · Bossiraidi',exact=True).first.click(timeout=12000);q.locator('.unit-roster43 section button').first.click(timeout=5000);q.screenshot(path=str(shots/'hub43-vault.jpg'));print('Unit roster: PASS')
                chosen=q.locator('.unit-roster43 section button').first.inner_text().split(' · ')[0].strip()
                q.locator('.unit-roster43 footer').get_by_text('Lähetä Kätköön').click();frame=enter()
                assert frame.evaluate('read35().menu?.tab')=='train41' and any(chosen in a for a in labels()), (chosen,labels())
                q.screenshot(path=str(shots/'vault43-book.jpg'));click('×');q.wait_for_timeout(300)
                original=frame.evaluate('read35().seats42[0]');click('Vaihda sankareita');q.wait_for_timeout(500)
                swapped=frame.evaluate('read35().seats42[0]');assert original['guard']==swapped['scout'] and original['scout']==swapped['guard']
                q.locator('.v2-nav-btn').filter(has_text='Taistelu').click();q.wait_for_function("location.hash==='#battle' && !document.querySelector('iframe[title=\"Kätkö 0.43\"]')")
                q.evaluate("location.hash='inventory'");q.get_by_text('Joukot · Bossiraidi',exact=True).first.wait_for(timeout=12000)
                q.get_by_role('tab',name=re.compile('Hahmokortit')).first.click(timeout=5500)
                q.locator('.v2-vault-all-face').first.click(timeout=6500)
                q.get_by_text('Lähetä Kätköön',exact=True).filter(visible=True).first.click(timeout=5000);frame=enter()
                assert frame.evaluate('read35().menu?.tab')=='vaultHero43',labels()
                assert frame.evaluate('read35().seats42[0]')==swapped
                click('Linna · ');click('Aseta puolustajaksi');assert frame.evaluate('read35().seats42[0].guard')!=swapped['guard']
                print('Vault → exact unit, direct swap, Hero → assignment PASS')
                from campaign44 import training_reset
                siege=os.environ.get('KATKO_QA_SIEGE')=='1'
                frame=training_reset(q,db,owner,post,enter,shots,siege)
                if siege:
                    assert not errors and not issues,(errors,issues)
                    raise SystemExit(0)
                q.locator('.v2-nav-btn').filter(has_text='Taistelu').click();q.wait_for_function("location.hash==='#battle' && !document.querySelector('iframe[title=\"Kätkö 0.43\"]')");q.evaluate("location.hash='inventory'")
                q.get_by_text('Joukot · Bossiraidi',exact=True).first.click(timeout=12000);q.locator('.unit-roster43 section button').first.click(timeout=5000)
                launch=Request(api+'/api/workshop/table?admin=1',json.dumps({'action':'open_raid','bossId':'kalma'}).encode(),{'X-Pirstale-Admin':admin,'Content-Type':'application/json'})
                assert urlopen(launch).status==200
                with q.expect_response(lambda r:'katko43=1' in r.url and r.request.method=='POST' and r.request.post_data_json.get('op')=='unitJoin',timeout=10000) as receipt:
                    q.locator('.unit-roster43 footer button').filter(has_text='Lähetä raidiin').click()
                joined=receipt.value.json();assert receipt.value.ok,joined.get('error')
                mine=next(s for s in joined['round']['slots'] if s['id']==joined['ownSlotId'])
                assert 24<=mine['draft']['hero']['katkoUnit']<30
                q.wait_for_function("location.hash==='#battle' && !document.querySelector('iframe[title=\"Kätkö 0.43\"]')");print('Soldier raid seat: PASS')
                r=post('katko43=1',op='account',args={})
                q.evaluate("location.hash='binder'")
                for name,n in [('Beast',24),('Soldier',6)]:
                    tab=q.get_by_role('tab',name=re.compile(name)).first
                    tab.click(timeout=12000)
                    q.wait_for_function('(n)=>document.querySelectorAll(".unit-album-face").length===n && !document.querySelector(".v2-binder-flip-overlay")',arg=n,timeout=8000)
                    q.wait_for_timeout(350);q.screenshot(path=str(shots/f'binder43-{name}.jpg'))
                    found=q.locator('.v2-binder-pocket.is-collected .unit-album-face')
                    assert found.count()==(sum(1 for n in r['ownedUnits'] if n) if name=='Soldier' else 0)
                    if name=='Beast':
                        field=q.locator('.v2-binder-filters input');field.fill('Sinikello');assert q.locator('.unit-album-face').count()==1;field.fill('')
                    else:
                        found.first.click(timeout=4500);d=q.locator('.unit-album-detail[open]');d.wait_for(timeout=3000);assert 'Omistat' in d.inner_text();q.screenshot(path=str(shots/'binder43-detail.jpg'));d.get_by_text('Sulje').click()
                print('Mirella → Soldier, daily limit, Beast search, Soldier album & detail PASS')
                q.evaluate("location.hash='wiki/haku?q=sinikello'")
                fox=q.locator('.game-wiki a[href^="#wiki/kortti/katko43-"]').filter(has_text='Sinikello').first
                fox.click(timeout=12000)
                q.locator('.game-wiki a[href="#wiki/pakka/katko43-Beast"]').first.click(timeout=7000)
                fox.click(timeout=7000)
                q.wait_for_function("location.hash.startsWith('#wiki/kortti/katko43-') && document.querySelector('.game-wiki')?.innerText.includes('Kastehelmi')",timeout=7000)
                print('Wiki: Sinikello → Beast → Sinikello: PASS')
                assert not errors and not issues,(errors,issues)
            finally:
                print('Errors',errors[:4],issues[:6]);q.screenshot(path=str(shots/'hub43-last.jpg'));q.goto('about:blank');q.unroute_all(behavior='wait');b.close()
    finally:
        server.terminate();server.wait(timeout=15);static.shutdown();static.server_close()
