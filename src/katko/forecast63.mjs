import {coords, site, terrain, terrainNames, yield39} from './land.mjs';
import {adjacent37} from './nav37.mjs';
import {budget, trail, findProfile} from './travel35.mjs';
import {known} from './vision.mjs';
import {plan} from './trip31.mjs';

import {visibleInvaders} from './rival35.mjs';
import {phase47} from './daily47.mjs';
import {fallen51} from './revival51-state.mjs';
import {freeHero, post42} from './roster42.mjs';

import {terms} from './economy42.mjs';
import {income46, cargoLimit46, space46} from './economy46.mjs';
import {efficiency42} from './supply42.mjs';
import {cycleTime, remaining} from './depot.mjs';
import {canFight} from './recruit.mjs';
import {inlay62, seal62} from './inlay62.mjs';
import {gold, light, mint} from './ink35.mjs';
import {place53} from './layout53.mjs';
import {fort39} from './fort39.mjs';

// The HUD repaints even while the cursor is still. Cache a small set of map
// quotes per committed snapshot, never by pixel, and never on the save itself.
const routes=new WeakMap();
function quote(g,id,p,x,y,visible,enemy){
  const cap=budget(g);
  if(fallen51(g,g.leader))return {reason:'Sankari on kaatunut · Majatalo'};
  if(!cap || post42(g,g.leader)?.scout!==g.leader)return {reason:'Valitse retkelle sankari'};
  if(g.pending.some(q=>q.hero===g.leader) || (phase47(g)==='due' && g.pending.length))
    return {reason:'Ratkaise ensin puolustus'};
  const [a,b]=coords(g.at);
  // path37 returns just an intermediate leg for longer orders. The server
  // requires the actual destination (or its legal approach), not that leg.
  if(Math.max(Math.abs(x-a),Math.abs(y-b))>48)return {reason:'Valitse lähempi välietappi'};
  if(g.wings.some(h=>!h.paused && h.at===id))return {reason:'Ruutu on varattu'};
  const ap=phase47(g)==='open'?g.ap:0;
  const key=[id,g.seed,g.rev,g.day,g.devWeather,g.at,g.leader,ap,cap,g.treasures,
    ...g.wings.filter(h=>!h.paused).map(h=>h.at),':',...visible.map(v=>v.at)];
  // Sight can expand in place. Only inspect chunks local to this bounded
  // search and its road bends, not the whole chart of an old expedition.
  for(let i=(Math.min(a,x)-20)>>4;i<=(Math.max(a,x)+20)>>4;i++)
    for(let j=(Math.min(b,y)-20)>>4;j<=(Math.max(b,y)+20)>>4;j++)key.push(g.chart[`${i},${j}`]);
  const stamp=key.join('|');
  let cache=routes.get(g);
  if(!cache)routes.set(g,cache=new Map());
  if(!cache.has(stamp)){
    // Even the price of an empty remembered square must not betray an
    // unseen patrol. Only visible units may block or shorten this preview.
    const path=trail({...g,invaders:visible},g.at,id);
    const end=path.at(-1)?.id??g.at;
    const reached=p||enemy ? adjacent37(end,id,p) : end===id;
    const result=!reached ? {reason:'Ei kulkukelpoista reittiä'}
      : path.some(q=>!known(g,q.x,q.y)) ? {reason:'Reitti kulkee sumun läpi'}
      : {estimate:plan(path,ap,cap)};
    if(cache.size>=32)cache.delete(cache.keys().next().value);
    cache.set(stamp,result);
  }
  return cache.get(stamp);
}

// game.travel / settleEncounter pay the fixed rewards. Only quote the
// possible range for travel35.treasure; never evaluate the seeded drop.
const noArmy='Lisää retkelle joukkoja';
const pack=`Pakan mahdollisuus ${Math.round(100*terms.battleChance)} %`;
const goods={ore:'malmia',shards:'sirpaletta',crystal:'voimakide'};
function bonus(g,id){
  if(g.rewards?.[id])return [];
  const {amount}=findProfile(g);
  return [`+${Math.round(6*amount)}–${Math.round(12*amount)} kuparia`, '2 sirpaletta tai voimakide'];
}
function mine(g,p,flow,own){
  const {key,amount,period}=flow, cave=key==='crystal', rate=efficiency42(g);
  const full=cave?!space46(g,key):g.cargo[key]>=cargoLimit46;
  const where=cave?'Varasto':'Kuormapiha';
  const retake=g.claimedMines.includes(p.id);
  // yield39 gives classic seconds. In strategy a five-second work tick
  // becomes five minutes, not a calendar day or an expedition refill.
  const periodText=cycleTime(g,period/5).replace(/^60 min$/,'h');
  const label=own?'Oma kaivos':retake?'Takaisinvaltaus':'Valtaus';
  return [`${label}: +${amount} ${goods[key]} / ${periodText}`,
    `${where}${full?' täynnä':''} · teho ${rate} %`,
    ...(!own && !retake?[`Heti +${cave?1:4} ${goods[key]} · +20 kokemusta`,...bonus(g,p.id)]:[]),
    ...(!own?[pack]:[])];
}
function keep(g,p,own){
  const home=p.id===g.home, first=!home && !g.cleared.includes(p.id);
  const {level}=fort39(g,p);
  const rows=[`${own?'Oma':first?'Valtaus':'Takaisinvaltaus'} · ${home?'Kotilinna':'Rajalinna'} T${level}`];
  if(home){
    const {gold,ore,food,crystal}=income46(g);
    rows.push(`+${gold} kuparia, ${ore} malmia ja ${food} evästä / h`,
      `+${crystal} ${crystal===1?'voimakide':'voimakidettä'} / 6 h`);
  }
  if(!own){
    if(g.posts42.length)rows.push(`Ylläpito +${terms.rentPerDay} kuparia / vrk`);
    if(first)rows.push('1 pakka · 1 sinetti · 4 harkkoa','+20 kuparia · +40 kokemusta',...bonus(g,p.id));
    else rows.push(pack);
    if(freeHero(g)==null)rows.push('Vapauta puolustaja linnaan');
  }
  return rows;
}
function rewards(g,p,enemy){
  const warning=()=>canFight(g)?[]:[noArmy];
  if(enemy){
    if(g.pending.some(q=>g.invaders.some(u=>u.id===q.attackerId && u.at===enemy.at)))return ['Puolustustaistelu odottaa'];
    return [`Voitto: +${Math.round(5*findProfile(g).amount)} kuparia · +10 kokemusta`,
      '1 sirpale tai voimakide',pack,...warning()];
  }
  if(!p)return [];
  const {kind,id}=p, flow=yield39(kind);
  const own=g.owners[id]==='player' || g.mines.includes(id);
  if(flow || kind==='castle' || kind==='fort'){
    const rows=flow?mine(g,p,flow,own):keep(g,p,own);
    if(!own)rows.push(...warning());
    return rows;
  }
  switch(kind){
    case 'chest': {
      const wait=g.terms42.mapPackAfter44-g.last;
      return [wait>0?`Arkku avautuu: ${remaining(wait)}`:'Arkku', '1 pakka',...bonus(g,id)];
    }
    case 'well':return ['Lähde · +2 juomaa'];
    case 'wreck':return ['Hylky · +14 kuparia, 3 voimakidettä'];
    case 'town':return ['Kylä · uusi paluupaikka'];
    case 'shrine':return g.shrines.includes(id)?['Pyhäkkö on jo käytetty']
      :g.boon?['Siunaus on jo voimassa']:['Seuraavaan taisteluun:', 'Isku +6 · 2 voimakidettä', 'Kilpi +8 · 3 harkkoa'];
    default:return [];
  }
}

export function inspect63(g,id){
  if(!g?.strategy46 || typeof id!=='string' || !/^-?\d{1,9},-?\d{1,9}$/.test(id))return null;
  const [x,y]=coords(id);
  if(`${x},${y}`!==id || !known(g,x,y))return null;
  const p=g.treasures.includes(id)?null:site(x,y,g.seed);
  const visible=visibleInvaders(g),enemy=visible.find(v=>v.at===id);
  const {estimate=null,reason}=quote(g,id,p,x,y,visible,enemy);
  const title=enemy?.name??p?.name??terrainNames[terrain(x,y,g.seed)];
  const eta=estimate?.days?`arvio +${estimate.days} pv`:'tänään';
  const travel=reason??`${lp(estimate.total)} LP  ·  ${eta}`;
  const pace=estimate?.days?`Nyt ${lp(phase47(g)==='open'?g.ap:0)} LP · uusi päivä ${budget(g)} LP`:null;
  return {id,title,estimate,reason,travel,pace,details:rewards(g,p,enemy)};
}

const lp=n=>String(n).replace('.',',');
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
function placement(s,{W,H},hover,rows){
  const panels=s.layout53?.panels??[];
  let rail=panels.find(p=>p.key==='sidebar'), top=6, bottom=H-6;
  // A tap on an affordable enemy opens the confirmation in the same frame.
  // Leave the entire dialog, including both action buttons, unobstructed.
  if(s.attack38){
    const w=Math.min(W-18,488),h=Math.min(H-16,308);
    const box=panels.find(p=>p.key==='menu:attack')??{w,h,
      ...place53({x:(W-w)/2,y:(H-h)/2,w,h},W,H,s.layout53?.saved?.['menu:attack'])};
    const above=box.y,below=H-box.y-box.h;
    if(Math.max(above,below)>=rows*12+34){
      if(above>=below)bottom=above-10;else top=H-below+10;
    }else if(Math.max(box.x,W-box.x-box.w)<124 && Math.max(above,below)>=30){
      // Small landscape phone: one summary in the wider horizontal gap.
      const x=rail && rail.x<W/2?rail.x+rail.w+5:5;
      return {x,y:above>=below?2:H-28,w:W-(rail?.w??0)-10,h:26,line:16,strip:true};
    }else rail=box;
  }
  let left=6,right=W-6;
  if(rail){
    const gap=W-rail.x-rail.w;
    if(rail.x>=gap || (hover?.x<rail.x && rail.x>300))right=rail.x-6;
    else left=rail.x+rail.w+6;
  }
  const w=Math.min(rows===2?218:282,right-left), line=Math.min(w<235?16:19,(bottom-top-18)/rows);
  if(w<112 || line<12)return;
  const h=rows*line+18;
  const cx=hover?.x??(left+right)/2,cy=hover?.y??(top+bottom)/2;
  const x=clamp(hover?(cx+w+22<=right?cx+20:cx-w-20):cx-w/2,left,right-w);
  const selected=panels.find(p=>p.key==='target');
  const resting=selected?selected.y-h-8:cy-h/2;
  const preferred=hover?(cy+h+20<=bottom?cy+16:cy-h-16):resting;
  const ys=[preferred,cy-h-16,cy+16,top,bottom-h];
  for(const p of panels)ys.push(p.y-h-6,p.y+p.h+6);
  let y,score=Infinity;
  for(const v of ys){
    const t=clamp(v,top,bottom-h);
    let cost=Math.abs(preferred-t);
    if(hover && x-8<cx && x+w+8>cx && t-8<cy && t+h+8>cy)cost+=1e6;
    for(const p of panels)if(x<p.x+p.w && x+w>p.x && t<p.y+p.h && t+h>p.y)
      cost+=p.key==='target'?1e6:10000;
    if(cost<score){score=cost;y=t}
  }
  return {x:Math.round(x),y:Math.round(y),w,h,line};
}

// Paint only: never select, register a hit, issue a command or change LP.
export function forecast63(s,u){
  s.forecast63=null;
  if(s.walk || s.m || s.sideOpen || s.model || s.hover37 || s.dev || s.layout53?.editing || s.g?.battle || s.g?.lost)return;
  const hover=s.attack38?null:s.cv?.hover63;
  const q=inspect63(s.g,hover?hover.id:s.target);
  if(!q)return;
  const rows=[q.title,q.travel,...(q.pace?[q.pace]:[]),...q.details];
  if(s.attack38 && rows.at(-1)===noArmy)rows.pop(); // already in the confirmation
  const box=placement(s,u,hover,rows.length);
  if(!box)return;
  const {c,txt}=u,{x,y,w,line}=box;
  const size=Math.min(14,line*.81), pad=w<200?9:14;
  c.save();
  inlay62(c,box,false,'dim');
  if(box.strip){
    const summary=[q.travel,q.details[0],q.details[2]??q.details[1]].filter(Boolean).join('  ·  ');
    rows.splice(0,rows.length,summary);
  }else if(w>=200)seal62(c,'compass',x+w-23,y+line+9,26,gold);
  rows.forEach((text,i)=>{
    if(box.strip)return txt(text,x+w/2,y+13,13,gold,'center',w-16);
    const room=w-2*pad-(i<2 && w>=200?29:0);
    const color=i===0?gold:i===1?q.reason?'#ffbf95':mint:text===noArmy?'#ffbf95':light;
    txt(text,x+pad,y+9+(i+.5)*line,size+(i===0?2:i===1?1:0),color,'left',room,i===0);
  });
  c.restore();
  return s.forecast63={...box,...q,lines:rows,price:q.estimate?.total??null,days:q.estimate?.days??null};
}
