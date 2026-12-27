import {request42,acceptState43} from './pilot-client42.mjs';
export const account43=typeof document!=='undefined'&&!!document.querySelector('meta[name=katko43]');
export function route43(tab){
 if(account43&&window!==parent)parent.postMessage({type:'pirstale:route43',tab},location.origin);
}
function bridge43(body){
 return new Promise((resolve,reject)=>{
  if(parent===window)return reject(Error('Avaa Kätkö Pirstaleesta.'));
  const id=crypto.randomUUID();
  const clear=()=>{clearTimeout(timer);removeEventListener('message',onMessage)};
  const timer=setTimeout(()=>{clear();reject(Error('Yhteys katkesi. Päivitä pelitilanne.'))},24000);
  function onMessage(e){
   if(e.source!==parent||e.origin!==location.origin||e.data?.type!=='pirstale:reply43'||e.data.id!==id)return;
   clear();
   if(e.data.error)reject(Error(e.data.error));else resolve(e.data.state);
  }
  addEventListener('message',onMessage);
  parent.postMessage({type:'pirstale:command43',id,body},location.origin);
 });
}
import {leaders} from './pirstale.mjs';
let season,strategyMode51=false;
export async function liveSend43(cmd){
 const body=cmd.k==='enlist43'?{op:'enlist',args:{action:crypto.randomUUID(),season,guardId:cmd.a,scoutId:cmd.b,...(strategyMode51?{flag51:cmd.flag51}:{})}}:request42(cmd);
 if(cmd.k==='duty'||cmd.k==='expedition'){
  const heroId=leaders[cmd.a]?.instance;
  if(!heroId)throw Error('Päivitä sankarivalinta.');
  delete body.args.a;body.args.heroId=heroId;
 }
 const state=await bridge43(body);
 if(state?.version!=='43'||!Array.isArray(state.leaders))throw Error('Kätkön tiedot puuttuvat.');
 season=state.season;
 if(!state.g)strategyMode51=!!state.strategyMode51;
 return acceptState43(state);
}