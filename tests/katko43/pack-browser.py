"""Run from root: uv run --no-project --with playwright python tests/katko43/pack-browser.py
Node 24, project dependencies, and installed Chrome required. No account or network needed.
"""
import json, os, re, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

out = os.getenv('PACK_SCREENSHOTS')
def shot(page, name, full=False):
    if out:
        page.screenshot(path=str(Path(out)/(name+'.png')), full_page=full)

def check(browser, base, kind):
    context = browser.new_context(viewport={'width':1366,'height':820})
    context.route('**/*',lambda route: route.continue_() if route.request.url.startswith(base+'/') else route.abort())
    page = context.new_page()
    page.set_default_timeout(12000)
    errors, requests = [], []
    page.on('pageerror',lambda e: errors.append(str(e)))
    def log(res):
        if 'katko43=1' in res.url:
            op = res.request.post_data_json['op']
            requests.append((op,res.status))
            print(kind, op, res.status, flush=True)
    page.on('response',log)
    try:
        page.goto(base+'/play/?new#shop')
        shop = page.get_by_role('article', name=kind+'-pakka', exact=True)
        buy = shop.get_by_role('button')
        expect(buy).to_be_enabled(timeout=18000)
        buy.scroll_into_view_if_needed()
        page.wait_for_timeout(1100)
        shot(page,'shop-'+kind)
        assert '1 kultaa' in buy.inner_text()
        with page.expect_response(lambda r:'katko43=1' in r.url and r.request.post_data_json['op']=='packShop') as order:
            buy.click()
        result = order.value.json()
        assert result['gold']==1 and result['packOffer']['left']==0 and result['packs'][kind]==1
        expect(page.get_by_text('Päivän pakka ostettu',exact=True)).to_have_count(2)
        expect(page.locator('.merchant-3d-gold')).to_contain_text('1 kultaa')
        page.get_by_role('button',name='Varasto',exact=True).click()
        page.get_by_role('tab',name=re.compile('Pakat')).first.click()
        entry = page.locator('.v2-vault-pack-card').filter(has_text=kind+'-pakka')
        expect(entry).to_have_count(1)
        shot(page,'vault-'+kind)
        entry.get_by_role('button').click()
        expect(page.locator('.pack-cut-body')).to_have_attribute('src', '/cards/katko43/wrapper'+kind+'.webp')
        page.get_by_role('button',name='Sulje',exact=True).click()
        assert not any(op=='openPack' for op,status in requests)
        entry.get_by_role('button').click()
        page.wait_for_timeout(650)
        shot(page,'cut-'+kind)
        with page.expect_response(lambda r:'katko43=1' in r.url and r.request.post_data_json['op']=='openPack') as opened:
            page.locator('.pack-cut-cover').click()
        award = opened.value.json()
        picks = award['picks']
        assert len(picks)==3 and award['packs'][kind]==0 and sum(award['freeUnits'])==3
        assert all((0<=i<24 if kind=='Beast' else 24<=i<30) for i in picks)
        expect(page.locator('.pack-card-back-img').first).to_have_attribute('src','/cards/katko43/reverse'+kind+'.webp')
        page.wait_for_timeout(800)
        shot(page,'back-'+kind)
        page.locator('.is-next-top').click()
        page.locator('.pack-reveal-all-btn').click()
        shown = page.locator('.is-revealed .katko-pack-print')
        expect(shown).to_have_count(3)
        assert sorted(shown.evaluate_all('els=>els.map(e=>+e.dataset.cardId)')) == sorted(picks)
        page.wait_for_timeout(1100)
        shot(page,'cards-'+kind)
        shown.last.click()
        expect(page.locator('.pack-zoom-card .katko-pack-print')).to_be_visible()
        page.keyboard.press('Escape')
        page.locator('.pack-collect-btn').click()
        expect(entry).to_have_count(0)
        assert requests.count(('packShop',200)) == requests.count(('openPack',200)) == 1
        page.evaluate("v=>sessionStorage.setItem('qa.pack.receipt',JSON.stringify(v))",dict(picks=picks,kind=kind))
        page.set_viewport_size({'width':390,'height':844})
        page.add_init_script('window.audioCount=0;window.AudioContext=class extends AudioContext {constructor(...a){super(...a);window.audioCount++}}')
        page.goto(base+'/gallery/')
        page.locator('.pack-reveal-all-btn').click()
        expect(shown).to_have_count(3)
        page.wait_for_timeout(1050)
        shot(page,'mobile-'+kind)
        assert page.evaluate('window.audioCount')==0
        assert shown.evaluate_all('els=>els.every(e=>e.getBoundingClientRect().left>=0 && e.getBoundingClientRect().right<=innerWidth)')
        assert requests.count(('openPack',200))==1
        page.locator('.pack-collect-btn').click()
        expect(page.locator('body')).to_have_attribute('data-closed','yes')
        assert not errors, errors
        print(kind, 'OK; picks',picks)
    except Exception:
        print(errors,requests,page.locator('body').inner_text()[:1000])
        shot(page,'failed')
        raise
    finally:
        context.close()

def check_catalog(browser,base):
    page=browser.new_page(viewport={'width':1366,'height':1700})
    page.route('**/*',lambda route: route.continue_() if route.request.url.startswith(base+'/') else route.abort())
    page.set_default_timeout(10000)
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.goto(base+'/gallery/')
    expect(page.locator('.katko-pack-print')).to_have_count(30)
    page.evaluate('Promise.all(Array.from(document.images, i=>i.decode()))')
    shot(page,'catalog',True)
    catalog=json.loads(Path('src/viewer/PackKatkoCards.json').read_text(encoding='utf8'))
    assert [c['kind'] for c in catalog]==['Beast']*24+['Soldier']*6
    moved=[]
    for i,c in enumerate(catalog):
        card=page.locator('.katko-pack-print').nth(i)
        assert c['id']==i and f"{c['hp']} HP" in card.get_attribute('aria-label')
        assert card.locator('img').evaluate('e=>[e.naturalWidth,e.naturalHeight]')==[932,608]
        if c['tier'] in ('Common','Uncommon'): continue
        depth=card.locator('div canvas')
        card.hover(position={'x':20,'y':100})
        expect(depth).to_be_visible()
        sample='c=>Array.from(c.getContext("2d").getImageData(320,210,120,80).data).filter((_,i)=>!(i%32))'
        page.wait_for_timeout(145)
        a=depth.evaluate(sample)
        card.hover(position={'x':185,'y':100})
        page.wait_for_timeout(145)
        b=depth.evaluate(sample)
        assert sum(abs(x-y) for x,y in zip(a,b))>1000,c['name']
        moved.append(c['id'])
    assert len(moved)==17
    print('30 loaded; depth displacement verified:',moved)
    page.set_viewport_size({'width':1366,'height':820})
    with page.expect_response(lambda r:'katko43=1' in r.url) as reply:
        page.goto(base+'/play/#shop')
    assert reply.value.status==401
    expect(page.locator('.merchant-room')).to_be_visible()
    expect(page.locator('.merchant-shop')).to_be_attached()
    expect(page.locator('.merchant-shop img[src*="katko43"]')).to_have_count(0)
    assert not errors,errors
    print('unauthenticated account 401: both offers hidden')
    page.close()

with subprocess.Popen(['node','tests/katko43/pack-server.mjs'], stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as server:
    try:
        base = server.stdout.readline().strip()
        assert base.startswith('http://127.0.0.1:')
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel='chrome',headless=True,args=['--enable-gpu'])
            check_catalog(browser,base)
            for kind in ['Beast','Soldier']: check(browser,base,kind)
            browser.close()
    finally:
        server.terminate()
