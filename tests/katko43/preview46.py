"""Run the actual Pirstale client and hosted API with a local-only sandbox account."""
from contextlib import contextmanager
import base64, functools, hashlib, hmac, json, os, secrets, sqlite3, subprocess, sys, tempfile, time, uuid, webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.request import Request, urlopen

ROOT=Path(__file__).resolve().parents[2]
BASE='http://127.0.0.1:19046'
API='http://127.0.0.1:19047'

def encode(b):return base64.urlsafe_b64encode(b).decode().rstrip('=')

@contextmanager
def serve(directory):
    if not (ROOT/'dist/play/index.html').is_file():raise SystemExit('Build puuttuu. Tee paikallinen testikoonti.')
    directory.mkdir(exist_ok=True,parents=True)
    db=directory/'katko2-local.sqlite'
    fresh=not db.exists()
    now=int(time.time()*1000)
    with sqlite3.connect(db) as con:
        if fresh:
            for path in sorted((ROOT/'migrations').glob('*.sql')):con.executescript(path.read_text(encoding='utf8'))
            owner=str(uuid.uuid4())
            con.execute('insert into profiles values(?,?,?)',(owner,json.dumps({'gold':500,'heroPackInventory':{'usvavala':4}}),now))
            con.execute('insert into katko43_wallet values(?,?,?)',(owner,2,2))
        else:
            owner=con.execute('select id from profiles limit 1').fetchone()[0]
    con.close()
    key=secrets.token_hex(32)
    data={'profileId':owner,'name':'Kylänvanhin','exp':now+86400000,'provider':'local'}
    raw=encode(json.dumps(data).encode())
    data['token']=raw+'.'+encode(hmac.new(key.encode(),raw.encode(),hashlib.sha256).digest())
    env={k:v for k,v in os.environ.items() if k.upper() in ('SYSTEMROOT','TEMP','TMP','PATH','WINDIR','USERPROFILE')}
    env.update(PIRSTALE_SQLITE_PATH=str(db),PORT='19047',PLAYER_SESSION_SECRET=key,PIRSTALE_ALLOWED_ORIGINS=BASE,PIRSTALE_KATKO43='1',PIRSTALE_KATKO2='1')
    class Local(SimpleHTTPRequestHandler):
        def log_message(self,*a):pass
        def do_GET(self):
            if self.headers.get('Host')!='127.0.0.1:19046':return self.send_error(403)
            if self.path.split('?')[0]!='/':return super().do_GET()
            payload=json.dumps(data,ensure_ascii=True).replace('<','\\u003c')
            page=('''<!DOCTYPE html><html lang="fi"><meta charset="utf-8"><title>Pirstale · Kätkö 2.0</title><body style="background:#160f15;color:#ecd5a2">Kylä avautuu…<script>sessionStorage.setItem('pirstale.account.session',JSON.stringify('''+payload+'''));sessionStorage.setItem('pirstale.api.override','''+json.dumps(API)+''');location.replace('/play/#hideout')</script></body></html>''').encode()
            self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(page)));self.end_headers();self.wfile.write(page)
        def copyfile(self,*args):
            try:super().copyfile(*args)
            except (BrokenPipeError,ConnectionResetError,ConnectionAbortedError):pass
    class Static(ThreadingHTTPServer):request_queue_size=128
    with Static(('127.0.0.1',19046),functools.partial(Local,directory=str(ROOT/'dist'))) as web:
        api=subprocess.Popen(['node','server/hosted-api.mjs'],cwd=ROOT,env=env,stdout=subprocess.PIPE)
        try:
            if b'127.0.0.1:19047' not in api.stdout.readline():raise RuntimeError('Paikallinen rajapinta ei käynnistynyt')
            import threading
            def drain():
                for _ in api.stdout:pass
            threading.Thread(target=drain,daemon=True).start()
            if not json.load(urlopen(API+'/api/katko43/status',timeout=5))['enabled']:raise RuntimeError('Kätkö ei käytössä')
            if fresh:
                for _ in range(2):
                    body=json.dumps({'profile':owner,'action':str(uuid.uuid4()),'packId':'usvavala'}).encode()
                    req=Request(API+'/api/workshop/table?character=1',body,{'Authorization':'Player '+data['token'],'Content-Type':'application/json'})
                    with urlopen(req,timeout=10) as response:json.load(response)
            print('Kätkö 2.0 · paikallinen pelitili · '+BASE+'/',flush=True)
            yield web
        finally:
            api.terminate();api.wait(timeout=10)
