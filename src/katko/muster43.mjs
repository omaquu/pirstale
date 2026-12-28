import {slots45} from './slots45.mjs';
import {campaignCards as cards,hero43} from './force35.mjs';
import {reserve42,atGate} from './roster42.mjs';
import {eligible43} from './recruit43.mjs';
import {reserveGroup46} from './rank46.mjs';
import {armyLimit} from './recruit.mjs';

// A fallen group isn't a slot. Keep previews detached even across JSON reloads.
function copyRow(h,saved,ranks){
  const army=h.army.filter(i=>h.troops42[i]>0), troops42={}, runes={};
  for(const i of army){
    troops42[i]=h.troops42[i];
    if(h.runes?.[i])runes[i]=h.runes[i];
  }
  return {army,troops42,runes,slots:slots45(h,saved),ranks:{...ranks}};
}
function remove(h,i){
  h.slots[h.slots.indexOf(i)]=null;
  h.army=h.slots.filter(id=>id!=null);
  delete h.troops42[i];
  delete h.runes[i];
  delete h.ranks[i];
}
function put(h,i,n,index,rune,rank=1){
  const prev=h.troops42[i]??0;
  if(prev && (h.ranks[i]??1)!==rank)throw Error('Korota ensin ryhmät samalle tähtitasolle.');
  if(n+prev>cards[i].cap)throw Error('Vaihtuva ryhmä ei mahdu lähtöriville.');
  if(!prev){
    // Insert at the chosen slot. Shift neighbours only as far as the first gap.
    let gap=h.slots.indexOf(null,index);
    if(gap<0)gap=h.slots.lastIndexOf(null);
    if(gap<0)throw Error('Kaikki seitsemän paikkaa ovat käytössä.');
    h.slots.splice(gap,1);h.slots.splice(index,0,i);
    h.army=h.slots.filter(id=>id!=null);
  }
  h.troops42[i]=prev+n;
  h.ranks[i]=rank;
  if(rune && h.runes[i])throw Error('Irrota toinen riimu ennen yhdistämistä.');
  if(rune)h.runes[i]=rune;
}
function reorder(h,i,index){
  const a=h.slots, from=a.indexOf(i);
  if(from===index)throw Error('Valitse toinen lähtöpaikka.');
  [a[from],a[index]]=[a[index],i];
  h.army=a.filter(id=>id!=null);
  return `Siirrä paikalle ${index+1}`;
}
// The reserve has no slots or runes. Its count follows from ready minus
// deployments; never debit it again. A partial merge leaves its rune behind.
function across(g,src,dst,id,n,index,to,other,rank,requested,maximum){
  const existing=dst?.troops42[id]??0,room=cards[id].cap-existing;
  const last=src?.army.length===1,target=dst?.slots[index];
  const exchange=target!=null && target!==id;
  const forced=exchange && !existing && dst.army.length===armyLimit;
  if(room<=0)throw Error('Kohderyhmä on täysi.');
  if(last&&!exchange&&n===1)throw Error('Viimeinen yksikkö · vaihda eri ryhmään tai värvää lisää.');
  let amount,swap,limits;
  if(maximum || requested!=null){
    // Never leave an occupied post empty. A whole-stack exchange can replace
    // its last unit. A split need not displace a neighbour unless the row is full.
    const keep=(last&&!exchange) || (src?.runes[id] && dst?.runes[id]);
    const max=Math.min(n-Number(!!keep),room);
    const min=forced && src?.army.length===armyLimit && !src.troops42[target] ? n : 1;
    if(max<min)throw Error('Irrota toinen riimu ennen yhdistämistä.');
    amount=requested??max;
    if(amount<min || amount>max)throw Error(`Valitse määrä väliltä ${min}–${max}.`);
    swap=forced || (last && exchange && amount===n);
    limits={amount,min,max,total:n,rank:rank??1};
  }else{
    // Four-field orders (classic, older clients and defense shortcuts) retain
    // the automatic first-recruit split and one-at-a-time last-stack rule.
    swap=forced || (last && exchange);
    if(last&&swap&&room<n)throw Error('Vaihda tyhjään paikkaan tai saman lajin ryhmään.');
    const leaveOne=!src && g.recruit43 && n>1 && !other.army.length;
    amount=last&&!swap ? 1 : dst ? Math.min(n-Number(leaveOne),room) : n;
  }
  const origin=src?.slots.indexOf(id), rune=amount===n && src?.runes[id];
  if(src){
    if(amount===n)remove(src,id);
    else src.troops42[id]-=amount;
  }
  const zone=to<0?'reserviin':to?'retkelle':'linnaan';
  let label=(last&&!swap?'Jaa ':existing?'Yhdistä ':'Siirrä ')+zone;
  const release=(!dst&&rune)||(swap&&!src&&dst.runes[target]);
  if(swap){
    available(g,target,dst.troops42[target]);
    if(src)put(src,target,dst.troops42[target],origin,dst.runes[target],dst.ranks[target]);
    remove(dst,target);
    label='Vaihda · '+cards[target].name;
  }
  if(dst)put(dst,id,amount,index,rune,rank);
  return {label:`${label} · ${amount}`+(release?' · Riimu vapautuu':''),...limits};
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
  if(!Number.isSafeInteger(n) || n<=0 || !eligible43(g,i) || n>g.ready[i])
    throw Error('Valitse koulutettu ryhmä.');
  return n;
}
function requireGate(g,post){
  if(g.strategy46 && !atGate(g,g,post.id))throw Error('Palauta partio ensin kaupungin portille.');
}
function reserveGroup(g,id,preferred){
  return g.strategy46?reserveGroup46(g,id,preferred):{n:reserve42(g,id),rank:1};
}
// Older clients submit the entire expedition. Preserve retained counts exactly:
// reordering isn't permission to refill from the reserve or another army.
export function formation43(g,ids,b){
  const post=castle(g,b??g.posts42.find(p=>p.scout===g.leader)?.id,true);
  if(!Array.isArray(ids) || !ids.length || ids.length>armyLimit || new Set(ids).size!==ids.length)
    throw Error('Armeijassa on oltava 1–7 eri lajia.');
  if(ids.length!==g.army.length || ids.some(id=>!g.army.includes(id)))requireGate(g,post);
  const next={army:[],troops42:{},runes:{},ranks:{},slots:Array(armyLimit).fill(null)};
  for(const i of ids){
    if(!Number.isSafeInteger(i) || !cards[i])throw Error('Tarkista ryhmä.');
    const kept=g.army.includes(i) && g.troops42[i]>0;
    const {n,rank}=kept ? {n:g.troops42[i],rank:post.scoutRanks46?.[i]} : reserveGroup(g,i);
    put(next,i,available(g,i,kept?n:Math.min(cards[i].cap,n)),next.army.length,kept && g.runes[i],rank);
  }
  commitRow(g,post,1,next);
}
function draft(g,a,b,maximum=false){
  if(!g?.realm42 || g.battle || g.lost)throw Error('Joukkoja ei voi siirtää nyt.');
  if(!Array.isArray(a) || !(a.length===4 || (g.strategy46 && a.length===5)) || ![...a].every(Number.isSafeInteger))
    throw Error('Tarkista siirto.');
  const [from,to,id,index,requested]=a;
  if(from===to && requested!=null)throw Error('Paikkaa voi vaihtaa vain koko ryhmälle.');
  if(![-1,0,1].includes(from) || ![-1,0,1].includes(to) || !cards[id] || index<0 || index>=armyLimit
     || (to===-1 && (from===-1 || index!==0)))throw Error('Tarkista ryhmä ja paikka.');
  const expedition=from===1 || to===1;
  const post=castle(g,b,expedition);
  if(expedition && from!==to)requireGate(g,post);
  const rows=[copyRow(post,post.slots45,post.guardRanks46),copyRow(g,post.scoutSlots45,post.scoutRanks46)];
  const src=rows[from],dst=rows[to];
  const {n,rank}=src ? {n:src.troops42[id],rank:src.ranks[id]} : reserveGroup(g,id,dst.ranks[id]??1);
  available(g,id,n);
  const plan=from===to ? {label:reorder(src,id,index)} :
    across(g,src,dst,id,n,index,to,rows[1-to],rank,requested,maximum && g.strategy46);
  return {plan:{...plan,index:dst?.slots.indexOf(id)},post,rows,expedition,guard:from===0 || to===0};
}
// Only previews may request the maximum. The deck sends the exact previewed
// amount; the authoritative commit rechecks it against the current roster.
export function plan43(g,a,b,maximum=false){
  try {return draft(g,a,b,maximum).plan}
  catch(e){return {error:e.message}}
}
function commitRow(g,post,side,{slots,ranks,...row}){
  Object.assign(side?g:post,row);
  if(g.strategy46)post[side?'scoutRanks46':'guardRanks46']=ranks;
  post[side?'scoutSlots45':'slots45']=slots;
}
export function transfer43(g,a,b){
  const {plan,post,rows,expedition,guard}=draft(g,a,b);
  if(guard)commitRow(g,post,0,rows[0]);
  if(expedition){
    commitRow(g,post,1,rows[1]);
    if(g.chronicle)g.chronicle.done.army=true;
  }
  return plan.label;
}