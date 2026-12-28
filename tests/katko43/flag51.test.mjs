import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareEnlist43} from '../../src/katko/enlist43.mjs';

import {flagMenu51} from '../../src/katko/flagView51.mjs';
import {symbols51,validateFlag51} from '../../src/katko/flag51.mjs';

test('Oma lippu: kaupungin luonnos lähetetään vain vahvistuksesta, myös indeksillä nolla',()=>{
  const commands=[],saved=Object.freeze({color:5,symbol:4});
  const s={m:{tab:'flag51'},g:{strategy46:{flag51:saved}},send:(...args)=>commands.push(args),close:()=>{s.m=null}};
  function read(){
    const rows=[];
    const {title,sub}=flagMenu51(s,(title,desc,fn)=>rows.push({title,desc,fn}));
    assert.ok(title&&sub);return rows;
  }
  const click=name=>read().find(r=>r.title.startsWith(name)).fn();
  click('Vaihda väri');click('Vaihda tunnus');
  assert.equal(commands.length,0);assert.equal(s.g.strategy46.flag51,saved);
  s.m={tab:'flag51'}; // Peruutettu ja avattu uudelleen
  click('Vaihda väri');s.busy=true;click('Vaihda tunnus');click('Vahvista lippu');s.busy=false;
  assert.equal(commands.length,0);
  click('Vahvista lippu');assert.deepEqual(commands[0].slice(0,3),['flag51',0,4]);
  assert.ok(s.m);commands[0][3]();assert.equal(s.m,null);
});

test('Oma lippu: partion päivitys ei hukkaa valintaa eikä siirrä sitä toiselle tilille tai kaudelle',()=>{
  const s={};prepareEnlist43(s,'a',1);
  const flag={color:2,symbol:4};s.enrolling.flag51=flag;
  prepareEnlist43(s,'a',1);assert.deepEqual(s.enrolling.flag51,flag);
  prepareEnlist43(s,'b',1);assert.notDeepEqual(s.enrolling.flag51,flag);
  s.enrolling.flag51=flag;prepareEnlist43(s,'b',2);assert.notDeepEqual(s.enrolling.flag51,flag);
});

test('Oma lippu: vahvistus on mahdollinen myös oletuslipulla ilman sankarien automaattivalintaa',()=>{
  const s={};prepareEnlist43(s,null,1);
  assert.deepEqual(s.enrolling.flag51,{color:0,symbol:0});
  assert.equal(s.enrolling.guard,undefined);assert.equal(s.enrolling.scout,undefined);
});

test('Oma lippu: hyväksy vain värin ja tunnuksen sallitut indeksit',()=>{
  assert.deepEqual(symbols51.slice(0,6),['Pohjantähti','Ikikuusi','Kuunsirppi','Haukka','Kruunu','Majakka']);
  assert.equal(new Set(symbols51).size,12);
  for(let color=0;color<6;color++)for(let symbol=0;symbol<12;symbol++)assert.equal(validateFlag51({color,symbol}),true);
  for(const x of [-1,6,0.2,NaN,null,undefined,'1',true,{},[]]){
    assert.equal(validateFlag51({color:0,symbol:x===6?12:x}),false);
    assert.equal(validateFlag51({color:x,symbol:0}),false);
  }
  for(const x of [undefined,null,[],0,'',Object.create({color:0,symbol:0}),{color:1,symbol:2,extra:true}])assert.equal(validateFlag51(x),false);
});
