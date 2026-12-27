import test from 'node:test';
import assert from 'node:assert/strict';
import {sky41} from '../../src/katko/cycle41.mjs';
import {directions52,railLayout52,lightInfo52} from '../../src/katko/wayfinder52.mjs';
test('Kumpikin puoli: sama pystyrivi, yksi suora vaihto, ei turhia valikoita',()=>{
 for(const map of [false,true]){
  const s={map,swap(){s.map=!s.map},open:k=>s.tab=k,center:()=>s.centered=true};
  const links=directions52(s);
  assert.deepEqual(links.slice(0,2).map(b=>b.name),['Kaupunki','Retkikartta']);
  assert.equal(links.filter(b=>b.active).length,1);
  assert.ok(!links.some(b=>['Kohteet','Valikko','Valaistus'].includes(b.name)));
  links.find(b=>b.name==='Vahvistukset').run();assert.equal(s.tab,'craft');
  links.find(b=>b.active).run();assert.equal(s.map,map);
  links.find(b=>b.name===(map?'Kaupunki':'Retkikartta')).run();assert.notEqual(s.map,map);
  for(const [w,h] of [[230,486],[390,590],[640,174],[900,480],[1440,585],[2200,880]]){
   const v=railLayout52(w,h,8,links.length,true);
   assert.ok(v.x>=0&&v.x+v.w<=w&&v.y+v.h<=h&&v.cell>=34);
   assert.ok(v.cell*v.visible<=v.h && v.visible>=2);
  }
 }
});
test('Kylän kello selittää vain kosmeettisen vaikutuksen, ei käsisäätöä',()=>{
 for(const h of [0,6,12,18]){
   const sky=sky41(h),text=lightInfo52(sky);
   assert.ok(text.includes(sky.time)&&text.includes(sky.name));
   assert.match(text,/ei muuta/i);
 }
});
