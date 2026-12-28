"""Exercise the built OBS source using real, local in-memory rewards. No live traffic."""
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
import json, subprocess, sys
from playwright.sync_api import sync_playwright

root = Path('dist').resolve()
proof = Path(sys.argv[1]); proof.mkdir(parents=True, exist_ok=True)
alerts = json.loads(subprocess.check_output(['node', 'tests/obs-drops.mjs']))
base = 'http://127.0.0.1:19059'
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome',headless=True)
    for suffix in ['', '&mode=drop']:
        q = browser.new_page(viewport=dict(width=1280,height=720),service_workers='block')
        tables = json.loads(subprocess.check_output(['node','tests/obs-round.mjs']))
        visits, errors, reads = [], [], []
        current = 'idle'; held=[]
        def local(route):
            u = urlsplit(route.request.url)
            if u.netloc=='pirstale-api.omaquu.com':
                query = parse_qs(u.query); payload = {}
                if 'drops' in query:
                    reads.append(current); payload = alerts[current]
                    if suffix and current=='idle' and not held:
                        held.append(route);return
                    if suffix and current=='pack' and len(held)==1:
                        held.append(route);return
                elif 'snapshot' in query:payload = tables['raid' if current in ('pack','roll') else 'idle']
                return route.fulfill(json=payload,headers={'Access-Control-Allow-Origin':'*'})
            if u.netloc!='127.0.0.1:19059':return route.abort()
            if u.path=='/overlay/':visits.append(u.query)
            p=(root/u.path.lstrip('/')).resolve()
            if p.is_dir():p=p/'index.html'
            if p.is_relative_to(root) and p.is_file():return route.fulfill(path=p)
            return route.abort()
        q.route('**/*',local)
        q.on('console',lambda msg:errors.append(msg.text[:240]) if msg.type=='error' else None)
        q.on('pageerror',lambda e:errors.append(str(e)[:240]))
        banner=q.locator('aside.pack-drop')
        def show(phase, text):
            global current
            current=phase
            if phase=='won':q.locator('aside.pack-drop[data-phase="won"]').wait_for(timeout=5500)
            banner.filter(has_text=text).wait_for(timeout=5500)
            q.wait_for_timeout(760)
            box=banner.bounding_box();assert box and box['x']>640 and box['y']<150,box
            assert banner.get_attribute('data-leaving')!='true'
            if not suffix:q.screenshot(path=str(proof/('alert-'+phase+'.png')),omit_background=True)
        try:
            q.goto(base+'/overlay/?obs=1&mute=1'+suffix,wait_until='domcontentloaded');q.wait_for_timeout(1300)
            assert 'idle' in reads and not banner.count()
            if suffix:
                current='found'
                q.evaluate("window.dispatchEvent(new CustomEvent('obsSourceActiveChanged',{detail:{active:true}}))")
                banner.filter(has_text='!open').wait_for(timeout=550)
                old=held[0];held[0]=None
                old.fulfill(json=alerts['idle'],headers={'Access-Control-Allow-Origin':'*'})
            show('found','!open');show('opened','AVASI')
            current='idle';banner.wait_for(state='detached',timeout=4500)
            if suffix:
                current='pack'
                for _ in range(35):
                    if len(held)==2: break
                    q.wait_for_timeout(100)
                assert len(held)==2,reads
                q.wait_for_timeout(2300)
                assert reads.count('pack')==1,reads
                held[1].fulfill(json=alerts['pack'],headers={'Access-Control-Allow-Origin':'*'})
                held[1]=None
                banner.filter(has_text='!roll').wait_for(timeout=900)
            show('pack','Usvavala-hahmopakka');assert '!roll' in banner.inner_text()
            if not suffix:q.locator('main.overlay:not(.obs-hidden) .scene canvas').first.wait_for(timeout=7000)
            show('roll','Johdossa');show('won','Voittaja' if not alerts['won']['drop']['name'] else alerts['won']['drop']['name'])
            current='idle';banner.wait_for(state='detached',timeout=4500)
            show('found','!open');show('pack','!roll')
            assert len(visits)==1 and not errors,(visits,errors)
            print('PASS',suffix or 'combined','documents',len(visits),'reads',len(reads))
        finally:
            print('OBS diagnostics',visits,reads,errors[:4])
            for route in held:
                if route:route.abort()
            q.goto('about:blank');q.unroute_all(behavior='wait');q.close()
    browser.close()
