"""Run after a Pages build for / with VITE_API_BASE=https://pirstale-api.omaquu.com. No live traffic."""
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
import json, os, re, sys, subprocess, time, io
from PIL import Image
from playwright.sync_api import sync_playwright

root = Path('dist').resolve()
proof = Path(os.environ.get('KATKO_QA_DIR','dist'))
base = 'http://127.0.0.1:19059'
entry = (root/'overlay/index.html').read_text(encoding='utf8')

def check(browser, mode):
    page = browser.new_page(viewport={'width':1280,'height':720},service_workers='block')
    held=[]; errors=[]; visits=[]; reads=[]; failed=[]; active=mode=='active-update'
    tables=json.loads(subprocess.check_output(['node','tests/obs-round.mjs']))
    def local(route):
        u=urlsplit(route.request.url)
        if u.netloc=='pirstale-api.omaquu.com':
            v={}
            if u.path=='/api/workshop/table' and parse_qs(u.query).get('snapshot'):
                reads.append(time.monotonic())
                if mode=='old' and len(visits)==1 and len(reads)==1:
                    held.append(route);return
                if mode=='wake' and len(reads)==2:
                    held.append(route);return
                if mode=='offline' and len(reads)==2: return route.abort('internetdisconnected')
                v=tables['raid' if active else 'idle']
                # Saved host settings take precedence over the URL's preview values.
                if mode=='hud':v['rules']['overlay']['hud']['overlayBossBarEnabled']=True
            return route.fulfill(json=v,headers={'Access-Control-Allow-Origin':'*'})
        if u.netloc!='127.0.0.1:19059': return route.abort()
        if mode=='hud' and u.path.startswith('/assets/RaidOverlayHud-') and u.path.endswith('.js') and len(visits)<=2 and not u.query:
            failed.append(len(visits));return route.fulfill(status=404,body='gone')
        if mode=='hung' and u.path.startswith('/assets/RaidScene-') and u.path.endswith('.js') and not held:
            held.append(route);return
        if u.path=='/overlay/':
            visits.append(u.query);html=entry
            if mode=='hud' and len(visits)==3:
                # A new battle must render after two failed loads even if the first one ended.
                tables.update(json.loads(subprocess.check_output(['node','tests/obs-round.mjs'])))
            if mode=='entry' and len(visits)==1:
                html=re.sub(r'/assets/index-[^"/]+[.]js','/assets/expired.js',html)
            if mode in ('old','active-update') and len(visits)==1:
                html=html.replace(json.loads((root/'version.json').read_text())['build'],'old-ui')
            return route.fulfill(content_type='text/html',body=html)
        p=(root/u.path.lstrip('/')).resolve()
        if p.is_relative_to(root) and p.is_file():return route.fulfill(path=p)
        failed.append(u.path);return route.fulfill(status=404,body='gone')
    page.route('**/*',local)
    page.on('console',lambda msg:print('console:',msg.text[:600]) if msg.type=='error' else None)
    page.on('pageerror',lambda e: errors.append(str(e)[:100]))
    if mode=='legacy': page.add_init_script('AbortSignal.any=undefined; AbortSignal.timeout=undefined')
    try:
        query='obs=1' if mode=='rounds' else 'obs=1&hud=1&drops=0#keep'
        page.goto(base+'/overlay/?'+query,wait_until='commit')
        if mode=='old':
            page.wait_for_timeout(900);assert len(visits)==1 and held
            held.pop().fulfill(json=tables['idle'],headers={'Access-Control-Allow-Origin':'*'})
        page.wait_for_timeout(3400 if mode in ('entry','old') else 1500)
        if mode in ('entry','old'):assert len(visits)==2 and page.url.endswith('#keep') and 'hud=1' in page.url,visits
        assert reads and page.locator('main.overlay.obs-hidden').count()==int(not active),'no idle snapshot'
        if mode=='wake':
            for i in range(25):
                if len(reads)>=2:break
                page.wait_for_timeout(100)
            assert len(reads)==2
        active=True
        if mode in ('hud','hung'):
            page.wait_for_timeout(6500 if mode=='hud' else 17000)
            assert (set(failed)=={1,2} if mode=='hud' else len(held)==1), (failed,held)
            assert len(visits)==2 and not errors,(visits,errors)
            assert page.locator('main.overlay:not(.obs-hidden) .scene canvas').count()>0,'raid did not recover'
            before=len(reads);page.wait_for_timeout(2500);assert len(reads)>before,'polling stopped'
        if mode=='hud':
            page.locator('.raid-overlay-hud').wait_for(state='attached',timeout=34000)
            page.locator('.raid-hud-boss-bar').first.wait_for(timeout=4500)
            assert len(visits)==3 and not errors,(visits,errors)
        if mode=='wake':
            page.evaluate("window.dispatchEvent(new CustomEvent('obsSourceVisibleChanged',{detail:{visible:true}}))")
            page.wait_for_timeout(950);assert len(reads)==3,'no fresh snapshot on OBS show'
        page.locator('main.overlay:not(.obs-hidden) .scene canvas').first.wait_for(timeout=8500)
        page.wait_for_timeout(1800)
        alpha=Image.open(io.BytesIO(page.screenshot(path=str(proof/f'obs44-{mode}.png'),omit_background=True))).convert('RGBA').getchannel('A')
        counts=alpha.histogram();assert counts[0]>0 and sum(counts[1:255])>0 and counts[255]>1000,(counts[0],counts[255])
        assert not errors and not page.locator('.scene-error:visible').count(),errors
        assert len(visits)==(3 if mode=='hud' else 2 if mode in ('entry','old','hung') else 1),visits
        if mode=='active-update':
            active=False
            page.wait_for_timeout(3900)
            assert len(visits)==2, 'new build was not activated on return to idle'
        if mode=='rounds':
            active=False
            page.locator('main.overlay.obs-hidden').wait_for(state='attached',timeout=5500)
            page.locator('main.overlay .scene canvas').first.wait_for(state='detached',timeout=5000)
            tables=json.loads(subprocess.check_output(['node','tests/obs-round.mjs']))
            active=True
            page.evaluate("window.dispatchEvent(new CustomEvent('obsSourceActiveChanged',{detail:{active:true}}))")
            page.locator('main.overlay:not(.obs-hidden) .scene canvas').first.wait_for(timeout=7000)
            page.wait_for_timeout(2000)
            shot=page.screenshot(path=str(proof/'obs44-second.png'),omit_background=True)
            assert Image.open(io.BytesIO(shot)).getchannel('A').histogram()[255]>1000
            assert not errors and len(visits)==1,(errors,visits)
        print(mode,'PASS',len(reads),'snapshots',len(visits),'documents')
    finally:
        for route in held:route.abort()
        print(mode,'diagnostics:',len(reads),visits,errors[:3],failed[:3]);page.goto('about:blank');page.unroute_all(behavior='wait');page.close()

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    failures=[]
    for kind in sys.argv[1:] or ['legacy','wake','entry','old','offline','rounds','active-update','hud','hung']:
        try: check(browser,kind)
        except Exception as e: failures.append((kind,str(e)[:275]))
    browser.close();assert not failures,failures
