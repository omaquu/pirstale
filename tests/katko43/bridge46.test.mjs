import test from 'node:test';
import assert from 'node:assert/strict';
import {create43,create46,dispatch42,enable46,nextSeason43} from '../../src/katko/realm42.mjs';
import {chaptersFor} from '../../src/katko/chronicle40.mjs';
import {weekly46} from '../../src/katko/weekly46.mjs';
import {SPEAR43} from '../../src/katko/recruit43.mjs';
const at=Date.UTC(2026,1,1);
const order=(g,k,a,b,t=g.last)=>dispatch42(g,{rev:g.rev,k,a,b},t);
test('Vanhaa tilaa ei pyyhitä eikä sen lukua vaihdeta päivityksessä',()=>{
 const g=create43(at,123); g.chronicle.next=3;g.stock.ore=84000;
 const id=chaptersFor(g)[3].id;
 assert.throws(()=>order(g,'build46',0,1));
 enable46(g,at);const clone=structuredClone(g);enable46(g,at+50000);
 assert.deepEqual(g,clone);assert.equal(g.stock.ore,84000);assert.equal(chaptersFor(g)[3].id,id);
});
test('Kylästä retkelle: ensimmäinen tehtävä ei odota linnan korotusta',()=>{
 const g=create46(at,123);
 assert.equal(chaptersFor(g)[0].id,'recruit');assert.equal(g.bag[SPEAR43],1);
 order(g,'people','ember');order(g,'build46',0,1);
 assert.equal(g.strategy46.people,'ember');
 const before=structuredClone(g);
 assert.throws(()=>order(g,'hire46',SPEAR43,2,at+19999));assert.deepEqual(g,before);
 order(g,'hire46',SPEAR43,2,at+20000);order(g,'claim40','recruit');
 assert.equal(g.level.castle,1);assert.equal(g.ready[SPEAR43],2);
 assert.equal(g.chronicle.next,1);assert.equal(chaptersFor(g)[1].id,'reserve');
 assert.throws(()=>order(g,'people','iron'));
});
test('Luovutus ei monista kortteja tai nollaa tähtiä. Uusi kausi nollaa rakennukset.',()=>{
 const g=create46(at,124);g.bag[SPEAR43]=8;
 order(g,'star46',SPEAR43,2);order(g,'star46',SPEAR43,3);
 order(g,'build46',0,1);order(g,'hire46',SPEAR43,2,at+20000);
 order(g,'resetWorld44',String(g.seed),'LUOVU',at+30000);
 assert.equal(g.strategy46.started,at);assert.equal(g.strategy46.stars[SPEAR43],3);
 assert.equal(g.bag[SPEAR43],8);assert.equal(g.ready[SPEAR43],0);
 assert.equal(weekly46(g).lines[0].level,0);
 nextSeason43(g,at+100000,2);assert.equal(g.strategy46.started,at+100000);
 assert.equal(g.strategy46.stars[SPEAR43],3);assert.equal(weekly46(g).lines[0].level,0);
});
