import { seats42, force42 } from './roster42.mjs';
import { hero43 } from './force35.mjs';
import { coords, site, isMine } from './land.mjs';
import { fort39 } from './fort39.mjs';

// A known landmark is not a holding. Use the same appointments as the council,
// never the order of the account collection or the expedition's current tile.
export function rail44(g, preferred) {
  const place=id=>site(...coords(id),g.seed);
  const cities=seats42(g).filter(({id})=>{
    const kind=place(id)?.kind;
    return kind==='castle'||kind==='fort';
  });
  const mines={ore:0,shards:0,cave:0};
  for(const id of new Set(g.mines)) {
    if(g.owners[id]!=='player')continue;
    const p=place(id);
    if(isMine(p))mines[p.kind]++;
  }
  const chosen=cities.find(p=>p.id===preferred)??cities.find(p=>p.scout===g.leader)??cities[0];
  const seat=chosen && {...chosen,...fort39(g,place(chosen.id))};
  if(seat) {
    seat.type=seat.level===1?'Kylä':seat.id===g.home?'Päälinna':'Rajalinna';
    seat.ward=!!g.posts42.find(p=>p.id===seat.id)?.ward43;
    seat.siege=g.pending.some(q=>q.at===seat.id && q.hero==null);
  }
  function appointment(job) {
    const id=seat?.[job], leader=hero43(g,id);
    const h=leader && force42(g,id);
    const units=h ? h.army.map(i=>({i,n:h.troops42[i]})).filter(unit=>unit.n>0) : [];
    return {job,id:leader?id:null,leader,units,ap:h?.ap};
  }
  return {cities,seat,mines,guard:appointment('guard'),scout:appointment('scout')};
}
