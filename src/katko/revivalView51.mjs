import {leaders} from './pirstale.mjs';
import {heroTag47} from './city47.mjs';
import {seats42} from './roster42.mjs';
import {clock42,now42} from './fort42trim.mjs';
import {heroId51,candidate51,vacancies51} from './revival51.mjs';
import {records,indexOf} from './revival51-state.mjs';

const name=(g,i)=>`${leaders[i]?.name??'Sankari'} ${heroTag47(g,i)}`;
const art=i=>leaders[i]?.art42??leaders[i]?.id;
export function revivalMenu51(s,row){
  const {g,m}=s,title='Majatalo';
  const jobs=records(g);
  if(!jobs.length){
    row('Kaikki sankarit ovat elossa','Tappion jälkeen voit herättää kaatuneen tai värvätä tilalle toisen oman sankarin.');
    return {title,sub:'Herätys 12 h · Uusi sankari 6 h · Kortit säilyvät.'};
  }
  const seats=seats42(g),time=now42(s);
  const pick=(castle,id)=>()=>{
    if(s.busy || s.m!==m)return;
    s.send('revive51',castle,id,()=>{if(s.m===m){m.page=0;s.focus=-1}});
  };
  for(const job of jobs){
    const i=indexOf(g,job.heroId),seat=seats.find(p=>p.scout===i||p.guard===i);
    const place=seat?`${seat.name} · ${seat.guard===i?'Puolustaja':'Retki'}`:'Ei tehtävää';
    if(job.end){
      const j=indexOf(g,job.recruitId),action=j===i?'Herätys':'Värväys';
      const left=time<job.end?clock42(job.end-time):'Odotetaan vahvistusta';
      row(`${action} · ${name(g,j)}`,`${place} · ${left}`,null,false,art(j));
    }else if(seat){
      row(`Herätä · ${name(g,i)}`,`${place} · 12 h`,pick(seat.id,job.heroId),true,art(i));
    }
  }
  const spares=leaders.map((_,i)=>i).filter(i=>candidate51(g,i));
  for(const seat of seats){
    const vacancy=vacancies51(g,seat)[0];
    if(!vacancy)continue;
    const fallen=indexOf(g,vacancy.heroId);
    if(!spares.length)row('Ei vapaita sankareita','Voit herättää kaatuneen ilman lisäkortteja.');
    for(const i of spares){
      const note=`${seat.name} · Kaatunut: ${name(g,fallen)} · 6 h`;
      row(`Värvää · ${name(g,i)}`,note,pick(seat.id,heroId51(g,i)),false,art(i));
    }
  }
  return {title,sub:'Valinta sitoo kortin tehtävään. Kaatunut toipuu 12 tunnissa myös vaihtaessasi sankaria.'};
}
