import {leaders,assembleCard} from './pirstale.mjs';
import {commanderCards} from './cardprint.mjs';
export const pilot42=typeof document!=='undefined' && !!document.querySelector('meta[name=pilot42]');
let season, signature;
// One in-flight command per controller. A retry reuses the exact request and action id.
export function request42({k,a,b,rev}){
 if(k==='sync'||k==='market42')return {op:k==='sync'?'sync':'market',args:{}};
 const action=crypto.randomUUID();
 if(k==='trade42')return {op:a.op,args:{...a.args,action}};
 const base={rev,season,action};
 if(k==='guard42'||k==='scout42'){
   const heroId=leaders[b]?.instance;
   if(!heroId)throw Error('Valitse vapaa sankari.');
   return {op:'assign',args:{...base,castle:a,role:k==='guard42'?'guard':'scout',heroId}};
 }
 return {op:'turn',args:{...base,k,a,b}};
}
export async function pilotSend42(cmd){
 const body=JSON.stringify(request42(cmd));
 const post=()=>fetch('/pilot42',{method:'POST',headers:{'Content-Type':'application/json'},body,credentials:'same-origin',redirect:'error'});
 const res=await post().catch(e=>{if(cmd.k==='sync')throw e;return post()});
 const state=await res.json();
 if(!res.ok||state.error)throw Error(state.error||'Koepalvelin ei vastannut.');
 return acceptState43(state);
}
export function acceptState43(state){
 const key=JSON.stringify(state.leaders);
 if(signature!==key){
   const roster=state.leaders.map(h=>h?{...h,art42:h.name.toLowerCase()}:{id:'vacant'});
   const faces=roster.map(h=>h.instance?assembleCard(h.draft):null);
   leaders.splice(0,leaders.length,...roster);
   commanderCards.splice(0,commanderCards.length,...faces);
   signature=key;
 }
 if(season!=null && state.season!==season)state.reset42=true;
 season=state.season;
 return state;
}