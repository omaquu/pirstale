import {wallSummary49,wallLevels39} from './fort39.mjs';
import {wallPlan46} from './idle.mjs';
import {price49,enginePlan49} from './artillery49.mjs';
import {cover49} from './siege39.mjs';
import {leaders} from './combat.mjs';
import {remaining} from './depot.mjs';
import {heroTag47} from './city47.mjs';
import {now42} from './fort42trim.mjs';

export function wallsView49(s,row,goods){
  const {g,m}=s, {level,job,next,reason}=wallPlan46(g), kit=enginePlan49(g);
  const hero=leaders[g.leader]?.name+' '+heroTag47(g,g.leader);
  const shortfall=price=>Object.fromEntries(Object.entries(price).filter(([k,n])=>n>g.stock[k]).map(([k,n])=>[k,n-g.stock[k]]));
  const why=(msg,cost)=>msg.toLowerCase().includes('tarvikkeita')?'Puuttuu: '+goods(shortfall(cost)):msg;
  const counts=`${kit.loaded}/2 · Reservissä ${kit.reserve}`;
  if(m.tab==='engine49'){
    const stale=m.key!==kit.id||m.plot!==kit.castle?'Sankari tai linna vaihtui. Palaa takaisin.':'';
    const action=k=>()=>s.send(k,kit.id,kit.castle);
    const buy=stale||kit.buy;
    row('Osta reserviin',(buy?why(buy,price49)+' · ':'')+goods(price49),
      buy?null:action('buy51'),!buy,'engine49');
    // Identical machines are stacked: fill from the first slot and unload from the last.
    for(const n of [1,2]){
      const taken=n<=kit.loaded;
      const lock=stale||(taken?kit.unload:kit.load)||
        (taken&&n<kit.loaded?'Pura ensin toinen katapultti':n>kit.loaded+1?'Täytä ensin ensimmäinen paikka':'');
      const label=lock?(taken?'Mukana':'Vapaa'):(taken?'Pura':'Kuormaa');
      row(`${n}. paikka · ${label}`,lock||(taken?'Siirrä katapultti reserviin':'Ota katapultti reservistä'),
        lock?null:action(taken?'unload51':'load51'),!lock,taken?'engine49':undefined);
    }
    row('Piirityksen alussa','Katapultti avaa aukon ja alentaa muuribonusta tasolla. Kaksi alentaa sitä kahdella ja antaa omille +5 kilpeä.');
    row('Torju vastatuli','Elävä vihollisampuja tuhoaa yhden katapultin pysyvästi joka toisen kierroksen lopussa.');
    return {title:`Katapultit · ${counts}`,sub:hero+' · Varusta omalla portilla'};
  }
  if(job)row(next.name+' · Rakenteilla','Valmistuu '+remaining(Math.max(0,job.end-now42(s)))+' kuluttua. Vanha suoja pysyy siihen asti.',null,false,'wall49-'+job.to);
  else if(next){
    const target=level+1;
    row((reason?next.name:'Rakenna '+next.name.toLowerCase())+' · '+remaining(next.minutes*60000),
      (reason?why(reason,next.cost)+'  |  ':'')+goods(next.cost),reason?null:()=>s.send('walls',target,null,s.close),!reason,'wall49-'+target);
  }
  row(`Katapultit · ${counts}`,hero+' · '+(kit.buy||'Osta, kuormaa tai pura'),
    ()=>s.open('engine49',kit.id,kit.castle),false,'engine49');
  for(const [i,tier] of wallLevels39.entries()){
    const n=i+1,info=wallPlan46({...g,walls:i}).next;
    const state=n===level?'Käytössä':n<level?'Valmis':n===job?.to?'Työmaa':`Keskus T${n} · ${remaining(info.minutes*60000)}`;
    row(`${n}. ${tier.name}  ·  ${state}`,`+${cover49(n)} alkukilpeä / ryhmä · Torjunta +${2*n}`+(n>level+1?' · '+goods(info.cost):''),null,false,'wall49-'+n);
  }
  row('Miten muuri suojaa?','Jokainen puolustava ryhmä saa kilven taistelun alussa. Ehjä muuri ohjaa hyökkääjät portille. Torjunta auttaa vihollisaalloissa.');
  return {title:'Kotilinnan muurit',sub:wallSummary49(g)};
}