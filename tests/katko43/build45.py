"""Checks against the ordinary PlayerHub and its disposable local Workshop only."""

def watch_portrait(q):
    q.add_init_script(r"""window.draw19=[];
        const paint=CanvasRenderingContext2D.prototype.drawImage;
        CanvasRenderingContext2D.prototype.drawImage=function(i,...rest){
            if(i instanceof HTMLImageElement && /(?:beast42_|katko43\/)19\.webp/.test(i.src)
               && i.naturalWidth && draw19.length<8)draw19.push(i.src);
            return paint.call(this,i,...rest)
        }""")

def check_buildings(q,frame,click,labels,shots):
    assert q.url.startswith('http://127.0.0.1:19044/')
    frame.wait_for_function("read35().areas.some(a=>a[0]==='Avaa Kylä')")
    click('×')
    assert frame.evaluate('''async()=>{
        const sources=Array.from({length:30},(_,i)=>[ART[i],ART['album'+i]]).flat();
        return (await Promise.all(sources.map(async src=>{
            const img=new Image(); img.src=src; await img.decode(); return img.naturalWidth>0;
        }))).every(Boolean);
    }''')
    assert 'Kyläkeskus' in labels(),labels()
    q.screenshot(path=str(shots/'town45.jpg'))
    click('Tontti ')
    expected={'Kuormapiha','Sulatto','Kidepaja','Yrttitarha','Keittiö','Apteekki','Huurretorni','Riimutorni','Liekkitorni'}
    for w,h in [(390,844),(844,390),(740,320),(1440,900)]:
        q.set_viewport_size(dict(width=w,height=h));q.wait_for_timeout(350)
        q.screenshot(path=str(shots/f'build45-{w}.jpg'))
        seen=set()
        for _ in range(len(expected)):
            assert frame.evaluate('read35().boxes.every(a=>a.y>=-1&&a.x>=-1&&a.x+a.w<=innerWidth+1&&a.y+a.h<=innerHeight+1)')
            seen.update(labels())
            if 'Lisää ›' not in labels():break
            click('Lisää ›')
        assert expected<=seen,expected-seen
        for _ in range(len(expected)):
            if '‹ Edellinen' not in labels():break
            click('‹ Edellinen')
    click('Kuormapiha');assert 'Rakenna' in labels()
    click('Peru');assert not frame.evaluate('read35().g.construction.length')
    click('Kasarmi');click('Lähtöpaikat');click('Retki');assert frame.evaluate('read35().menu.key===1')
    click('Sulje')
    click('Värvää')
    for _ in range(16):
        if 'Avaa · Hämykäpälä' in labels():break
        click('Seuraava ›')
    click('Avaa · Hämykäpälä')
    frame.wait_for_function('window.draw19?.length>0',timeout=6500)
    q.wait_for_timeout(400);q.screenshot(path=str(shots/'portrait45.jpg'));click('×')
    print('Kyläkeskus, 9 plans, cancel, deployment and Hämykäpälä: PASS',frame.evaluate('draw19[0]'))

def check_slots(q,frame,db,owner,enter,post,shots):
    import json,sqlite3
    from contextlib import closing
    assert q.url.startswith('http://127.0.0.1:19044/') and db.name=='qa.sqlite'
    q.locator('.v2-nav-btn').filter(has_text='Taistelu').click()
    q.wait_for_function("!document.querySelector('iframe[title=\"Kätkö 0.43\"]')")
    # Advance only the local test clock for the two paid recruits.
    with closing(sqlite3.connect(db)) as con, con:
        g=json.loads(con.execute('SELECT game FROM katko42_seasons WHERE owner=?',(owner,)).fetchone()[0])
        job=g['drills'][0];assert job['n']==2
        job['end']=g['last']+1;job['next']=job['end']-job['step']
        con.execute('UPDATE katko42_seasons SET game=? WHERE owner=?',(json.dumps(g),owner))
    q.evaluate("location.hash='hideout'");frame=enter()
    frame.wait_for_function('read35().g.ready[24]===2')
    def target(prefix,idx=0):
        areas=frame.evaluate('read35().areas')
        _,x,y=[a for a in areas if a[0].startswith(prefix)][idx]
        b=frame.frame_element().bounding_box();return b['x']+x,b['y']+y
    def tap(prefix):
        q.mouse.click(*target(prefix));q.wait_for_timeout(240);frame.wait_for_function('!read35().busy')
    tap('Reservi')
    for copies,label in [(2,'Linna · '),(1,'Retki · ')]:
        src=target('Reservi · Keihäsmies · '+str(copies));dst=target(label,6)
        q.mouse.move(*src);q.wait_for_timeout(140);q.mouse.down();q.mouse.move(*dst,steps=9);q.mouse.up()
        q.wait_for_timeout(360);frame.wait_for_function('!read35().busy')
    q.keyboard.press('Escape');q.wait_for_timeout(250)
    tap('Kasarmi');tap('Lähtöpaikat');tap('Heksa 7');tap('Heksa 2')
    tap('Retki');tap('Heksa 7');tap('Heksa 4')
    actual=post('katko43=1',op='sync',args={})['g']['posts42'][0]
    assert actual['slots45'][1]==24 and actual['scoutSlots45'][3]==24,actual
    q.screenshot(path=str(shots/'positions45-live-test.jpg'));tap('Sulje')
    print('Real SQLite: two recruits from reserve, garrison #2, scout #4: PASS')
    return frame
