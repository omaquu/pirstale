import { plans, prereq, plots, lvl, built, activeSite } from './plant.mjs';
import { cost, can } from './idle.mjs';
import { cards, size } from './combat.mjs';
import {adjacent37} from './nav37.mjs';
import {visibleInvaders} from './rival35.mjs';
import { known } from './vision.mjs';
import { terrain, terrainNames, coords, site, isMine } from './land.mjs';
import { budget, trail, footing } from './travel35.mjs';
import { plan } from './trip31.mjs';
// Read-only intentions. The engine repeats all checks on the actual revision.
import {limit42} from './economy42.mjs';
export function proposal(g, plot, key) {
  const own = g.plots[key] === plot,
    n = own ? lvl(g, key) : 0,
    price = n ? cost(g, key) : plans[key][1],
    req = prereq[key];
  const reason =
    !plots[plot] || (!own && (key in g.plots || Object.values(g.plots).includes(plot)))
      ? 'Tontti tai rakennus on jo käytössä'
      : activeSite(g, key)
        ? 'Työmaa käynnissä'
        : n >= 5
          ? 'Ylin taso'
          : req && !built(g, req)
            ? 'Tarvitaan ' + plans[req][0]
            : !can(g, price)
              ? 'Raaka-aineita puuttuu'
              : '';
  return {
    key,
    plot,
    level: n + 1,
    cost: price,
    reason:reason||limit42(g,n+1),
    cmd: { k: n ? 'upgrade' : 'build', a: key, ...(!n ? { b: plot } : {}) },
  };
}
export function formation(g) {
  return g.army.reduce(
    (a, i) => {
      const n = size(g, i);
      a.attack += n * cards[i].atk;
      a.hp += n * cards[i].hp;
      a.count += n;
      return a;
    },
    { attack: 0, hp: 0, count: 0 },
  );
}
// Only current sightings are valid mobile targets. A remembered fort can
// still be selected, but interaction always checks the active party's position.
export function mapTarget(g,id){
  if(typeof id!=='string')return null;
  if(g.nav37){
    const u=g.invaders?.find(u=>u.at===id||u.id===id);
    if(u && visibleInvaders(g).some(v=>v.at===u.at)){
      const [x,y]=coords(u.at);
      return {id:u.at,x,y,name:u.name,kind:'npc',unitId:u.id,danger:0};
    }
  }
  if(!/^-?\d{1,9},-?\d{1,9}$/.test(id))return null;
  const [x,y]=coords(id);
  if(`${x},${y}`!==id||!known(g,x,y))return null;
  return site(x,y,g.seed) ?? null;
}
export function attackTarget40(g,id){
  const p=mapTarget(g,id);
  if(!p)return null;
  if(p.unitId)return g.pending?.some(q=>q.attackerId===p.unitId) ? null : p;
  const hostile=(p.kind==='fort'||(g.campaign && p.kind==='castle')||isMine(p)) &&
    g.owners?.[p.id]!=='player' && !g.mines.includes(p.id);
  return hostile ? p : null;
}
export function attackable(g,id){
  return !!attackTarget40(g,id);
}
export function inReach(g,id){
  if(!g.nav37)return g.at===id;
  const p=mapTarget(g,id);
  return p ? adjacent37(g.at,p.id,p) : g.at===id;
}
export function waypoint(g, id) {
  const [x, y] = coords(id),
    seen = known(g, x, y),
    target = seen ? mapTarget(g,id) : null,
    p = g.nav37 && !target?.unitId && g.treasures?.includes(id) ? null : target;
  const path = trail(g, g.at, id),
    safe = seen && (path.length || inReach(g,id)) && path.every((q) => known(g, q.x, q.y));
  return {
    id,
    p,
    extra: safe
      ? path.reduce((n, q) => n + Number(footing(g, q.x, q.y).puddle || footing(g, q.x, q.y).snow), 0)
      : null,
    title: seen ? p?.name || terrainNames[terrain(x, y, g.seed)] : 'Tuntematon',
    price: safe ? plan(path, g.ap, budget(g)).total : null,
    estimate: safe ? plan(path, g.ap, budget(g)) : null,
  };
}