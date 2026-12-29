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
        q=browser.new_page(viewport={'width':1440,'height':900});issues=[]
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
            q.mouse.click(host['x']+a[1],host['y']+a[2]);q.wait_for_timeout(340)
            f.wait_for_function('!read35().busy',timeout=10000)
            assert not f.evaluate('read35().error'),f.evaluate('read35().error')
        def shot(name):q.screenshot(path=str(shots/(name+'.jpg')),quality=92)
        try:
            q.goto(base,wait_until='domcontentloaded');f=enter()
            heroes=[n for n in labels() if n.startswith('Hero ·')];assert len(heroes)==2,labels()
            click(heroes[0]);click(heroes[1]);click('Väri · Smaragdi');click('Tunnus · Kuunsirppi');shot('lippu')
            click('Vahvista');f.wait_for_function('read35().g?.strategy46 && read35().menu')
            assert f.evaluate('read35().g.strategy46.flag51')=={'color':1,'symbol':2}
            shot('opas')
            from PIL import Image,ImageStat
            from io import BytesIO
            def seam():
                y=round(f.frame_element().bounding_box()['y'])
                im=Image.open(BytesIO(q.screenshot())).convert('RGB')
                return [ImageStat.Stat(im.crop((380,j,1040,j+1))).mean for j in (y-3,y+3)]
            above,below=seam()
            assert max(abs(a-b) for a,b in zip(above,below))<24,('quest sky seam',above,below)
            click('Värvää');shot('varvaa')
            assert len([n for n in labels() if n.startswith('Avaa ·')])==7,labels()
            click('Avaa · Keihäsmies');shot('kasarmi');click('Rakenna Kasarmi');click('Takaisin');click('Pirstalepöytä');shot('albumi')
            click('Seuraava');click('Takaisin')
            for w,h in [(390,844),(844,390),(1440,900)]:
                q.set_viewport_size(dict(width=w,height=h));q.wait_for_timeout(400);shot('varvaa-'+str(w))
                click('Avaa · Keihäsmies');shot('joukko-'+str(w));click('Takaisin')
            click('Avaa · Keihäsmies');f.wait_for_function('read35().areas.some(a=>a[0]==="+")',timeout=29000)
            click('+');click('Värvää × 2');assert f.evaluate('read35().g.ready[24]===2 && read35().g.bag[24]===1')
            click('Sulje kirja');shot('kyla')
            # Measure the live assembled screen, not just the canvas artwork.
            from PIL import Image,ImageStat
            from io import BytesIO
            photo=Image.open(BytesIO(q.screenshot())).convert('RGB')
            y=int(f.frame_element().bounding_box()['y'])
            strip=[ImageStat.Stat(photo.crop((380,j,1040,j+1))).mean for j in range(y-3,y+5)]
            assert all(max(abs(a-b) for a,b in zip(prev,nxt))<20 for prev,nxt in zip(strip,strip[1:])),strip
            def edit(on):
                if on:q.get_by_role('button',name='Muokkaa asettelua').click(timeout=4000)
                else:q.locator('.v2-layout-edit-bar .v2-btn-gold').click(timeout=4000)
                f.wait_for_function('v=>read35().editing53===v',arg=on,timeout=4000)
                q.wait_for_timeout(150)
            def panel(key):return f.evaluate('k=>read35().layout53.find(p=>p.key===k)',key)
            def move(key,dx,dy):
                host=f.frame_element().bounding_box();p=panel(key);assert p,key
                x=host['x']+p['x']+min(52,p['w']/2);y=host['y']+p['y']+min(32,p['h']/2)
                if key=='deck':x=host['x']+host['width']*.45;y=host['y']+host['height']-104
                if key=='sidebar':y=host['y']+host['height']*.43
                q.mouse.move(x,y);q.mouse.down();q.mouse.move(x+dx,y+dy,steps=9);q.mouse.up();q.wait_for_timeout(420)
                end=panel(key);assert end and abs(end['x']-p['x']-dx)<=2 and abs(end['y']-p['y']-dy)<=2,(p,end)
                assert f.frame_element().bounding_box()==host
            def reset():
                q.locator('.v2-layout-edit-bar .v2-btn-obsidian').click(timeout=3500)
                f.wait_for_function('read35().layout53.every(p=>!p.dx&&!p.dy)',timeout=3000)
            host=f.frame_element().bounding_box()
            chat=q.locator('.v2-floating-chat-anchor .v2-qpill');assert chat.is_visible()
            if 'Avaa' in chat.inner_text():chat.click()
            words='Kylän portilla tavataan'
            q.locator('.v2-floating-chat-anchor .v2-chat-form input').fill(words,timeout=5000)
            with q.expect_response(lambda r:'?chat=1' in r.url and r.request.method=='POST',timeout=6500) as chat_post:
                q.get_by_role('button',name='Lähetä viesti').click(timeout=4000)
            assert chat_post.value.ok,chat_post.value.status
            chat.click();chat.click()
            q.locator('.v2-floating-chat-anchor .v2-chat-text').filter(has_text=words).first.wait_for(timeout=6500)
            assert f.frame_element().bounding_box()==host
            shot('chat');assert 'Piilota' in chat.inner_text();chat.click()
            print('PASS: chat POST and re-open on disposable local server')
            edit(True);move('guide',255,-152);move('cityNav',233,-156);move('deck',0,-44);shot('asettelu')
            done=q.locator('.v2-layout-edit-bar .v2-btn-gold').filter(has_text='Valmis')
            for key in ('Shift+Tab','Tab'):
                f.locator('#hud').focus()
                assert f.evaluate('read35().editing53 && document.activeElement.id==="hud"')
                for _ in range(60):
                    q.keyboard.press(key)
                    if done.evaluate('el=>el===document.activeElement'):break
                else:raise AssertionError(f'{key} did not reach host Valmis from #hud')
            q.keyboard.press('Enter')
            f.wait_for_function('!read35().editing53',timeout=4000)
            assert host==f.frame_element().bounding_box()
            assert not f.evaluate('read35().menu || read35().drag40 || read35().map')
            click('Tehtäväopas');click('Lunasta palkinto');click('Avaa reservi');shot('reservi')
            def drag(source,target,split=False):
                host=f.frame_element().bounding_box()
                def point(prefix):
                    a=f.evaluate('n=>read35().areas.find(a=>a[0].startsWith(n))',prefix)
                    assert a,(prefix,labels());return host['x']+a[1],host['y']+a[2]
                a,b=point(source),point(target);rev=f.evaluate('read35().g.rev')
                if split:q.keyboard.down('Shift')
                q.mouse.move(*a);q.mouse.down();q.mouse.move(*b,steps=14);q.mouse.up()
                if split:
                    q.keyboard.up('Shift');q.wait_for_timeout(200);shot('maara');click('−');click('Siirrä')
                f.wait_for_function('rev=>read35().g.rev===rev+1 && !read35().busy',arg=rev,timeout=5000)
            drag('Reservi · Keihäsmies','Linna · Vapaa paikka 1',True)
            if not f.evaluate('read35().reserveOpen43'):click('Reservi')
            drag('Reservi · Keihäsmies','Retki · Vapaa paikka 3')
            if f.evaluate('read35().reserveOpen43'):q.keyboard.press('Escape')
            q.mouse.move(390,300);q.wait_for_timeout(470);shot('ryhmat')
            assert f.evaluate('read35().g.posts42[0].scoutSlots45[2]===24 && read35().g.posts42[0].troops42[24]===1')
            assert not {'Kohteet','Valikko'} & set(labels())
            click('Vuorokaudenaika');edit(True);move('menu:cycle41',-92,12);edit(False);shot('kello');assert 'Automaattinen' not in labels();click('×')
            click('Kätkön toiminnot');click('Vahvistukset');shot('vahvistukset');click('Tuuli ·');shot('tuuli');click('‹')
            click('Kallio ·');click('Kiinnitä · Keihäsmies');shot('kiinnitetty')
            assert f.evaluate('read35().g.runes[24]')=='guard'
            click('Irrota · Keihäsmies');click('‹');click('Linnan suoja');shot('suoja');click('×')
            edit(True);reset();edit(False)
            for w,h in [(390,844),(844,390),(1440,900)]:
                q.set_viewport_size(dict(width=w,height=h));q.wait_for_timeout(450)
                shot('kylapalkki-'+str(w));click('Kidepaja');shot('riimut-'+str(w));click('×')
            click('Muurit');shot('muurit');click('Katapultit');shot('katapultti')
            click('Osta reserviin');click('1. paikka · Kuormaa');click('1. paikka · Pura')
            assert f.evaluate('read35().g.strategy46.reserve51===1')
            click('1. paikka · Kuormaa');assert f.evaluate('read35().g.strategy46.catapults[0]===read35().g.heroIds42[read35().g.leader]')
            q.keyboard.press('Escape');q.wait_for_timeout(400)
            if f.evaluate('read35().menu'):q.keyboard.press('Escape');q.wait_for_timeout(400)
            click('Muurit');click('Rakenna paalumuuri');assert f.evaluate('read35().g.construction.some(j=>j.k==="walls")')
            click('Muurit');shot('tyomaa');q.keyboard.press('Escape');q.wait_for_timeout(350)
            click('Retkikartta');f.wait_for_function('!!read35().stats',timeout=15000);q.mouse.move(310,370);q.wait_for_timeout(1300);shot('kartta')
            # Collapsing the pane used to throw on a zero-height side rail,
            # leaving weather running but all subsequent HUD paints dead.
            q.set_viewport_size(dict(width=767,height=80));q.wait_for_timeout(600)
            q.set_viewport_size(dict(width=1440,height=900));q.wait_for_timeout(600)
            assert not issues and 'Kaupunki' in labels() and 'Varasto' in labels(),(issues,labels())
            start=f.evaluate('[read35().g.at,read35().g.ap]')
            y=f.frame_element().bounding_box()['y']+340
            q.mouse.move(670,y);f.wait_for_function('!!read35().hover63?.id',timeout=4500)
            q.mouse.move(800,y);f.wait_for_function('read35().hover63?.x===800',timeout=4500)
            q.mouse.move(55,y-310);f.wait_for_function('!read35().hover63',timeout=4500)
            assert start==f.evaluate('[read35().g.at,read35().g.ap]')
            for _ in range(3):
                q.mouse.move(260,y);q.mouse.down();q.mouse.move(1040,y,steps=6);q.mouse.up()
            q.wait_for_timeout(500)
            assert f.evaluate('read35().stats.chartVisible63'), 'The whole map was lost in fog'
            click('Keskitä retkeläiseen')
            assert start==f.evaluate('[read35().g.at,read35().g.ap]')
            edit(True);move('sidebar',-120,0);move('stocks',86,96);edit(False)
            rail=panel('sidebar');assert not panel('mapNav')
            for name in ['Kaupunki','Retkikartta']:
                x,y=f.evaluate('n=>read35().areas.find(a=>a[0]===n).slice(1)',name)
                assert rail['x']<=x<rail['x']+rail['w'] and rail['y']<=y<rail['y']+rail['h'],(name,x,y,rail)
            shot('kartta-siirretty');click('Keskitä retkeläiseen')
            assert start==f.evaluate('[read35().g.at,read35().g.ap]')
            edit(True);reset();edit(False);click('Keskitä retkeläiseen')
            at,lp=f.evaluate('[read35().g.at,read35().g.ap]')
            def distance():
                x,y=map(int,f.evaluate('read35().g.at').split(','));a,b=map(int,f.evaluate('read35().g.home').split(','))
                return max(abs(x-a),abs(y-b))
            for key in ['ArrowRight','ArrowDown','ArrowLeft','ArrowUp']:
                for _ in range(3):
                    before=f.evaluate('read35().g.at')
                    q.keyboard.press(key);q.wait_for_timeout(450)
                    f.wait_for_function('!read35().busy&&!read35().walk',timeout=8000)
                    if distance()>=3 or before==f.evaluate('read35().g.at'):break
                if distance()>=3:break
            assert f.evaluate('read35().g.ap')<lp and distance()>=2,(labels(),at,f.evaluate('read35().g.at'))
            left=f.evaluate('read35().g.ap');click('Kaupunki');q.wait_for_timeout(700)
            assert not f.evaluate('read35().map') and not any(l.startswith(('Vaihda sankarit','Retki · Keihäsmies','Retki · Vapaa')) for l in labels()),labels()
            assert not any(n.startswith('Vaihda sankareita') for n in labels())
            shot('poissa');click('Retkikartta');click('Päivän matkat');shot('matkat');click('Palaa kotiin')
            assert f.evaluate('read35().g.ap')==left
            click('Kutsu portille');assert f.evaluate('read35().g.ap')==0
            q.keyboard.press('m');q.wait_for_timeout(700);shot('paluu')
            assert any(n.startswith('Retki · Keihäsmies') for n in labels()),labels()
            click('Retkikartta');shot('kartta-paluu')
            assert not any(n.startswith(('Lopeta vuoro','Aloita päivä')) for n in labels()),labels()
            assert f.evaluate('read35().g.day===1 && !read35().g.ap')
            edit(True);move('stocks',45,90);edit(False)
            deadline=f.evaluate('read35().g.strategy46.daily47.next')
            assert f.evaluate('read35().g.strategy46.started + 86400000')==deadline
            q.reload(wait_until='domcontentloaded');f=enter();f.wait_for_function('read35().g?.ready[24]===2')
            assert f.evaluate('read35().g.posts42[0].scoutSlots45[2]===24')
            assert f.evaluate('read35().g.strategy46.flag51')=={'color':1,'symbol':2}
            assert f.evaluate('read35().g.strategy46.daily47.next')==deadline and f.evaluate('read35().g.day===1 && !read35().g.ap')
            if not f.evaluate('read35().map'):click('Retkikartta')
            f.wait_for_function('read35().layout53.some(p=>p.key==="stocks"&&p.dy===90)',timeout=5000)
            edit(True);reset();edit(False)
            print('PASS: shared editor, chat, movable nav, task, table, dialog, minimap, stocks, reset and reload')
            assert not issues,issues
            print('PASS: enlist, book, build, archive, recruit, quest, reserve, travel, empty row, recall, automatic day and reload')
        except Exception:
            shot('failure');print('Issues',issues,flush=True);raise
        finally:browser.close();web.shutdown()
