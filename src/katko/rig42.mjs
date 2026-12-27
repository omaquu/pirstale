import {surma52,surmaBind,surmaWeight} from './surma52.mjs';
import {aurora42,auroraWeight,auroraBind} from './aurora42.mjs';
// LuuPaja 0.44 · Kuunruukki/rig35.mjs (local snapshot, Katko module paths).
import {snake42,prepareSnake42,snakeWeight42,snakeRoot42} from './rig42-snake.mjs';
import {toad42,toadWeight42,toadRoot42} from './rig42-toad.mjs';
// IDOL-35. Bind coordinates: +X forward, +Y up, ±Z flanks. Keep packed indices stable.
export function prepare35(bytes,id){
 if(id===8)return prepareSnake42(bytes);
 if(id!==3)return bytes;
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),free=[[],[]];
 const put=(o,x,y,z)=>[x,y,z].forEach((a,i)=>v.setInt16(o+i*2,Math.round(a*32767),true));
 for(let o=0;o<bytes.length;o+=20){
  if(bytes[o+9]<17){free[+(o>=32768*20)].push(o);continue}
  const x=v.getInt16(o,true)/32767,y=v.getInt16(o+2,true)/32767,z=v.getInt16(o+4,true)/32767,s=Math.sign(z);
  // Four medial gold curls: seat the bases on the existing branches instead of deleting them.
  if(y>.27&&Math.abs(z)<.03){
   if(x<0)put(o,x,y-.016,z+s*.073);
   else put(o,x+.017,y-.057,z+s*.022);
  }
  // Two more outer fragments end above the main beam.
  if(x>.2&&x<.27&&y>.26&&Math.abs(z)<.08)put(o,x,y-.078,z-s*.016);
 }
 // Join the detached rear antler fan to the forehead. Reuse only sub-discard slots,
 // separately per LOD. Two intertwined strands, taper and gold/ivory highlights.
 for(const [lod,slots] of free.entries())for(const s of [-1,1])for(let i=0;i<112;i++){
  const o=slots.pop();if(o===undefined)break;
  const t=i/111,h=Math.sin(t*Math.PI),a=i*2.4+lod*3,r=.002+t*.003;
  put(o,.144+.22*t,.216-.043*t-.006*h+r*Math.cos(a),s*(.048-.009*t+.018*h+r*Math.sin(a)));
  const shine=Math.cos(a)>.15;
  bytes.set([...(shine?[253,225,139]:[159,93,30]),244,157,154,154,0,0,0,127,0,Math.round(Math.cos(a)*127),Math.round(s*Math.sin(a)*127)],o+6);
 }
 return bytes;
}
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
function smooth(a,b,t){const f=clamp((t-a)/(b-a));return f*f*(3-2*f)}
import {stag41,stagRoot41,stagWeight41} from './rig42-stag.mjs';
import {roster41,rosterRoot41,rosterWeight41} from './rig42-roster.mjs';
import {fox44,foxWeight44,foxRoot44} from './rig42-fox.mjs';
import {ankles44,ankleWeight44} from './rig42-ankles.mjs';
export function makeRig35(id){
 if(!Number.isInteger(id)||id<0||id>=24)throw Error('Mallia ei tueta');
 const d=id===5?aurora42():id===1?owlRig():id===3?stag41():id===6?fox44():id===7?toad42():id===8?snake42():ankles44(id)??roster41(id);
 d.layout=44;return d;
}
function owlRig(){
 const bones=[];
 function bone(name,parent,p,axis='z',min=-40,max=40,pair=-1){bones.push({name,parent,p,axis,min,max,pair})}
 bone('Runko',-1,[0,0,0]);bone('Kallo',0,[.24,.23,0]);
 for(const s of [1,-1]){
  const side=s>0?' · O':' · V',i=bones.length,j=i+s*3;
  bone('Olkapää'+side,0,[.16,.15,s*.125],'x',-95,95,j);
  bone('Ranne'+side,i,[-.09,-.04,s*.155],'x',-48,48,j+1);
  bone('Sulat'+side,i+1,[-.29,-.23,s*.12],'x',-45,45,j+2);
 }
 const actions={1:[[0,0],[.18,-12],[.76,-12],[1,0]]};
 const dive={0:[[0,0],[.24,10],[.47,-21],[.61,-13],[.82,5],[1,0]],1:[[0,0],[.19,-14],[.5,-8],[.71,12],[1,0]]};
 for(let i=2;i<8;i++){
  const side=i<5?1:-1,k=(i-2)%3;
  dive[i]=[[0,0],[.2,44],[.39,7],[.59,21],[.74,53],[.89,8],[.94,0]].map(([t,q])=>[+(t+k*.025).toFixed(3),-side*q*[1,.48,.21][k]||0]);
  actions[i]=strokes.map(([t,beat])=>[+(t+.035*k).toFixed(3),-side*(k?beat*.32-6*smooth(0,.18,t)*(1-smooth(.755,.92,t)):beat)||0]);
 }
 return {version:35,id:1,bones,paint:{},clips:{idle:{name:'Lepo',duration:3,tracks:{}},walk:{name:'Lento',duration:1.2,tracks:{}},attack:{name:'Huurrepyörre',duration:2.4,tracks:actions},dive:{name:'Syöksy',duration:1.32,tracks:dive},hit:{name:'Osuma',duration:.62,tracks:{0:[[0,0],[.21,9],[.55,-4],[1,0]],1:[[0,0],[.16,19],[.48,-9],[1,0]]}},return:{name:'Palautus',duration:.65,tracks:{}}}};
}
function weight(id,x,y,z,index){
 if(id===5)return auroraWeight(x,y,z,index);
 if(id===6)return foxWeight44(x,y,z,index);
 if(id===7)return toadWeight42(x,y,z,index);
 if(id===8)return snakeWeight42(x,y,z,index);
 if(id===3)return stagWeight41(x,y,z);
 if(id!==1)return ankleWeight44(id,x,y,z,index)??rosterWeight41(id,x,y,z);
 // Folded wings trail back along -X/-Y. The head and chest must never split at Z=0.
 const d=Math.abs(z),base=z>0?2:5,reach=.31-x-y;
 if(y>.32||x>.245&&y>.20||x>.31&&y>.10)return [1,0,1];
 const mantle=smooth(.105,.165,d)*smooth(.315,.12,x)*smooth(.31,.17,y)*smooth(-.36,-.22,y);
 const fan=smooth(-.045,-.265,x)*smooth(.015,.095,d);
 const influence=Math.max(mantle,fan,smooth(-.25,-.36,x));
 if(influence<.001)return [1,0,smooth(.15,.295,y)*smooth(-.015,.21,x)];
 const i=reach>.72?base+2:reach>.33?base+1:base;
 if(influence<.995)return [i,0,influence];
 if(reach>.63)return [base+2,base+1,smooth(.63,.89,reach)];
 if(reach>.23)return [base+1,base,smooth(.23,.48,reach)];
 return [base,0,1];
}
export function bind35(doc,bytes){
 const solve=doc.id===4&&doc.bindId===surmaBind?(_,x,y,z,i)=>surmaWeight(x,y,z,i):weight;
 const v=new DataView(bytes.buffer,bytes.byteOffset),w=new Float32Array(bytes.length/20*3);
 for(let i=0,o=0;o<bytes.length;o+=20,i++)w.set(doc.paint[i]??solve(doc.id,v.getInt16(o,true)/32767,v.getInt16(o+2,true)/32767,v.getInt16(o+4,true)/32767,i),i*3);
 return w;
}
import {Matrix4,Euler,Vector3} from 'three';
const rad=Math.PI/180;
export function curve35(keys,t){
 if(t<=keys[0][0])return keys[0][1];
 let lo=0,hi=keys.length-1;
 if(t>=keys[hi][0])return keys[hi][1];
 while(hi-lo>1){const j=(lo+hi)>>1;if(keys[j][0]<t)lo=j;else hi=j}
 const [a,x]=keys[lo],[b,y]=keys[hi];return x+(y-x)*smooth(a,b,t);
}
const strokes=[[0,0],[.18,68],[.295,9],[.41,68],[.525,8],[.64,70],[.755,7],[.83,20],[.92,0]];
export function pose35(doc,clip,t,preview,bind=false,from=null,mix=1){
 const owl=doc.id===1,walk=clip==='walk',attack=clip==='attack',back=clip==='return',cycle=t*Math.PI*2;
 const lift=attack?smooth(0,.18,t)*(1-smooth(.76,1,t)):back?1-smooth(0,1,t):0;
 const angles=[],mats=[],flat=new Float32Array(doc.bones.length*16),tracks=doc.clips[clip]?.tracks;
 const offset=bind?[0,0,0]:doc.id===6?foxRoot44(clip,t):doc.id===7?toadRoot42(clip,t):doc.id===8?snakeRoot42(clip,t):doc.id===3?stagRoot41(clip,t):owl?
   clip==='dive'?[curve35([[0,0],[.23,-.047],[.5,.087],[.68,.052],[1,0]],t),curve35([[0,0],[.25,.046],[.5,-.043],[.76,.033],[1,0]],t),0]:
   [0,walk?.075+.018*Math.sin(cycle*2):lift*.04,0]:rosterRoot41(doc.id,clip,t);
 const spreads=[];
 if(from)for(let k=0;k<3;k++)offset[k]=from.offset[k]+mix*(offset[k]-from.offset[k]);
 function solve(i){
  if(mats[i])return mats[i];
  const b=doc.bones[i];let a=0,spread=0;
  if(owl&&i===1)a=clip==='idle'?4*Math.sin(cycle):walk?3*Math.sin(cycle*2):lift*(owl?-12:14);
  if(owl&&i>=2&&i<8){
   const side=i<5?1:-1,k=(i-2)%3,u=t-k*.035;
   const beat=attack?curve35(strokes,u):walk?42+29*Math.sin(2*cycle-k*.6):back?40*lift:clip==='idle'?1.5*Math.sin(cycle):0;
   a=-side*(k?beat*.32-6*(walk?1:attack?smooth(0,.18,u)*(1-smooth(.755,.92,u)):lift):beat);
   if(!k)spread=side*38*(walk?1:lift);
  }

  if(tracks?.[i]?.length)a=curve35(tracks[i],t);
  if(from){a=from.angles[i]+mix*(a-from.angles[i]);spread=from.spreads[i]+mix*(spread-from.spreads[i])}
  if(preview?.i===i)a=preview.a;
  if(bind)spread=0;
  spreads[i]=spread;
  angles[i]=a=bind?0:clamp(a,b.min,b.max);
  const [x,y,z]=b.p,m=new Matrix4(),r=m.elements;
  if(spread){const e=new Euler(0,spread*rad,0,'XYZ');e[b.axis]+=a*rad;m.makeRotationFromEuler(e)}
  else if(b.axis==='x')m.makeRotationX(a*rad);
  else if(b.axis==='y')m.makeRotationY(a*rad);
  else m.makeRotationZ(a*rad);
  // T(p) R T(-p) without two temporary matrices per joint per pass.
  m.setPosition(x-r[0]*x-r[4]*y-r[8]*z,y-r[1]*x-r[5]*y-r[9]*z,z-r[2]*x-r[6]*y-r[10]*z);
  if(b.parent>=0)m.premultiply(solve(b.parent));
  else for(let j=0;j<3;j++)m.elements[12+j]+=offset[j];
  m.toArray(flat,i*16);return mats[i]=m;
 }
 doc.bones.forEach((_,i)=>solve(i));
 const point=(i,p=doc.bones[i].p)=>new Vector3(...p).applyMatrix4(mats[i]).toArray();
 return {angles,flat,point,offset,spreads,clip,time:t};
}
// The raid still calls makeRig35 directly with its original model files.
const arenaRig=id=>id===4?surma52():makeRig35(id);
export const key35=id=>'Pirstale.Katko42.splat44.v1.'+id+(id===5?'.'+auroraBind:id===4?'.'+surmaBind:'');
export function parse35(text){
 function check(ok){if(!ok)throw Error('Virheellinen splat-työ, luuketju tai paino')}
 const num=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b,object=v=>v&&typeof v==='object'&&!Array.isArray(v);
 check(typeof text==='string'&&text.length<=6000000);
 const d=JSON.parse(text),bs=d.bones,base=arenaRig(d.id),index=i=>Number.isInteger(i)&&i>=0&&i<bs.length;
 if(d.id===4&&d.bindId!==surmaBind)throw Error('Surmapiikki: vanha työ ei sovi uuteen saksimalliin.');
 if(d.id===5&&d.bindId!==auroraBind)throw Error('Päivänkehrän siipimalli on vaihtunut. Avaa vanha työ LuuPaja 0.44:ssä.');
 const legacy=d.layout==null&&[1,3].includes(d.id);
 if(d.layout===41){
  if([7,8,9,11,23].includes(d.id))throw Error('Mallin luusto tai pistejärjestys vaihtui. Avaa tämä työ LuuPaja 0.41:ssä.');
  d.layout=42;
 }
 if(d.layout===42){
  if(d.id===6)throw Error('Vanha viuhka ei vastaa neljää häntää. Avaa vanha työ 0.43:ssa.');
  if(ankles44(d.id)){
   const first=roster41(d.id).bones.length,delta=base.bones.length-first;
   check(Array.isArray(bs)&&bs.length>=first&&object(d.paint)&&object(d.clips));
   if(bs.length+delta>32)throw Error('Nilkkaluut ylittäisivät 32 luun rajan. Avaa työ 0.43:ssa.');
   const shift=i=>i>=first?i+delta:i;
   for(const b of bs){b.parent=shift(b.parent);b.pair=shift(b.pair)}
   bs.splice(first,0,...base.bones.slice(first));
   for(const w of Object.values(d.paint)){check(Array.isArray(w));w[0]=shift(w[0]);w[1]=shift(w[1])}
   for(const [k,c] of Object.entries(d.clips)){
    check(Object.hasOwn(base.clips,k)&&object(c.tracks));
    const updated=Object.fromEntries(Object.entries(c.tracks).map(([i,v])=>[shift(+i),v]));
    for(let i=first;i<first+delta;i++)updated[i]=base.clips[k].tracks[i];
    c.tracks=updated;
   }
  }
  d.layout=44;
 }
 check((legacy||d.layout===44)&&d.version===35&&Array.isArray(bs)&&bs.length>=(legacy?(d.id===3?6:8):base.bones.length)&&bs.length<=32&&object(d.paint)&&object(d.clips));
 bs.forEach((b,i)=>{
  check(typeof b.name==='string'&&b.name.length<=48&&Array.isArray(b.p)&&b.p.length===3&&b.p.every(x=>num(x,-2,2))&&['x','y','z'].includes(b.axis));
  check(num(b.min,-180,180)&&num(b.max,b.min,180)&&(index(b.pair)||b.pair===-1));
  check(i?index(b.parent):b.parent===-1);
  for(let n=i,j=0;n!==-1;n=bs[n].parent)check(index(n)&&j++<bs.length);
 });
 for(const [k,v] of Object.entries(d.paint))check(String(+k)===k&&Number.isInteger(+k)&&num(+k,0,65535)&&Array.isArray(v)&&v.length===3&&index(v[0])&&index(v[1])&&num(v[2],0,1));
 const expected=legacy?['idle','walk','attack','return']:Object.keys(base.clips);
 check(expected.every(k=>Object.hasOwn(d.clips,k))&&Object.keys(d.clips).every(k=>expected.includes(k)));
 for(const id of expected){
  const c=d.clips[id];check(c&&typeof c.name==='string'&&c.name.length<=50&&num(c.duration,.1,60)&&object(c.tracks));
  for(const [k,keys] of Object.entries(c.tracks)){
   check(index(+k)&&k===String(+k)&&Array.isArray(keys)&&keys.length<=1001);
   keys.forEach((a,i)=>check(Array.isArray(a)&&a.length===2&&num(a[0],0,1)&&num(a[1],-180,180)&&(!i||a[0]>keys[i-1][0])));
  }
 }
 if(legacy){
  const first=d.id===3?6:8,delta=base.bones.length-first;
  if(bs.length+delta>32)throw Error('Vanha työ ylittäisi uuden luuston 32 luun rajan. Alkuperäinen tiedosto säilyy.');
  const remap=i=>i>=first?i+delta:i;
  for(let i=0;i<bs.length;i++){
   const b=bs[i],n=remap(i),existing=base.bones[n];
   const parent=i<first&&b.parent===0?existing.parent:remap(b.parent);
   base.bones[n]={...existing,...b,parent,pair:remap(b.pair)};
  }
  for(const [i,[a,b,w]] of Object.entries(d.paint))base.paint[i]=[remap(a),remap(b),w];
  for(const [id,c] of Object.entries(d.clips)){
   const aim=base.clips[d.id===3&&id==='attack'?'cast':id];
   aim.duration=c.duration;aim.name=c.name;
   for(const [n,keys] of Object.entries(c.tracks))aim.tracks[remap(+n)]=keys;
  }
  return parse35(JSON.stringify(base));
 }
 return d;
}
export function load35(id){
 try{const text=globalThis.localStorage?.getItem(key35(id))??([1,3].includes(id)?globalThis.localStorage?.getItem('Pirstale.Katko35.splat.v1.'+id):null);if(text){const d=parse35(text);if(d.id===id)return d}}
 catch(e){console.warn('LuuPaja: käytetään alkuperäistä luustoa',e.message)}
 return arenaRig(id);
}
export function save35(doc){const text=JSON.stringify(doc);parse35(text);globalThis.localStorage.setItem(key35(doc.id),text);return text}