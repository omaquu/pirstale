import test from 'node:test';
import assert from 'node:assert/strict';
import {bookLayout46, price46} from '../../src/katko/bookLayout46.mjs';
test('Seitsemän kuvitettua värväyslinjaa ja pirstalepöytä eivät osu toisiinsa',()=>{
 for(const [w,h] of [[320,490],[390,740],[704,315],[960,520],[1440,840],[2560,1200]]){
  const {cells,foot}=bookLayout46(w,h);
  assert.equal(cells.length,8);
  for(const [i,a] of cells.entries()){
   assert.ok(a.x>=0&&a.y>=0&&a.x+a.w<=w&&a.y+a.h<=foot&&a.h>=44,JSON.stringify(a));
   for(const b of cells.slice(i+1))assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y);
  }
 }
});
test('Hinnat ovat Kätkön kuparia, eivät tilikultaa',()=>{
 assert.equal(price46({gold:3,food:1},2),'6 kuparia · 2 evästä');assert.equal(price46({ore:1,crystal:0}),'1 malmi');
});
