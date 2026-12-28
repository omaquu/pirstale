"""Run from repo after local build. Starts a disposable local-only account."""
from pathlib import Path
import sys, subprocess, os, re, tempfile
from playwright.sync_api import sync_playwright
shots=Path(sys.argv[1]).resolve();shots.mkdir(exist_ok=True,parents=True)
base='http://127.0.0.1:19046/'
with tempfile.TemporaryDirectory(dir=shots) as dbpath:
    from threading import Thread
    sys.path.insert(0,str(Path(__file__).resolve().parent))
    import preview46
    with preview46.serve(Path(dbpath)) as web, sync_playwright() as pw:
        Thread(target=web.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(channel='chrome',headless=True)
        q=browser.new_page(is_mobile=True,has_touch=True,device_scale_factor=2,viewport={'width':390,'height':844});issues=[]
        def loopback(route):
            prefix='https://pirstale-api.omaquu.com/'
            if not route.request.url.startswith(prefix+'api/'):return route.abort()
            route.fulfill(response=route.fetch(url=preview46.API+'/'+route.request.url[len(prefix):],max_redirects=0))
        q.route(re.compile(r'^https?://(?!127\.0\.0\.1:1904[67]/)'),loopback)
        q.on('pageerror',lambda e:issues.append(str(e)[:250]))
        q.on('response',lambda r:issues.append((r.status,r.url.split('?')[0][-90:])) if r.status>=400 else None)
        q.add_init_script("if (location.pathname==='/katko43/index.html')history.replaceState(null,'','#qa')")
        def enter():
            el=q.locator('iframe[title^="Kätkö"]');el.wait_for(timeout=20000)
            frame=el.element_handle().content_frame()
            frame.wait_for_function('window.read35 && read35().areas.length && !read35().busy',timeout=25000)
            return frame
        def labels():return f.evaluate('read35().areas.map(a=>a[0])')
        def click(name):
            f.wait_for_function('!read35().busy',timeout=10000)
            a=f.evaluate('n=>read35().areas.find(a=>a[0]===n)||read35().areas.find(a=>a[0].startsWith(n))',name)
            assert a,(name,labels());host=f.frame_element().bounding_box()
            q.touchscreen.tap(host['x']+a[1],host['y']+a[2]);q.wait_for_timeout(340)
            f.wait_for_function('!read35().busy',timeout=10000)
            assert not f.evaluate('read35().error'),f.evaluate('read35().error')
        def shot(name):q.screenshot(path=str(shots/(name+'.jpg')),quality=92)
        def perf(tag):
            info=f.evaluate("""async()=>{let samples=[],last=performance.now(),paint=0,count=0,beams=0;
              const proto=CanvasRenderingContext2D.prototype, draw=proto.drawImage, clear=proto.clearRect;
              proto.drawImage=function(...args){if(this.canvas.id!=='hud')beams++;return draw.apply(this,args)};
              proto.clearRect=function(...args){if(this.canvas.id==='hud')count++;return clear.apply(this,args)};
              for(let i=0;i<100;i++){await new Promise(requestAnimationFrame);const now=performance.now();samples.push(now-last);last=now}
              proto.drawImage=draw;proto.clearRect=clear;samples.sort((a,b)=>a-b);
              return [samples[50],samples[95],samples.at(-1),count,beams,read35().workers41]}""");print(tag,info)
        def info(tag):
            q.wait_for_timeout(320);shot(tag)
            print(tag,f.frame_element().bounding_box(),f.evaluate('read35().boxes.filter(b=>b.title).map(b=>[b.title.slice(0,20),Math.round(b.w),Math.round(b.h)]).slice(-19)'))
        try:
            q.goto(base,wait_until='domcontentloaded');f=enter();info('start')
            toggle=q.get_by_role('button',name='Lisävalikko')
            utilities=q.locator('.v2-top-right');assert not utilities.is_visible()
            toggle.tap();assert utilities.is_visible();toggle.tap();assert not utilities.is_visible()
            heroes=[n for n in labels() if n.startswith('Hero ·')];assert len(heroes)==2,labels()
            click('Lisää tunnuksia');click('Tunnus · Lohikäärme');click(heroes[0]);click(heroes[1]);click('Vahvista');f.wait_for_function('read35().g?.strategy46 && read35().menu',timeout=7000);info('guide')
            click('Värvää');info('recruit');click('Avaa · Keihäsmies');info('build');click('Rakenna Kasarmi');info('building');click('Sulje kirja');info('town')
            assert f.evaluate('read35().g.strategy46.flag51.symbol')==11
            assert f.evaluate('read35().boxes.find(a=>a.title==="Rakenna").w>=44')
            click('Piilota joukot');assert f.evaluate('read35().fold40');click('Avaa kokoonpano');assert not f.evaluate('read35().fold40')
            cdp=q.context.new_cdp_session(q);cdp.send('Emulation.setCPUThrottlingRate',{'rate':4});perf('town')
            click('Rakenna');click('Kuormapiha');info('confirm');click('Rakenna');info('active');perf('site')
            assert f.evaluate('read35().g.construction.some(j=>j.k==="dock")')
            cdp.send('Emulation.setCPUThrottlingRate',{'rate':1})
            q.set_viewport_size(dict(width=844,height=390));info('land');assert f.frame_element().bounding_box()['height']>=290
            click('Rakenna');info('wide-list');click('×');click('Värvää');click('Avaa · Keihäsmies')
            f.wait_for_function('read35().areas.some(a=>a[0]==="+")',timeout=30000)
            click('+');click('Värvää × 2');assert f.evaluate('read35().g.ready[24]===2');click('Sulje kirja')
            q.reload(wait_until='domcontentloaded');f=enter()
            f.wait_for_function('read35().g?.strategy46?.flag51?.symbol===11 && read35().g.ready[24]===2')
            assert not issues,issues
            print('PASS: touch flag, fold, two construction systems, orientation change, completion and recruit')
        except Exception:
            print('Issues',issues,file=sys.stderr)
            try:
                shot('fail')
            except Exception as screenshot_error:
                print('Screenshot failed:',screenshot_error,file=sys.stderr)
            raise
        finally:browser.close();web.shutdown()
