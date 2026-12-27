import test from 'node:test';
import assert from 'node:assert/strict';
import {create46,dispatch42,create43,nextSeason43} from '../../src/katko/realm42.mjs';
import {budget,trail} from '../../src/katko/travel35.mjs';
import {coords,startSites,site} from '../../src/katko/land.mjs';
import {takePost42,release42} from '../../src/katko/roster42.mjs';
const now=Date.parse('2026-03-28T12:00Z'), midnight=Date.parse('2026-03-28T22:00Z');
const send=(g,k,a,b,t=g.last)=>dispatch42(g,{rev:g.rev,k,a,b},t);
const sync=(g,t)=>send(g,'sync',null,null,t);
function fresh(){
 const g=create46(now,125);send(g,'build46',0,1);send(g,'hire46',24,6,now+20000);
 send(g,'transfer43',[-1,1,24,0],g.home);
 return g;
}
function ride(g){
 const [x,y]=coords(g.at);
 for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]){
  const id=`${x+dx},${y+dy}`;
  if(site(x+dx,y+dy,g.seed))continue;
  const path=trail(g,g.at,id);if(path.length!==1||path[0].id!==id)continue;
  const before=g.ap;send(g,'travel',id);assert.equal(g.ap,before-path[0].n);return;
 }
 assert.fail('Lähtöruutu tarvitsee vapaan naapurin');
}
const day=86400000, dawn=now+day;
test('Omat 24 h perustamisesta, ei käsin päätettävää vuoroa tai Suomen keskiyön täyttöä',()=>{
 let g=fresh();ride(g);const left=g.ap,food=g.stock.food;
 assert.equal(g.strategy46.daily47.next,dawn);
 for(const k of ['endday','rest','day','campday','dawn47'])assert.throws(()=>send(g,k));
 assert.equal(g.stock.food,food);
 g=JSON.parse(JSON.stringify(g));sync(g,midnight);sync(g,dawn-1);
 assert.equal(g.day,1);assert.equal(g.ap,left);
 sync(g,dawn);assert.equal(g.ap,budget(g));assert.equal(g.day,2);assert.equal(g.aiDay.dayId,2);
 const invaders=structuredClone(g.invaders);ride(g);const after=g.ap;sync(g,dawn+100);
 assert.equal(g.ap,after);assert.deepEqual(g.invaders,invaders);
 sync(g,dawn+day-1);assert.equal(g.ap,after);
 sync(g,dawn+day);assert.equal(g.day,3);assert.equal(g.ap,budget(g));
});
test('Poissaolo ei kasaa liikettä eikä hyökkäyksiä, seuraava raja pysyy samana',()=>{
 const g=fresh();ride(g);sync(g,now+day*8+23456);
 assert.equal(g.day,2);assert.equal(g.aiDay.dayId,2);assert.equal(g.ap,budget(g));
 assert.equal(g.strategy46.daily47.next,now+9*day);
});
test('Odottava puolustus ei katoa, pisteet palautuvat automaattisesti ratkaisun jälkeen',()=>{
 const g=fresh();ride(g);const left=g.ap;g.pending.push({at:g.home,hero:null});
 sync(g,dawn);assert.equal(g.day,1);assert.equal(g.ap,left);assert.equal(g.pending.length,1);
 g.pending=[];sync(g,dawn+5);assert.equal(g.ap,budget(g));assert.equal(g.day,2);
});
test('Vanha jo päätetty päivä ei saa toista tekoälyvuoroa siirtymässä',()=>{
 const g=fresh();g.strategy46.daily47={next:midnight,closed:true,left:{}};g.ap=0;g.day=g.aiDay.dayId=2;
 sync(g,midnight);assert.equal(g.ap,0);sync(g,dawn);assert.equal(g.ap,budget(g));assert.equal(g.day,2);
});
test('Kaksi eri partiota liikkuu omilla pisteillään, valinta ja uudelleennimeäminen eivät täytä niitä',()=>{
 const g=fresh();const fort=startSites(g.seed).find(p=>p.kind==='fort'&&p.id!==g.home);
 g.owners[fort.id]='player';takePost42(g,fort.id);
 const a=g.leader,b=g.posts42[1].scout;
 assert.ok(b!=null);ride(g);const left=g.ap;send(g,'hero',b);assert.equal(g.ap,budget(g,b));
 ride(g);const second=g.ap;send(g,'hero',a);assert.equal(g.ap,left);assert.equal(g.wings[0].ap,second);
 assert.throws(()=>send(g,'endday'));assert.equal(g.ap,left);assert.equal(g.wings[0].ap,second);
 sync(g,dawn);assert.equal(g.ap,budget(g,a));assert.equal(g.wings[0].ap,budget(g,b));
});
test('Kotiinkutsu päättää kyseisen partion liikkeen, roolinvaihto ja luovutus eivät palauta sitä',()=>{
 const g=fresh();send(g,'travel',startSites(g.seed).find(s=>s.kind==='chest').id);
 send(g,'recallmap');assert.equal(g.ap,0);send(g,'swap43',g.home);assert.equal(g.ap,0);
 send(g,'resetWorld44',String(g.seed),'LUOVU');assert.equal(g.ap,0);
 send(g,'resetWorld44',String(g.seed),'LUOVU');assert.throws(()=>send(g,'endday'));
 nextSeason43(g,g.last,2);assert.equal(g.ap,budget(g));
});
test('Edellisen version tallenne ei saa uutta liikettä kesken päivää, 0.45 toimii kuten ennen',()=>{
 const g=fresh();delete g.strategy46.daily47;g.ap=3;sync(g,g.last+100);assert.equal(g.ap,3);
 const old=create43(now,125);send(old,'endday');send(old,'endday');assert.equal(old.day,3);
});
test('Uuden kauden viikko alkaa alusta mutta päivän kellonaika säilyy',()=>{
 const g=fresh();nextSeason43(g,now+8*day+1234567,2);
 assert.equal(g.strategy46.started,now+8*day+1234567);
 assert.equal(g.strategy46.daily47.next,now+9*day);
 sync(g,now+9*day);
 assert.equal(g.strategy46.daily47.next,now+10*day);
});
test('Vanha kotiinkutsuvahvistus ei syö uutta päivää',()=>{
 const g=fresh();ride(g);const at=g.at, stale=g.strategy46.daily47.next;
 sync(g,dawn);assert.throws(()=>send(g,'recallmap',stale),/vaihtui/);
 assert.equal(g.ap,budget(g));assert.equal(g.at,at);
});
