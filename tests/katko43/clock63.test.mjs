import test from 'node:test';
import assert from 'node:assert/strict';
import * as cycle from '../../src/katko/cycle41.mjs';

const local = (h,m=0,s=0) => new Date(2026,0,15,h,m,s).getTime();
const session = () => ({g:{strategy46:{daily47:{next:1_900_000_000_000}},day:6,ap:4,last:123},cv:{options:{yaw:.22,pitch:.76}}});

test('strategy reads local wall time each frame, even after async enrollment and sleep',t=>{
  t.mock.timers.enable({apis:['Date'],now:local(23,59,30)});
  const s=session(), g=s.g, before=structuredClone(g);
  s.g=null;
  cycle.timeFrame41(s,100);
  s.g=g;
  cycle.timeFrame41(s,200);
  assert.equal(s.sun41.time,'23:59');
  assert.equal(s.sun41.name,'Yö');
  assert.ok(Math.abs(s.cv.options.hour-(23+59.5/60))<1e-10);
  assert.equal(s.cv.options.azimuth,s.sun41.azimuth);
  t.mock.timers.tick(30_000);
  cycle.timeFrame41(s,201);
  assert.equal(s.sun41.time,'00:00');
  assert.equal(s.cv.options.hour,0);
  t.mock.timers.setTime(local(12,1)+86_400_000);
  cycle.timeFrame41(s,201+cycle.period41);
  assert.equal(s.sun41.time,'12:01');
  assert.equal(s.sun41.night,0);
  assert.deepEqual(g,before);
});

test('real → manual midnight → fast cycle → real only changes the visual clock',t=>{
  t.mock.timers.enable({apis:['Date'],now:local(16,45)});
  const s=session(), before=structuredClone(s.g);
  cycle.timeFrame41(s,0);
  cycle.changeClock41(s.clock41,0,100);
  t.mock.timers.tick(60_000);
  cycle.timeFrame41(s,60_100);
  assert.equal(s.sun41.time,'00:00');
  cycle.changeClock41(s.clock41,'auto',60_100);
  cycle.timeFrame41(s,60_100+cycle.period41/4);
  assert.equal(s.sun41.time,'06:00');
  cycle.changeClock41(s.clock41,'real',300_000);
  cycle.timeFrame41(s,300_001);
  assert.equal(s.sun41.time,'16:46');
  assert.deepEqual(s.g,before);
});

test('strategy menu marks one choice, closes on click and can return to local time',t=>{
  t.mock.timers.enable({apis:['Date'],now:local(10,12)});
  const s=session();
  let closed=0;
  s.close=()=>closed++;
  const rows=()=>{
    const list=[];
    cycle.clockRows41(s,(title,desc,fn,on)=>list.push({title,fn,on}));
    return list;
  };
  cycle.timeFrame41(s,0);
  const checked=()=>rows().filter(r=>r.on).map(r=>r.title);
  assert.deepEqual(checked(),['Paikallisaika']);
  for(const [name,time] of [['Aamu','06:00'],['Päivä','12:00'],['Ilta','18:00'],['Yö','00:00'],['Paikallisaika','10:12']]){
    rows().find(r=>r.title===name).fn();
    cycle.timeFrame41(s,performance.now());
    assert.deepEqual(checked(),[name]);
    assert.equal(s.sun41.time,time);
  }
  assert.equal(closed,5);
});

test('real dawn and dusk light the terrain before full sun; midnight stays cool and readable',async t=>{
  const {DirectionalLight,HemisphereLight}=await import('three');
  const {mapLight}=await import('../../src/katko/wet37-light.mjs');
  const sun=new DirectionalLight(),sky=new HemisphereLight(0xcce3ff,0xb59683,1.5);
  const light=mapLight(sun,sky),s=session();
  t.mock.timers.enable({apis:['Date'],now:local(0)});
  function sample(hour,wet=0){
    t.mock.timers.setTime(local(hour));
    cycle.timeFrame41(s,0);
    light.update(s.cv.options,wet);
    const {mapKey,mapFill,sunOffset}=light.uniforms;
    return {key:mapKey.value.clone(),fill:mapFill.value.clone(),dx:sunOffset.value.x};
  }
  const night=sample(0),dawn=sample(6),day=sample(12),rain=sample(12,1),dusk=sample(18);
  assert.ok(night.key.b>night.key.r && night.fill.b>night.fill.r && night.fill.r>0);
  assert.ok(dawn.dx<0 && dusk.dx>0);
  for(const light of [dawn,dusk]){
    assert.ok(light.key.r>light.key.b);
    assert.ok(light.fill.g>night.fill.g && light.fill.g<day.fill.g);
    assert.ok(light.key.g>night.key.g && light.key.g<day.key.g);
  }
  assert.ok(rain.key.g<day.key.g);
});

test('city moonlight follows the panned sky at local midnight and disappears at noon',async t=>{
  // Hold atlas decoding: the sky and its composited moon need no images.
  globalThis.ART={};globalThis.Image=class {decode(){return new Promise(()=>{})}};
  t.after(()=>{delete globalThis.ART;delete globalThis.Image});
  const {heavens41,twilight41}=await import('../../src/katko/lighting41.mjs');
  t.mock.timers.enable({apis:['Date'],now:local(0)});
  const s=session(),g={people:'vale',plots:{},level:{castle:0}};
  const boxes={market40:{x:369-170,y:304,w:182,h:59}};
  const discs=[],stack=[],grad=()=>({addColorStop(){}});
  let m;
  const c={canvas:{width:620,height:540},save(){stack.push({...m})},restore(){m=stack.pop()},
    resetTransform(){this.setTransform(1,0,0,1,0,0)},getTransform(){return m},
    setTransform(a,b,c,d,x,y){m={a,d,x,y}},scale(x,y){m.a*=x;m.d*=y},
    translate(x,y){m.x+=m.a*x;m.y+=m.d*y},createLinearGradient:grad,createRadialGradient:grad,
    beginPath(){},fillRect(){},fill(){},arc(x,y,r){if(r>=10)discs.push([m.x+x*m.a,m.y+y*m.d])}};
  function city(){
    discs.length=0;
    cycle.timeFrame41(s,0);
    c.setTransform(1,0,0,1,-170,0);
    heavens41(c,g.people,0,s.sun41);
    c.resetTransform();
    twilight41(c,boxes,g,0,s.sun41);
    assert.equal(stack.length,0);
  }
  city();
  assert.equal(discs.length,2);
  assert.deepEqual(discs[1],discs[0]);
  t.mock.timers.setTime(local(12));
  city();
  assert.equal(discs.length,1);
});

test('classic retains the noon-based 12-minute loop and the original presets',t=>{
  t.mock.timers.enable({apis:['Date'],now:local(23,30)});
  const s=session();
  delete s.g.strategy46;
  cycle.timeFrame41(s,100);
  assert.equal(s.sun41.time,'12:00');
  cycle.timeFrame41(s,100+cycle.period41/4);
  assert.equal(s.sun41.time,'18:00');
  const names=[];
  cycle.clockRows41(s,name=>names.push(name));
  assert.deepEqual(names,['Automaattinen','Aamu','Päivä','Ilta','Yö']);
  cycle.changeClock41(s.clock41,0,200_000);
  cycle.timeFrame41(s,300_000);
  assert.equal(s.sun41.time,'00:00');
});

test('demo map inspection is temporary; the next normal frame uses the wall clock',t=>{
  t.mock.timers.enable({apis:['Date'],now:local(16,30)});
  const s={...session(),map:true,demo:true,dev:true};
  cycle.timeFrame41(s,1);
  Object.assign(s.cv.options,{hour:2,azimuth:88});
  cycle.timeFrame41(s,2);
  assert.equal(s.sun41.time,'02:00');
  assert.equal(s.cv.options.azimuth,88);
  s.dev=false;
  cycle.timeFrame41(s,3);
  assert.equal(s.sun41.time,'16:30');
  assert.equal(s.cv.options.azimuth,s.sun41.azimuth);
});
