"""Touch QA for the normal player hub; use a local-only sandbox, never a live profile."""
from pathlib import Path
import sys, tempfile, re
from threading import Thread
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path(__file__).parent/'katko43'))
import preview46
out=Path(sys.argv[1]).resolve();out.mkdir(exist_ok=True,parents=True)
with tempfile.TemporaryDirectory(dir=out) as sandbox, preview46.serve(Path(sandbox)) as web, sync_playwright() as pw:
    Thread(target=web.serve_forever,daemon=True).start()
    b=pw.chromium.launch(channel='chrome',headless=True)
    q=b.new_page(viewport=dict(width=360,height=652),has_touch=True,is_mobile=True,device_scale_factor=2,service_workers='block')
    errors=[]
    def local(route):
        url=route.request.url;prefix='https://pirstale-api.omaquu.com/'
        if url.startswith((preview46.BASE+'/',preview46.API+'/')):return route.continue_()
        if not url.startswith(prefix+'api/'):return route.abort()
        route.fulfill(response=route.fetch(url=preview46.API+'/'+url[len(prefix):],max_redirects=0))
    q.route('**/*',local);q.on('pageerror',lambda e:errors.append(str(e)))
    q.set_default_timeout(8000)
    def shot(name):q.screenshot(path=str(out/(name+'.jpg')),quality=93)
    def fits(selector):
        bad=q.locator(selector).evaluate_all('''els=>els.filter(e=>{let b=e.getBoundingClientRect();return b.width && (b.left< -2||b.right>innerWidth+2)}).map(e=>[String(e.className),e.innerText.slice(0,20),e.getBoundingClientRect().x,e.offsetWidth])''')
        assert not bad,(q.url,selector,bad[:6])
    def tap(sel):q.locator(sel).first.tap();q.wait_for_timeout(300)
    def menu():
        tap('.mobile-room-toggle');q.locator('.v2-nav-dock').wait_for();fits('.v2-nav-btn,.v2-top-right button,.v2-gold-pill')
    def goto(label,tab):
        menu()
        q.locator('.v2-nav-btn,.v2-util-btn').filter(has_text=re.compile(re.escape(label))).tap()
        q.locator(f'main[data-v2-tab="{tab}"]').wait_for();q.wait_for_timeout(750)
        fits('.v2-top-chrome, .v2-fullstage, .v2-top-right')
    try:
        q.goto(preview46.BASE+'/',wait_until='domcontentloaded');q.locator('iframe.katko43-frame').wait_for();q.locator('.v2-nav-btn').filter(has_text='Korttipaja').tap()
        # Common cards have no animated foreground; their effect canvas is deliberately hidden.
        q.locator('.wv2-selected-card-stage .hero-face').first.wait_for();q.wait_for_timeout(550)
        for w,h in [(360,652),(320,568),(390,844),(844,390),(768,1024)]:
            q.set_viewport_size(dict(width=w,height=h));q.wait_for_timeout(340);shot('paja-'+str(w))
            fits('.v2-top-right,.wv2-panel,.wv2-grid,.wv2-selected-card-stage .hero-face,.wv2-root button')
            top=q.locator('.v2-top-chrome').bounding_box();title=q.locator('.wv2-panel-title').first.bounding_box()
            assert top['y']+top['height']<=title['y'],(top,title)
            menu();shot('menu-'+str(w));tap('.mobile-room-toggle')
        q.set_viewport_size(dict(width=360,height=652));q.wait_for_timeout(450)
        assert not q.locator('.v2-floating-chat-anchor .v2-qpill').is_visible()
        tap('.mobile-chat-toggle');q.locator('.v2-chat-box').wait_for();fits('.v2-chat-box')
        tap('.mobile-chat-toggle');q.locator('.v2-chat-box').wait_for(state='hidden')
        def hero_action():
            actions=q.locator('.wv2-cat-hero .wv2-mini-btn:enabled')
            actions.first.tap()
            if q.locator('.wv2-group-modal').is_visible():
                fits('.wv2-group-modal,.wv2-group-actions button')
                tap('.wv2-group-actions .wv2-mini-btn:enabled')
        for i,sel in [(-1,'.wv2-right-col'),(2,'.wv2-equip-station')]:
            tap('.wv2-jump button:last-child' if i==-1 else '.wv2-jump button:nth-child(2)')
            jump=q.locator('.wv2-jump').bounding_box();section=q.locator(sel).bounding_box()
            assert 99<=jump['y']<150 and jump['y']+jump['height']-1<=section['y']<300,(sel,jump,section)
            if i==-1:
                tap('.wv2-filter-tabs button:nth-child(2)');shot('kortit')
                tap('.wv2-cat-hero-face')
                if q.locator('.wv2-group-modal').is_visible():tap('.wv2-group-thumb')
                q.locator('.v2-inspect-shell').wait_for();fits('.v2-inspect-shell,.v2-inspect-actions button')
                shot('korttitiedot')
                q.locator('.v2-inspect-actions button').filter(has_text='Sulje').tap()
                if q.locator('.wv2-group-modal').is_visible():tap('.wv2-group-close')
                with q.expect_response(lambda r:'?select=1' in r.url and r.request.method=='POST') as selected:
                    hero_action()
                assert selected.value.ok
        tap('.wv2-craft-portal-btn.is-workshop-top');q.locator('.is-fusion-focus').wait_for();shot('valmistus')
        fits('.wv2-panel,.wv2-fusion-stage,.wv2-root button,.wv2-result-empty-card')
        tap('.wv2-jump button:last-child');tap('.wv2-filter-tabs button:nth-child(2)');hero_action()
        tap('.wv2-jump button:nth-child(2)');q.locator('.wv2-result-card-wrap').first.wait_for()
        fits('.wv2-fusion-stage,.wv2-result-card-wrap,.wv2-fusion-stage .hero-face,.wv2-root button');shot('pohja')
        tap('.wv2-craft-portal-btn.is-workshop-return')
        for name,tab in [('Varasto','inventory'),('Keräilykortit','binder'),('Kauppa','shop'),('Huutokauppa','market'),('Kasino','slots'),('Taistelu','battle'),('Loki','log'),('Peliwiki','wiki'),('Korttipaja','workshop')]:
            goto(name,tab);q.wait_for_timeout(620);shot(tab)
            fits('.v2-bottom-dock-wrap,.v2-boss-hud,.v2-arena-stage button,.auction-wing,.auction-topbar button,.merchant-3d-topbar button')
        goto('Kätkö','hideout');q.locator('iframe.katko43-frame').wait_for()
        q.set_viewport_size(dict(width=1920,height=1080));q.wait_for_timeout(500)
        q.locator('.v2-nav-btn').filter(has_text='Korttipaja').click()
        q.locator('.wv2-left-col').wait_for()
        assert not q.locator('.mobile-room-toggle,.wv2-jump,.mobile-chat-toggle').first.is_visible()
        assert q.locator('.v2-nav-dock').is_visible() and q.locator('.v2-floating-chat-anchor .v2-qpill').is_visible()
        assert not errors,errors
        print('PASS: touch workshop, small phone, landscape, tablet, menus, filters, crafting, all rooms, Kätkö return')
    except Exception:
        print(errors,q.url)
        try:shot('failed')
        except Exception:pass
        raise
    finally:
        q.goto('about:blank');q.unroute_all(behavior='wait');b.close();web.shutdown()
