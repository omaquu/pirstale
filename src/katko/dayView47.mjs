import {fallen51} from './revival51-state.mjs';
import {phase47} from './daily47.mjs';
import {budget} from './travel35.mjs';
import {leaders} from './combat.mjs';
import {heroTag47} from './city47.mjs';
import {atGate,seats42} from './roster42.mjs';
import {remaining} from './depot.mjs';
import {now42} from './fort42trim.mjs';

export function dayMenu47(s,row){
  const {g,m}=s, clock=g.strategy46.daily47, phase=phase47(g);
  const patrols=[];
  for(const seat of s.seats42??seats42(g)){
    const i=seat.scout;
    if(i==null)continue;
    const active=g.leader===i, h=active?g:g.wings.find(w=>w.index===i);
    if(!h||!leaders[i])continue;
    const name=leaders[i].name+' '+heroTag47(g,i);
    patrols.push({i,active,h,name,seat,home:atGate(g,h,seat.id)});
  }
  const current=patrols.find(p=>p.active), open=phase==='open';
  const recall=open&&current&&!fallen51(g,current.i)&&!current.home&&!g.pending.some(p=>p.hero===g.leader);
  const finish=()=>{s.close();s.center()};
  if(m.tab==='recall47'&&recall&&m.key===clock.next){
    row('Kutsu portille',`${current.seat.name} · Tämän sankarin liike loppuu tältä päivältä.`,()=>s.send('recallmap',clock.next,null,finish),true);
    row('Peruuta','Pidä nykyinen sijainti ja liikepisteet.',s.back);
    return {title:current.name+' · Kotiinkutsu',sub:`Menetät jäljellä olevat ${g.ap} LP. Muut sankarit voivat jatkaa.`};
  }
  if(g.pending.length)row('Puolusta','Ratkaise hyökkäykset ennen päivänvaihtoa.',()=>s.open('defend'),true);
  for(const {i,h,name,seat,active,home} of patrols){
    if(fallen51(g,i)){row(name+' · Kaatunut','Värvää Majatalossa',()=>s.open('revive51'),true);continue}
    const label=(active?'Valittu · ':'')+seat.name+(home?' · Portilla':' · Retkellä');
    row(`${name}  ·  ${h.ap}/${budget(g,i)} LP`,label,active?finish:()=>s.send('hero',i,null,finish),active);
  }
  if(recall)row('Palaa kotiin',current.name+' · Käytä loput liikepisteet.',()=>s.open('recall47',clock.next));
  row('Etsi kartalta','Näytä tutut paikat ja reitit lähiseudulla',()=>s.open('places'));
  const sub=phase==='due'?'Päivä vaihtui. Ratkaise puolustus, niin matka jatkuu.':
    `Omat liikepisteet jokaiselle sankarille 24 h välein. Seuraava täyttö: ${remaining(Math.max(0,clock.next-now42(s)))}.`;
  return {title:'Päivän matkat',sub};
}