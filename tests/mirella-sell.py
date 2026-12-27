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
base='http://127.0.0.1:19174';api='http://127.0.0.1:19173'
shots=Path(os.environ.get('KATKO_QA_DIR','dist'))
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
    with Static(('127.0.0.1',19174),functools.partial(Quiet,directory='dist')) as static, ExitStack() as cleanup:
        worker=threading.Thread(target=static.serve_forever,daemon=True)
        worker.start()
        cleanup.callback(worker.join)
        cleanup.callback(static.shutdown)
        server=subprocess.Popen(['node','server/hosted-api.mjs'],env=dict(env,PIRSTALE_SQLITE_PATH=str(db),PORT='19173',PLAYER_SESSION_SECRET=key,PIRSTALE_ALLOWED_ORIGINS=base,PIRSTALE_KATKO43='1',PIRSTALE_ADMIN_TOKEN=admin),stdout=subprocess.PIPE)
        cleanup.callback(server.stdout.close)
        cleanup.callback(stop_api,server)
        assert b'127.0.0.1:19173' in server.stdout.readline()
        threading.Thread(target=lambda: server.stdout.read(),daemon=True).start()
        assert json.load(urlopen(api+'/api/katko43/status'))['enabled']
        def post(query,**args):
            req=Request(api+'/api/workshop/table?'+query,json.dumps(args).encode(),{'Authorization':'Player '+data['token'],'Content-Type':'application/json'})
            return json.load(urlopen(req))
        def add():post('character=1',profile=owner,action=str(uuid.uuid4()),packId='usvavala')
        add()
        # Same printed Hero, distinct physical copies. Only one has an upgrade.
        def stored():
            with closing(sqlite3.connect(db)) as con:
                return json.loads(con.execute('SELECT data FROM profiles WHERE id=?',(owner,)).fetchone()[0])
        profile=stored(); original=profile['heroes'][0]; first=original['hero']['id']
        clone=json.loads(json.dumps(original)); second=str(uuid.uuid4())
        for h in (clone['hero'],clone['draft']['hero']):h.update(id=second,upgradeLevel=1)
        # A repeated reference must not turn a single card into an extra sale.
        profile['heroes']=[original,clone,clone] if os.getenv('QA_REPEAT_ID') else [original,clone]
        with closing(sqlite3.connect(db)) as con, con:
            con.execute('UPDATE profiles SET data=? WHERE id=?',(json.dumps(profile),owner))
        with sync_playwright() as pw:
            b=pw.chromium.launch(channel='chrome',headless=True);q=b.new_page(viewport={'width':1440,'height':900},has_touch=True);errors=[];issues=[]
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
            q.route(re.compile(r'^https?://(?!127\.0\.0\.1:1917[34]/)'),local)
            q.on('requestfailed',lambda r:print('FAILED',r.url.split('?')[0][-50:],r.failure) if 'ABORTED' not in str(r.failure) else None)
            q.add_init_script('if (top===self) {sessionStorage.setItem("pirstale.account.session", JSON.stringify('+json.dumps(data)+'));sessionStorage.setItem("pirstale.api.override",'+json.dumps(api)+')}')
            q.set_default_timeout(12000)
            try:
                q.goto(base+'/play/#shop',wait_until='domcontentloaded')
                sell=q.locator('.merchant-3d-stations').get_by_role('button',name=re.compile('Myy'))
                sell.click()
                rows=q.locator('.exchange-grid article').filter(has=q.locator('.mini-hero-full-btn'))
                rows.first.wait_for();q.wait_for_timeout(600)
                print('Distinct owned IDs:',len({h['hero']['id'] for h in stored()['heroes']}),'UI rows:',rows.count(),'badges:',rows.locator('.is-copy').all_text_contents())
                q.screenshot(path=str(shots/'myy.jpg'))
                assert rows.count()==1 and rows.locator('.is-copy').all_text_contents()==['×2 kpl'], 'Only one stack per Hero print'
                button=rows.locator('.exchange-action-btn')
                def choose(label):rows.get_by_role('button',name=label).click()
                assert not rows.locator('.is-upgrade').count()
                price=button.inner_text()
                choose('Seuraava kappale');assert rows.locator('.is-upgrade').count()==1
                assert button.inner_text()!=price
                choose('Edellinen kappale');assert button.inner_text()==price
                q.set_viewport_size({'width':390,'height':844});q.wait_for_timeout(300)
                rows.evaluate("el=>el.scrollIntoView({block:'center'})")
                rows.get_by_role('button',name='Seuraava kappale').tap()
                shown=float(re.search(r'\d+(?:[.,]\d+)?',button.inner_text())[0].replace(',','.'))
                assert rows.locator('.is-upgrade').count()==1
                q.screenshot(path=str(shots/'myy-mobile.jpg'))
                with q.expect_response(lambda r:'economy=1' in r.url and r.request.method=='POST') as sale:button.tap()
                res=sale.value;assert res.ok and res.request.post_data_json['heroId']==second
                result=res.json();assert [r['hero']['id'] for r in result['heroes']]==[first]
                rows.locator('.is-copy').wait_for(state='detached');assert rows.count()==1
                assert not rows.locator('.is-upgrade').count()
                assert [h['hero']['id'] for h in stored()['heroes']]==[first]
                assert round((stored()['gold']-profile['gold'])*100)==round(result['economyResult']['goldWon']*100)==round(shown*100)>0
                q.reload(wait_until='domcontentloaded');sell.wait_for();q.wait_for_timeout(450)
                q.screenshot(path=str(shots/'kauppa-mobile.jpg'))
                sell.tap();rows.first.wait_for()
                assert rows.count()==1 and not rows.locator('.is-copy').count()
                assert not errors and not issues,(errors,issues)
                print('PASS: copy navigation, per-copy upgrade and price, mobile sale by ID, gold, reload')
            finally:
                print('Errors',errors[:3],issues[:3]);q.goto('about:blank');q.unroute_all(behavior='wait');b.close()
