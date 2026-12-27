import {surmaBind} from './surma52.mjs';
export const unitKey43=id=>id===4?surmaBind:(id>=24?'soldier42-':'')+id;
export const unitSkin43=id=>(id<24&&id!==4?'rig42-':'')+unitKey43(id)+'.bin';
// Request only the actual party, encounter or inspected model. The same bytes
// are embedded in offline builds and never fetched there.
const pending=new Map();
function asset(name){
 if(ART[name])return;
 if(!pending.has(name))pending.set(name,(async()=>{
  const r=await fetch('./art/'+name,{signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw Error('Joukkotiedosto puuttuu: '+name);
  const data=new Uint8Array(await r.arrayBuffer());
  if(!data.length||(!name.endsWith('.bin')&&data.length!==32768*20))throw Error('Vajaa malli: '+name);
  let encoded='';
  if(data.toBase64)encoded=data.toBase64();
  else for(let i=0;i<data.length;i+=24576)encoded+=btoa(String.fromCharCode(...data.subarray(i,i+24576)));
  ART[name]=encoded;
 })().finally(()=>pending.delete(name)));
 return pending.get(name);
}
export function loadUnits43(ids){
 const queue=[];
 for(const id of new Set(ids)){
  if(!Number.isInteger(id)||id<0||id>=30)throw Error('Tuntematon joukko.');
  const key=unitKey43(id);
  queue.push(key+'.low',key+'.high',unitSkin43(id));
 }
 return Promise.all(Array.from({length:5},async()=>{while(queue.length)await asset(queue.shift())}));
}
