import test from 'node:test';
import assert from 'node:assert/strict';
import {create43,create46,dispatch42} from '../../src/katko/realm42.mjs';
import {plan43,transfer43} from '../../src/katko/muster43.mjs';
import {reserve42} from '../../src/katko/roster42.mjs';
import {reserveBands46} from '../../src/katko/rank46.mjs';

const send=(g,a)=>dispatch42(g,{rev:g.rev,k:'transfer43',a,b:g.home},g.last).reply;
function world(guard=[],scout=[],reserve=[]){
  const g=create46(1800000000000,731);
  for(const [h,groups] of [[g.posts42[0],guard],[g,scout],[null,reserve]]){
    for(const [id,n=1,rune] of groups){
      g.ready[id]+=n;g.bag[id]=1;
      if(h){h.army.push(id);h.troops42[id]=n;if(rune)h.runes[id]=rune}
    }
  }
  return g;
}
function reject(g,a){
  const before=structuredClone(g);
  assert.ok(plan43(g,a,g.home).error,JSON.stringify(a));
  assert.throws(()=>send(g,a),e=>e.constructor===Error);
  assert.deepEqual(g,before);
}

test('Exact reserve, guard and scout transfers move only the selected quantity, once per revision',()=>{
  const g=world([[0]],[[1]],[[24,10]]),rev=g.rev;
  for(const [step,[a,guard,scout,reserve]] of [
    [[-1,0,24,6,6],6,0,4],[[0,1,24,3,3],3,3,4],[[1,-1,24,0,2],3,1,6],
    [[-1,1,24,5,6],3,7,0],[[1,0,24,1,7],10,0,0],[[0,-1,24,0,10],0,0,10],
  ].entries()){
    const before=structuredClone(g),p=plan43(g,a,g.home);
    assert.equal(p.error,undefined);assert.deepEqual(g,before);
    assert.equal(send(g,a),p.label);
    assert.equal(g.rev,rev+step+1);
    assert.deepEqual([g.posts42[0].troops42[24]??0,g.troops42[24]??0,reserve42(g,24)],[guard,scout,reserve]);
    assert.equal(g.ready[24],10);
  }
});
// The deck requests a maximum preview; four-field orders from older clients
// continue to use their original automatic split.
const maximum=(g,...a)=>plan43(g,a,g.home,true);
test('Legal maximum observes caps, last guard, rune ownership and swap space',()=>{
  const g=world([[24,6,'guard']],[[24,2],[0]],[[1,8]]);
  assert.equal(maximum(g,0,1,24,0).max,5);
  assert.equal(maximum(g,0,-1,24,0).max,5);
  assert.equal(maximum(g,-1,1,1,2).max,8);
  assert.equal(maximum(g,0,1,24,1).max,6);
  send(g,[0,1,24,1,3]);
  assert.deepEqual(g.posts42[0].troops42,{24:3});
  assert.deepEqual(g.posts42[0].runes,{24:'guard'});
  send(g,[0,1,24,1,3]);
  assert.deepEqual(g.posts42[0].troops42,{0:1});
  assert.deepEqual(g.runes,{24:'guard'});
  const full=world([[24,4],[0],[1],[2],[3],[4],[5]],[[6],[7],[8],[9],[10],[11],[12]]);
  const p=maximum(full,0,1,24,0);
  assert.deepEqual([p.min,p.max],[4,4]);
  reject(full,[0,1,24,0,2]);
  send(full,[0,1,24,0,4]);
  assert.equal(full.troops42[24],4);assert.equal(full.posts42[0].troops42[6],1);
  const twin=world([[24,4,'guard'],[0]],[[24,1,'swift']]);
  assert.equal(maximum(twin,0,1,24,2).max,3);
  reject(twin,[0,1,24,2,4]);
  send(twin,[0,1,24,2,3]);
  assert.deepEqual(twin.runes,{24:'swift'});assert.deepEqual(twin.posts42[0].runes,{24:'guard'});
  const capped=world([[24,5],[0]],[[24,10]]);
  assert.equal(maximum(capped,0,1,24,6).max,2);
  reject(capped,[0,1,24,6,3]);send(capped,[0,1,24,6,2]);
  assert.equal(capped.troops42[24],12);assert.equal(capped.posts42[0].troops42[24],3);
});
test('Malformed, stale, unavailable, away, over-cap and mixed-rank transfers have no side effects',()=>{
  const g=world([[24,6]],[[24,2]],[[24,5]]);
  const post=g.posts42[0];post.guardRanks46={24:2};g.strategy46.promoted={24:{2:8}};
  assert.deepEqual(reserveBands46(g,24),[0,3,2,0]);
  assert.equal(maximum(g,-1,0,24,0).max,2);assert.equal(maximum(g,-1,1,24,1).max,3);
  for(const n of [0,-1,null,undefined,1.1,'1',true,{},NaN,Infinity,Number.MAX_SAFE_INTEGER+1,3])reject(g,[-1,0,24,0,n]);
  for(const a of [[0,0,24,4,1],[0,1,24,0,1],[-1,0,24,7,1],[-1,1,24,3,1,1],[0,-1,24,0,7],[0,-1,24,0,6]])reject(g,a);
  const cmd={k:'transfer43',a:[-1,0,24,0,2],b:g.home,rev:g.rev};
  dispatch42(g,cmd,g.last);const before=structuredClone(g);
  assert.throws(()=>dispatch42(g,cmd,g.last),/Tilanne/);assert.deepEqual(g,before);
  reject(g,cmd.a);reject(g,[-1,0,24,0,1]);
  assert.deepEqual(reserveBands46(g,24),[0,3,0,0]);
  g.at='0,0';reject(g,[-1,1,24,0,1]);reject(g,[1,-1,24,0,1]);
  send(g,[0,-1,24,0,2]);assert.deepEqual(reserveBands46(g,24),[0,3,2,0]);
});
test('Classic saves and older four-field orders keep automatic first and last splits',()=>{
  const classic=create43(0,731);classic.bag[24]=6;classic.ready[24]=5;
  reject(classic,[-1,0,24,0,2]);
  for(const g of [classic,world([],[],[[24,5]])]){
    send(g,[-1,0,24,0]);assert.equal(reserve42(g,24),1);
    send(g,[0,1,24,0]);assert.equal(g.troops42[24],1);
  }
});
import {ink} from '../../src/katko/ink35.mjs';
import {formation40,drop40} from '../../src/katko/formation40.mjs';
import {enableSoldiers} from '../../src/katko/force35.mjs';

// Draw the real HUD hit list without loading images in Node. Confirmations run
// the same serialized command through dispatch42; no optimistic roster edits.
function deck(width=390,height=844){
  enableSoldiers();globalThis.ART={};globalThis.Path2D=class {};
  const gradient=()=>({addColorStop(){}});
  const c=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(target,key)=>target[key]??(()=>{})});
  const sent=[],g=world([[24,6],[1]],[[0,4],[2]],[[24,7]]);
  const s={g,areas:[],mx:-500,my:-500,focus:-1,reduce:true,send(k,a,b){
    sent.push([k,a,b]);return dispatch42(g,{rev:g.rev,k,a,b},g.last);
  }};
  function draw(){
    const u=ink({width,height,getContext:()=>c},s);u.face=()=>{};
    formation40(s,u);return u;
  }
  const hit=name=>{const a=s.areas.find(a=>a.title===name);assert.ok(a,name);return a};
  const slot=(from,i)=>s.areas.find(a=>a.drag40?.from===from&&a.drag40.i===i);
  function drag(from,dest){s.drag40={data:from.drag40};drop40(s,dest.x+dest.w/2,dest.y+dest.h/2);s.drag40=null}
  draw();return {s,g,sent,draw,slot,drag,hit};
}

test('Normal drag and tap use exact maximum; Shift opens before dispatch',()=>{
  const {s,g,sent,draw,slot,drag,hit}=deck();
  drag(slot(0,0),s.deck43.rows[1].slots[5]);
  assert.deepEqual(sent[0],['transfer43',[0,1,24,5,6],g.home]);
  draw();slot(1,5).fn();draw();hit('Reservi').fn();
  assert.deepEqual(sent[1],['transfer43',[1,-1,24,0,6],g.home]);
  draw();hit('Reservi').fn();draw();s.shift59=true;
  drag(slot(-1,0),s.deck43.rows[0].slots[2]);
  assert.equal(s.amount59.max,12);assert.equal(sent.length,2);
});
test('Touch quantity choice and Shift tap on source or target arm the same dialog',()=>{
  for(const mode of ['touch','source','target']){
    const {s,sent,draw,slot,hit}=deck();
    s.shift59=mode==='source';slot(1,0).fn();draw();
    if(mode==='touch'){
      assert.ok(!s.preview59,'the card loupe must not cover the quantity control or destination');
      hit('Valitse määrä').fn();draw();
    }
    s.shift59=mode==='target';hit('Reservi').fn();
    assert.equal(s.amount59.max,4);assert.deepEqual(sent,[]);
  }
});
test('Slider uses screen coordinates, captures all hits, clamps, cancels and confirms only once',async()=>{
  for(const [w,h] of [[320,400],[390,844],[844,285],[1440,900]]){
    const {s,g,sent,draw,slot,drag,hit}=deck(w,h);
    function open(){
      s.shift59=true;drag(slot(0,0),s.deck43.rows[1].slots[5]);s.shift59=false;
      assert.equal(s.amount59.max,6);
    }
    open();
    const {amount59}=await import('../../src/katko/amount59.mjs');
    const show=()=>amount59(s,draw());show();
    assert.ok(!s.areas.some(a=>a.drag40||a.title==='Reservi'));
    assert.ok(s.areas.every(a=>a.panel53) && s.areas.some(a=>a.w===w&&a.h===h),'even the dimmer blocks town pan');
    for(const a of s.areas)assert.ok(a.x>=0&&a.y>=0&&a.x+a.w<=w&&a.y+a.h<=h,a.title);
    const slider=s.areas.find(a=>a.slider).slider;
    slider.set(-1);assert.equal(s.amount59.amount,1);
    slider.set(w+1);assert.equal(s.amount59.amount,6);
    slider.set(w/2);assert.equal(s.amount59.amount,4);
    hit('Kaikki').fn();assert.equal(s.amount59.amount,6);
    hit('Peru').fn();assert.equal(s.amount59,null);assert.deepEqual(sent,[]);
    draw();open();show();hit('−').fn();show();
    const confirm=hit('Siirrä').fn;confirm();confirm();
    assert.deepEqual(sent,[['transfer43',[0,1,24,5,5],g.home]]);
    assert.equal(g.posts42[0].troops42[24],1);
    assert.equal(g.troops42[24],5);
    draw();openStale();
    function openStale(){
      s.shift59=true;slot(1,5).fn();draw();hit('Reservi').fn();show();
      const ok=hit('Siirrä').fn;g.rev++;ok();assert.equal(sent.length,1);
    }
  }
});
