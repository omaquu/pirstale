"""Called exclusively with hub-smoke's temporary local SQLite Workshop."""
import json, sqlite3, uuid
from urllib.error import HTTPError
from contextlib import closing

def training_reset(q, db, owner, post, enter, shots, siege=False):
    assert q.url.startswith('http://127.0.0.1:19044/') and db.name=='qa.sqlite'
    q.locator('.v2-nav-btn').filter(has_text='Taistelu').click()
    q.wait_for_function("!document.querySelector('iframe[title=\"Kätkö 0.43\"]')")
    # Advance only the disposable construction clock. No free troop grants.
    with closing(sqlite3.connect(db)) as con, con:
        row=con.execute('select game from katko42_seasons where owner=?',(owner,)).fetchone()
        g=json.loads(row[0]);job=g['construction'][0]
        job['end']=g['last']+1;job['start']=job['end']-7200000
        g['chronicle']['keepDue']=job['end']
        con.execute('update katko42_seasons set game=? where owner=?',(json.dumps(g),owner))
    def order(k,a,b=None):
        r=post('katko43=1',op='sync',args={})
        try:return post('katko43=1',op='turn',args=dict(action=str(uuid.uuid4()),season=r['season'],rev=r['g']['rev'],k=k,a=a,b=b))
        except HTTPError as e:raise AssertionError((k,e.read()[:180],r['g']['level'],r['g']['construction'],r['g']['chronicle']['next'])) from e
    reward=order('claim40','keep');assert reward['g']['bag'][24]>=3
    queue=order('recruit',24,2);assert queue['g']['drills'][0]['n']==2
    q.evaluate("location.hash='hideout'");frame=enter()
    def press(name):
        target=frame.evaluate('n=>read35().areas.find(a=>a[0].startsWith(n))',name)
        assert target,(name,frame.evaluate('read35().areas.map(a=>a[0])'))
        box=frame.frame_element().bounding_box();q.mouse.click(box['x']+target[1],box['y']+target[2]);q.wait_for_timeout(300)
        frame.wait_for_function('!read35().busy');assert not frame.evaluate('read35().error'),frame.evaluate('read35().error')
    # Require a detailed portrait, not just the clickable timer or empty frame.
    def portrait():
        frame.wait_for_function("""()=>{
            const b=read35().boxes.find(a=>a.title.startsWith('Värväys · Keihäsmies'));
            if(!b)return false;
            const data=document.getElementById('hud').getContext('2d').getImageData(b.x+7,b.y+7,27,27).data;
            return new Set(new Uint32Array(data.buffer)).size>200;
        }""",timeout=9000)
    for w,h in [(390,844),(1440,900)]:
        q.set_viewport_size(dict(width=w,height=h));q.wait_for_timeout(550)
        assert frame.evaluate("read35().areas.some(a=>a[0].startsWith('Värväys · Keihäsmies'))"),frame.evaluate('read35().areas.map(a=>a[0])')
        portrait()
        q.screenshot(path=str(shots/f'training44-{w}.jpg'))
    press('Värväys · Keihäsmies');assert frame.evaluate("read35().menu.tab==='train41' && read35().menu.key===24")
    q.screenshot(path=str(shots/'training44-detail.jpg'))
    for _ in range(3):
        if frame.evaluate('!!read35().menu'):q.keyboard.press('Escape');q.wait_for_timeout(180)
    press('Värvää')
    frame.wait_for_function("read35().areas.filter(a=>a[0].startsWith('Avaa · ')).length===4")
    q.wait_for_timeout(650);q.screenshot(path=str(shots/'binder44-live.jpg'))
    press('Parantajat');press('Avaa · ');press('‹ Kansioon')
    assert frame.evaluate('read35().menu.role43===3')
    press('×')
    if not siege:
        import os
        if os.environ.get('KATKO_QA_BUILD')=='1':
            from build45 import check_slots
            frame=check_slots(q,frame,db,owner,enter,post,shots)
        press('Valikko');press('Luovuta ja aloita');q.screenshot(path=str(shots/'confirm44.jpg'));press('Peruuta')
        assert frame.evaluate('read35().g.seed')==g['seed']
        press('Luovuta ja aloita');press('Vahvista luovutus')
        frame.wait_for_function("read35().menu?.tab==='guide40' && read35().g.day===1")
        new=post('katko43=1',op='sync',args={});world=new['g']
        assert world['seed']!=g['seed'] and world['level']['castle']==1 and not world['drills']
        assert world['bag']==queue['g']['bag'] and new['seats'][0]['guard']==queue['seats'][0]['guard']
        assert new['season']==queue['season'] and new['seats'][0]['scout']==queue['seats'][0]['scout']
        print('Training queue → unit, cancel, surrender, roles, collection and season: PASS')
        return frame
    # Exercise an unresolved alert on an isolated save while the scout is away.
    # Only the clock and the enemy's arrival are arranged; all player commands
    # below use the production HUD and signed local service.
    q.locator('.v2-nav-btn').filter(has_text='Taistelu').click()
    q.wait_for_function("!document.querySelector('iframe[title=\"Kätkö 0.43\"]')")
    with closing(sqlite3.connect(db)) as con, con:
        old=json.loads(con.execute('select game from katko42_seasons where owner=?',(owner,)).fetchone()[0])
        x,y=map(int,old['home'].split(','));old['at']=f'{x+10},{y+10}'
        j=old['drills'][0];j['next']=old['last']+1;j['end']=j['next']+j['step']
        old['pending']=[dict(id='raid:1',at=old['home'],name='Usvalinna',attacker='Harmaavahti',attackerId='enemy',owner='enemy',hero=None)]
        con.execute('update katko42_seasons set game=? where owner=?',(json.dumps(old),owner))
    q.evaluate("location.hash='hideout'");frame=enter()
    press('Puolusta · 1');press('Luovu · Usvalinna');press('Peruuta')
    assert frame.evaluate('read35().g.pending.length===1 && !read35().g.battle')
    press('Sijoita · Keihäsmies');q.screenshot(path=str(shots/'alert44.jpg'))
    assert frame.evaluate('read35().g.posts42[0].troops42[24]===1 && !read35().g.battle')
    press('Puolusta · Usvalinna');frame.wait_for_function('!!read35().g.battle')
    q.wait_for_timeout(1200);q.screenshot(path=str(shots/'siege44.jpg'))
    assert frame.evaluate('read35().g.battle.leader===read35().g.posts42[0].guard && !read35().g.pending.length')
    assert frame.evaluate('read35().g.at')==old['at']
    print('Remote defender, reserve assignment and manual siege: PASS')
    assert frame.evaluate('read35().g.battle.units.filter(u=>u.side).reduce((n,u)=>n+u.deployed,0)===2')
    return frame