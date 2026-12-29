"""Run from the repository root after a VITE_BASE=/ build. Disposable loopback only."""
import re,base64, json, os, time, sqlite3, uuid, hmac, hashlib, secrets, tempfile, subprocess, threading, functools
from pathlib import Path
from contextlib import closing, ExitStack
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from urllib.request import urlopen,Request
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
    def copyfile(self,*args):
        try: super().copyfile(*args)
        except (BrokenPipeError,ConnectionAbortedError,ConnectionResetError):pass
base='http://127.0.0.1:19374';api='http://127.0.0.1:19373'
shots=Path(os.environ.get('KATKO_QA_DIR',str(Path(tempfile.gettempdir())/'pirstale-request-qa')))
shots.mkdir(parents=True,exist_ok=True)
def enc(s):return base64.urlsafe_b64encode(s).decode().rstrip('=')
def stop_api(server):
    server.terminate()
    try: server.wait(timeout=15)
    except subprocess.TimeoutExpired:
        server.kill()
        server.wait()
with tempfile.TemporaryDirectory() as tmp:
    db=Path(tmp)/'qa.sqlite'
    key=secrets.token_hex(32);owner=str(uuid.uuid4());now=int(time.time()*1000)
    data={'profileId':owner,'name':'Koe','exp':now+240000,'provider':'local'}
    raw=enc(json.dumps(data).encode()); data['token']=raw+'.'+enc(hmac.new(key.encode(),raw.encode(),hashlib.sha256).digest())
    with closing(sqlite3.connect(db)) as con, con:
        for path in sorted(Path('migrations').glob('*.sql')):con.executescript(path.read_text(encoding='utf8'))
        con.execute('insert into profiles values(?,?,?)',(owner,json.dumps({'gold':500,'personalChests':3,'heroPackInventory':{'usvavala':4}}),now))
    env={k:v for k,v in os.environ.items() if k.upper() in ('SYSTEMROOT','TEMP','TMP','PATH','WINDIR','USERPROFILE')}
    admin=secrets.token_hex(32)
    class Static(ThreadingHTTPServer):
        request_queue_size=128
    with Static(('127.0.0.1',19374),functools.partial(Quiet,directory='dist')) as static, ExitStack() as cleanup:
        worker=threading.Thread(target=static.serve_forever,daemon=True)
        worker.start()
        cleanup.callback(worker.join)
        cleanup.callback(static.shutdown)
        server=subprocess.Popen(['node','server/hosted-api.mjs'],env=dict(env,PIRSTALE_SQLITE_PATH=str(db),PORT='19373',PLAYER_SESSION_SECRET=key,PIRSTALE_ALLOWED_ORIGINS=base,PIRSTALE_KATKO43='1',PIRSTALE_ADMIN_TOKEN=admin),stdout=subprocess.PIPE)
        cleanup.callback(server.stdout.close)
        cleanup.callback(stop_api,server)
        assert b'127.0.0.1:19373' in server.stdout.readline()
        threading.Thread(target=lambda: server.stdout.read(),daemon=True).start()
        assert json.load(urlopen(api+'/api/katko43/status'))['enabled']
        def post(query,**args):
            req=Request(api+'/api/workshop/table?'+query,json.dumps(args).encode(),{'Authorization':'Player '+data['token'],'Content-Type':'application/json'})
            return json.load(urlopen(req))
        def add():post('character=1',profile=owner,action=str(uuid.uuid4()),packId='usvavala')
        add()
        def stored(player=owner):
            with closing(sqlite3.connect(db)) as con:
                return json.loads(con.execute('SELECT data FROM profiles WHERE id=?',(player,)).fetchone()[0])
        profile=stored();second=str(uuid.uuid4())
        data2=dict(profileId=second,name='Myyjä',exp=now+240000,provider='local')
        raw=enc(json.dumps(data2).encode()); data2['token']=raw+'.'+enc(hmac.new(key.encode(),raw.encode(),hashlib.sha256).digest())
        with closing(sqlite3.connect(db)) as con, con:
            for session in (data,data2):
                account=session['profileId'];hero=str(uuid.uuid4());card=profile['heroes'][0]
                for h in (card['hero'],card['draft']['hero']):h.update(id=hero,name='Vaski',tier=0,upgradeLevel=0)
                card['condition']={'spent':3};profile.update(active=hero,condition=card['condition'],heroes=[card],player=session['name'],gold=500,gearStock={'visor':1,'fieldwork':4,'ax_soot_head':2})
                con.execute('insert or replace into profiles values(?,?,?)',(account,json.dumps(profile),now))
        def local(route):
            url=route.request.url;prefix='https://pirstale-api.omaquu.com/'
            if url.startswith((base+'/',api+'/')):return route.continue_()
            if not url.startswith(prefix+'api/'):return route.abort()
            route.fulfill(response=route.fetch(url=api+'/'+url[len(prefix):],max_redirects=0))
        with sync_playwright() as pw:
            b=pw.chromium.launch(channel='chrome',headless=True);errors=[]
            def player(session,width,height):
                p=b.new_page(viewport={'width':width,'height':height},has_touch=True,service_workers='block')
                p.set_default_timeout(12000);p.route('**/*',local)
                p.on('pageerror',lambda e: errors.append(str(e)[:160]))
                p.add_init_script('if(top===self){sessionStorage.setItem("pirstale.account.session", JSON.stringify('+json.dumps(session)+'));sessionStorage.setItem("pirstale.api.override",'+json.dumps(api)+')}')
                return p
            def board(p):
                p.goto(base+'/play/#market',wait_until='domcontentloaded')
                p.locator('.auction-nav button').filter(has_text='Vaihdot ja ostopyynnöt').click()
                p.locator('.request-board select').first.wait_for()
            def submit(p,btn,query='economy=1'):
                with p.expect_response(lambda r:r.request.method=='POST' and query in r.url) as reply:btn.click()
                assert reply.value.ok,(query,reply.value.status)
            q=player(data,1440,900);seller=player(data2,360,652)
            def snap(p,name):p.screenshot(path=str(shots/(name+'.jpg')),timeout=3000)
            try:
                board(q)
                want=q.locator('.request-board select').first
                want.select_option('gear:fieldwork');q.locator('input[inputmode=decimal]').fill('12,50')
                submit(q,q.get_by_text('Julkaise ostopyyntö',exact=True))
                q.locator('.request-row').wait_for();snap(q,'ostopyynto')
                assert stored()['gold']==487.5
                board(seller)
                give=seller.get_by_label('Luovutettava kortti');give.select_option('gear:fieldwork')
                sell=seller.get_by_text('Myy valittu kortti',exact=True);sell.scroll_into_view_if_needed();snap(seller,'myy')
                assert seller.evaluate('document.documentElement.scrollWidth<=innerWidth')
                submit(seller,sell)
                assert stored(second)['gold']==511.25 and stored()['gearStock']['fieldwork']==5 and stored(second)['gearStock']['fieldwork']==3
                print('Gold order, mobile sale, tax and both inventories OK')
                q.reload(wait_until='domcontentloaded');board(q)
                q.get_by_text('Korttivaihto',exact=True).click();want.select_option('gear:ax_soot_head')
                addCard=q.get_by_label('Lisää kortti tarjoukseen')
                for _ in range(3):addCard.select_option('gear:fieldwork')
                q.locator('.offer-copy button').first.click();assert q.locator('.offer-copy').count()==2
                q.locator('input[inputmode=decimal]').fill('2,50');snap(q,'tarjous')
                publish=q.get_by_text('Julkaise vaihtotarjous',exact=True)
                # Stale stock at submit: send a real over-capacity order to local SQLite.
                def stale(route):
                    if route.request.method!='POST':return route.fallback()
                    payload=route.request.post_data_json
                    payload['cards']*=4
                    route.fallback(post_data=json.dumps(payload))
                q.route('**/*economy=1*',stale)
                with q.expect_response(lambda r:r.request.method=='POST' and 'economy=1' in r.url) as reply:publish.click()
                assert reply.value.status==409
                q.unroute('**/*economy=1*',stale)
                assert q.locator('.offer-copy').count()==2 and q.locator('input[inputmode=decimal]').input_value()=='2,50'
                assert stored()['gold']==487.5 and stored()['gearStock']['fieldwork']==5
                submit(q,publish)
                q.wait_for_function("!document.querySelector('.offer-copy') && document.querySelector('input[inputmode=decimal]')?.value===''")
                assert stored()['gearStock']['fieldwork']==3 and stored()['gold']==485
                seller.reload(wait_until='domcontentloaded');board(seller)
                give.select_option('gear:ax_soot_head');swap=seller.get_by_text('Hyväksy vaihto',exact=True)
                assert '2 ×' in seller.locator('.request-row').inner_text() and '2,25 kultaa' in seller.locator('.request-row').inner_text()
                swap.scroll_into_view_if_needed();snap(seller,'vaihto');submit(seller,swap)
                for account,expected,coins in ((owner,(3,3),485),(second,(5,1),513.5)):
                    p=stored(account);assert (p['gearStock']['fieldwork'],p['gearStock']['ax_soot_head'])==expected and p['gold']==coins
                print('Two cards + gold, both inventories and net settlement OK')
                # Race two independently submitted fills for one listing on actual SQLite.
                from concurrent.futures import ThreadPoolExecutor
                from urllib.error import HTTPError
                post('economy=1',profile=owner,action=str(uuid.uuid4()),kind='request_card',wanted='gear:fieldwork',priceCents=100)
                with closing(sqlite3.connect(db)) as con:
                    listing,=con.execute('SELECT id FROM pack_listings WHERE seller=?',(owner,)).fetchone()
                def fill(_):
                    body=dict(profile=second,kind='fill_request',action=str(uuid.uuid4()),listingId=listing,itemId='fieldwork')
                    req=Request(api+'/api/workshop/table?economy=1',json.dumps(body).encode(),{'Authorization':'Player '+data2['token'],'Content-Type':'application/json'})
                    try:
                        with urlopen(req,timeout=10) as res:return res.status
                    except HTTPError as err:return err.code
                with ThreadPoolExecutor(max_workers=2) as pool:
                    results=sorted(pool.map(fill,range(2)))
                assert results==[200,409],results
                assert stored()['gearStock']['fieldwork']==4 and stored(second)['gearStock']['fieldwork']==4
                assert stored()['gold']==484 and stored(second)['gold']==514.4
                print('Concurrent acceptance: one sale, one rejection, balances verified')
                q.goto(base+'/play/?qa=forge#workshop',wait_until='domcontentloaded')
                q.locator('.wv2-craft-portal-btn.is-workshop-top').click()
                q.locator('.wv2-filter-tabs button').filter(has_text='Varusteet').click()
                q.locator('.wv2-cat-gear button[title*="Salamavisiiri"]').first.click()
                picker=q.get_by_label('Valitse uhrikortti');picker.wait_for()
                forge=q.locator('.wv2-kuva2-forge-btn');assert forge.is_disabled()
                picker.select_option('gear:fieldwork');assert forge.is_enabled()
                forge.scroll_into_view_if_needed();snap(q,'unique')
                submit(q,forge,'awaken_gear=1')
                assert stored()['gearStock']['fieldwork']==3 and stored()['gold']==479
                print('Unique + Common OK')
                q.evaluate("location.hash='battle'")
                q.locator('button').filter(has_text='Korjaa kortti').first.click()
                repair=q.locator('.v2-repair-body');repair.wait_for();snap(q,'korjaa')
                assert 'uhraa' not in repair.inner_text().lower() and repair.locator('button').count()==2,repair.inner_text()
                assert not errors,errors
                print('Repair: two gold options only; zero page errors')
            except Exception:
                for i,p in enumerate((q,seller)):
                    try:snap(p,'debug'+str(i));print(p.locator('body').inner_text(timeout=1200)[:650],errors)
                    except Exception:pass
                raise
            finally:b.close()
