import {campaignCards as cards,hero43} from './force35.mjs';
import {reserve42} from './roster42.mjs';
import {armyLimit} from './recruit.mjs';

// A fallen group isn't a slot. Keep previews detached even across JSON reloads.
function copyRow(h){
  const army=h.army.filter(i=>h.troops42[i]>0), troops42={}, runes={};
  for(const i of army){
    troops42[i]=h.troops42[i];
    if(h.runes?.[i])runes[i]=h.runes[i];
  }
  return {army,troops42,runes};
}
function remove(h,i){
  h.army.splice(h.army.indexOf(i),1);
  delete h.troops42[i];
  delete h.runes[i];
}
function put(h,i,n,index,rune){
  const prev=h.troops42[i]??0;
  if(n+prev>cards[i].cap)throw Error('Vaihtuva ryhmä ei mahdu lähtöriville.');
  if(!prev)h.army.splice(index,0,i);
  h.troops42[i]=prev+n;
  if(rune && !h.runes[i])h.runes[i]=rune;
}
function reorder(h,i,index){
  const a=h.army, from=a.indexOf(i), to=Math.min(index,a.length-1);
  if(from===to)throw Error('Ryhmä on jo paikallaan.');
  if(a.length===armyLimit)[a[from],a[to]]=[a[to],i];
  else {a.splice(from,1);a.splice(to,0,i)}
  return `Siirrä paikalle ${to+1}`;
}
// The reserve has no slots or runes. Its count follows from ready minus
// deployments; never debit it again. A partial merge leaves its rune behind.
function across(g,src,dst,id,n,index,to,other){
  const existing=dst?.troops42[id]??0;
  // Two identical recruits are one reserve stack. Leave one available for
  // the empty row, even if both completed offline. A sole deployed stack
  // can likewise spare one for an empty row without abandoning its post.
  const split=g.recruit43 && n>1 && dst && (src
    ? src.army.length===1 && !dst.army.length
    : !other.army.length);
  const amount=split ? Math.min(src ? 1 : n-1,cards[id].cap-existing)
    : dst ? Math.min(n,cards[id].cap-existing) : n;
  if(amount<=0)throw Error('Ryhmä on jo täysi.');
  const origin=src?.army.indexOf(id), rune=amount===n && src?.runes[id];
  if(src){
    if(amount===n)remove(src,id);
    else src.troops42[id]-=amount;
  }
  let label=to===-1?'Siirrä reserviin':to===0?'Siirrä linnaan':'Siirrä retkelle';
  if(existing)label='Yhdistä';
  else if(dst?.army.length===armyLimit){
    const other=dst.army[index];
    available(g,other,dst.troops42[other]);
    if(src)put(src,other,dst.troops42[other],origin,dst.runes[other]);
    remove(dst,other);
    label='Vaihda · '+cards[other].name;
  }
  if(src && !src.army.length)throw Error('Jätä vähintään yksi ryhmä.');
  if(dst)put(dst,id,amount,index,rune);
  return `${label} · ${amount}`;
}
function castle(g,b,expedition){
  const p=typeof b==='string' && g.posts42.find(p=>p.id===b);
  const owned=i=>g.recruit43 ? hero43(g,i) : Number.isSafeInteger(i) && i>=0 && (!g.heroIds42 || g.heroIds42[i]);
  if(!p || g.owners[b]!=='player' || !owned(p.guard))throw Error('Valitse oma linna.');
  if(expedition && (!owned(p.scout) || p.scout!==g.leader || p.scout===p.guard ||
      (g.heroIds42 && g.heroIds42[p.scout]===g.heroIds42[p.guard])))
    throw Error('Valitse ensin tämän linnan retkisankari.');
  return p;
}
function available(g,i,n){
  if(!Number.isSafeInteger(n) || n<=0 || !(g.bag[i]>g.ready[i]) || n>g.ready[i])
    throw Error('Valitse koulutettu ryhmä.');
  return n;
}
// Older clients submit the entire expedition. Preserve retained counts exactly:
// reordering isn't permission to refill from the reserve or another army.
export function formation43(g,ids,b){
  castle(g,b??g.posts42.find(p=>p.scout===g.leader)?.id,true);
  if(!Array.isArray(ids) || !ids.length || ids.length>armyLimit || new Set(ids).size!==ids.length)
    throw Error('Armeijassa on oltava 1–7 eri lajia.');
  const next={army:[],troops42:{},runes:{}};
  for(const i of ids){
    if(!Number.isSafeInteger(i) || !cards[i])throw Error('Tarkista ryhmä.');
    const kept=g.army.includes(i) && g.troops42[i]>0;
    const n=kept ? g.troops42[i] : Math.min(cards[i].cap,reserve42(g,i));
    put(next,i,available(g,i,n),next.army.length,kept && g.runes[i]);
  }
  Object.assign(g,next);
}
function draft(g,a,b){
  if(!g?.realm42 || g.battle || g.lost)throw Error('Joukkoja ei voi siirtää nyt.');
  if(!Array.isArray(a) || a.length!==4 || ![...a].every(Number.isSafeInteger))throw Error('Tarkista siirto.');
  const [from,to,id,index]=a;
  if(![-1,0,1].includes(from) || ![-1,0,1].includes(to) || !cards[id] || index<0 || index>=armyLimit
     || (to===-1 && (from===-1 || index!==0)))throw Error('Tarkista ryhmä ja paikka.');
  const expedition=from===1 || to===1;
  const post=castle(g,b,expedition);
  const rows=[copyRow(post),copyRow(g)], src=rows[from], dst=rows[to];
  const n=src ? src.troops42[id] : reserve42(g,id);
  available(g,id,n);
  const label=from===to ? reorder(src,id,index) : across(g,src,dst,id,n,index,to,rows[1-to]);
  return {label,post,rows,expedition,guard:from===0 || to===0};
}
export function plan43(g,a,b){
  try {return {label:draft(g,a,b).label}}
  catch(e){return {error:e.message}}
}
export function transfer43(g,a,b){
  const {label,post,rows,expedition,guard}=draft(g,a,b);
  if(guard)Object.assign(post,rows[0]);
  if(expedition){
    Object.assign(g,rows[1]);
    if(g.chronicle)g.chronicle.done.army=true;
  }
  return label;
}