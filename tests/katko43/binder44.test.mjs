import test from 'node:test';
import assert from 'node:assert/strict';
import { fort42, matchesRole43 } from '../../src/katko/fort42.mjs';
import { campaignCards as cards, enableSoldiers } from '../../src/katko/force35.mjs';
import { enqueue, finishDrills, free, retire } from '../../src/katko/recruit.mjs';

import { register42 } from '../../src/katko/realm42.mjs';
register42();
enableSoldiers();
function book(key) {
  const g = {realm42:true, bag:cards.map(()=>0), ready:cards.map(()=>0), drills:[], last:0,
    plots:{castle:5}, towers:{}, level:{castle:1}, runes:{}, army:[], wings:[], posts42:[], report:{}};
  g.bag[24]=3;
  const s = {g, areas:[], stack:[], focus:-1, account43:true, reduce:true,
    open(tab,key){if(s.m)s.stack.push(s.m);s.m={tab,key,page:0};s.focus=-1},
    back(){s.m=s.stack.pop();s.focus=-1}, close(){s.m=null}, route43(tab){s.route=tab},
    send(k,i,n,done){assert.equal(k,'recruit');enqueue(g,i,n);done()}};
  s.open('train41',key);
  const texts=[], faces=[];
  const c = new Proxy({createLinearGradient:()=>({addColorStop(){}}),fillText:v=>texts.push(String(v))},
    {get:(obj,key)=>obj[key]??(()=>{})});
  const draw=(W=1280,H=720)=>{
    texts.length=faces.length=0;
    fort42(s,{W,H,c,txt:c.fillText,rect(){},face:(id,hero,x,y,w)=>faces.push({id,x,y,w}),
      hit(x,y,w,h,title,fn){if(fn)s.areas.push({x,y,w,h,title,fn})}});
    return faces.map(f=>f.id);
  };
  const click=title=>{const target=s.areas.find(a=>a.title===title);assert.ok(target,title);target.fn()};
  return {s,g,draw,faces,texts,click};
}

test.before(()=>{globalThis.ART={}});
test.after(()=>delete globalThis.ART);

test('Aukeama näyttää eri lajeja ja palaa suodatetun kansion samalle sivulle', ()=>{
  const {s,draw,click}=book();
  const first=draw();
  assert.equal(first.length,4);
  assert.equal(first[0],24);
  click('Lähitaistelu');draw();click('Seuraava ›');
  const second=draw();
  assert.ok(second.every(i=>matchesRole43(cards[i],1)));
  click('Avaa · '+cards[second[1]].name);
  assert.deepEqual(draw(),[second[1]]);
  click('Seuraava ›');assert.deepEqual(draw(),[second[2]]);
  click('‹ Kansioon');assert.deepEqual(draw(),second);
  assert.equal(s.m.page,1);
  click('Parantajat');
  const healers=draw();assert.equal(s.m.page,0);
  click('Seuraava ›');const rest=draw();
  assert.ok(healers.length>1&&rest.length>1);
  assert.deepEqual([...healers,...rest],s.m.order42.filter(i=>matchesRole43(cards[i],3)));
});


test('Varasto avaa myös lajin 0 tiedot, Varasto-linkki toimii molemmissa näkymissä',()=>{
  const {s,g,draw,click,texts}=book(0);
  g.bag[0]=1;
  assert.deepEqual(draw(),[0]);
  assert.ok(!s.areas.some(a=>a.title.startsWith('Kouluta')));
  click('Varasto');assert.equal(s.route,'inventory');s.route=null;
  click('‹ Kansioon');assert.ok(draw().includes(0));
  click('Varasto');assert.equal(s.route,'inventory');
  assert.match(texts.join(' '),/Ensimmäinen kortti avaa lajin/);
  assert.match(texts.join(' '),/Kortit eivät kulu/);
  s.account43=false;draw();assert.ok(!s.areas.some(a=>a.title==='Varasto'));
});

test('Koulutus tarkistaa määrän uudelleen, kaatuminen vapauttaa paikan eikä vie korttia',()=>{
  const {s,g,draw,click}=book();
  const before=draw();click('Avaa · Keihäsmies');draw();click('Lisää · Keihäsmies');draw();
  const train=()=>click('Kouluta · Keihäsmies × 2');
  g.bag[24]=2;train();assert.equal(g.drills.length,0);
  g.bag[24]=3;g.battle={};train();assert.equal(g.drills.length,0);g.battle=null;
  train();train();assert.equal(g.drills.length,1);
  assert.equal(g.drills[0].n,2);assert.equal(free(g,24),0);
  finishDrills(g,g.drills[0].end);assert.equal(g.ready[24],2);
  g.battle={units:[{side:0,type:24,deployed:2,hp:cards[24].hp}]};
  retire(g);g.battle=null;
  assert.equal(g.bag[24],3);assert.equal(g.ready[24],1);assert.equal(free(g,24),1);
  draw();click('‹ Kansioon');assert.deepEqual(draw(),before);
});

test('Aukeamat kattavat kaikki kortit, pysyvät ruudulla ja säilyttävät paikan koon vaihtuessa',()=>{
  for(const [w,h] of [[2560,1080],[1280,720],[820,1180],[390,844],[360,640],[320,480],[844,390],[568,320]]){
    const {s,draw,faces,click}=book();
    const seen=[];
    do{
      const ids=draw(w,h);seen.push(...ids);
      for(const f of faces)assert.ok(f.x>=0&&f.y>=0&&f.w>0&&f.x+f.w<=w&&f.y+f.w*720/512<=h);
      const actions=s.areas.slice(2);
      for(const a of actions){
        assert.ok(a.x>=0&&a.y>=0&&a.w>0&&a.h>0&&a.x+a.w<=w&&a.y+a.h<=h,a.title);
        assert.ok(!actions.some(b=>a!==b&&Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>.01&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>.01),a.title);
      }
      click('Seuraava ›');
    }while(s.m.page);
    assert.deepEqual(seen,s.m.order42);
    draw(w,h);click('Seuraava ›');const [anchor]=draw(w,h);
    assert.ok(draw(360,568).includes(anchor));
  }
});

test('Koon vaihtuessa paluu säilyttää juuri valitun kortin ja näppäimistökohdistuksen',()=>{
  const {s,draw,click}=book();
  draw();click('Seuraava ›');
  const id=draw()[3], title='Avaa · '+cards[id].name;
  s.focus=s.areas.findIndex(a=>a.title===title);click(title);
  assert.deepEqual(draw(360,568),[id]);s.back();
  assert.ok(draw(360,568).includes(id));assert.equal(s.areas[s.focus].title,title);
});

test('Viimeinen kahden kortin aukeama käyttää kumpaakin sivua',()=>{
  const {draw,click,faces}=book();
  draw();click('‹ Edellinen');assert.equal(draw().length,2);
  assert.ok(faces[0].x<640 && faces[1].x>640);
});

test('Kapean näytön koulutuspainike ei peitä sivunuolia',()=>{
  const {s,draw}=book(24);
  draw(320,480);
  const train=s.areas.find(a=>a.title.startsWith('Kouluta'));
  assert.ok(train.y+train.h<=s.areas.find(a=>a.title==='Seuraava ›').y);
  assert.ok(s.areas.find(a=>a.title==='Lähitaistelu').w>=70);
});
