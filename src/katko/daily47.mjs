import {budget} from './travel35.mjs';

// One full 24 h interval per founding anniversary. Use server milliseconds,
// never the browser calendar. Late visits do not move the next anniversary.
const DAY=86400000;
function boundary(origin,time){
  return origin+(Math.floor(Math.max(0,time-origin)/DAY)+1)*DAY;
}
const fresh=(origin,time)=>({origin,next:boundary(origin,time),closed:false,left:{}});
export function phase47(g){
  const clock=g.strategy46?.daily47;
  return clock&&g.last>=clock.next?'due':clock?.closed?'closed':'open';
}
const identity=(g,i)=>'h:'+(g.heroIds42?.[i]??i);
function eachParty(g,visit){
  if(g.lost)return;
  visit(g,g.leader);
  for(const h of g.wings)visit(h,h.index);
}
// Do not award extra movement for returning a borrowed Hero to another castle,
// changing its equipment, or starting the world over on the same calendar day.
export function remember47(g){
  const clock=g.strategy46?.daily47;
  if(!clock)return;
  const open=!clock.closed;
  eachParty(g,(h,i)=>{
    const key=identity(g,i);
    h.ap=open?Math.min(h.ap,budget(g,i),clock.left[key]??Infinity):0;
    clock.left[key]=h.ap;
  });
}
export function settleDay47(g,previous){
  const s=g.strategy46;
  if(!s)return false;
  const origin=s.foundedAt51??s.started;
  const clock=s.daily47??=fresh(origin,previous);
  if(clock.origin==null){
    // Legacy midnight saves keep spent LP; closed means AI already moved.
    clock.origin=origin;
    clock.next=boundary(origin,previous);
  }
  if(g.last<clock.next||g.battle||g.pending.length||g.lost){
    remember47(g);
    return false;
  }
  s.daily47=fresh(origin,g.last);
  g.rest42={};
  for(const p of g.posts42){delete p.restDay;delete p.restAp}
  eachParty(g,(h,i)=>{h.ap=budget(g,i)});
  remember47(g);
  if(clock.closed)return false;
  g.day++;
  return true;
}
export function requireMarch47(g,k){
  if(!g.strategy46)return;
  if(['day','campday','rest','dawn47','endday'].includes(k))throw Error('Retkipäivä vaihtuu automaattisesti 24 tunnin välein.');
  if(!['travel','assault','fight','bless','recallmap'].includes(k))return;
  if(phase47(g)!=='open')throw Error(g.pending.length?'Ratkaise ensin puolustus.':'Päivän liike on käytetty.');
}
