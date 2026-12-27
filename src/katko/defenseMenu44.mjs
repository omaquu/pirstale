import {fort39} from './fort39.mjs';
import {cover49} from './siege39.mjs';
import {coords,site} from './land.mjs';
import {gateWave44} from './gateWave44.mjs';
import {defense44} from './game.mjs';
import {hero43,campaignCards} from './force35.mjs';
import {plan43} from './muster43.mjs';
import {remaining} from './depot.mjs';

// The engine projects the real defender, never the active portrait. Each
// decision addresses one persistent alert, independent of display order.
export function defenseMenu44(s,row){
  const {g,m}=s;
  const threat=g.pending.find(d=>d.id===m.key && d.at===m.plot);
  if(m.tab==='yieldSite44'){
    row('Peruuta','Palaa puolustamaan',s.back,true);
    if(!threat)return {title:'Tilanne muuttui',sub:'Hyökkäys ei ole enää ajankohtainen.'};
    const plan=defense44(g,threat);
    if(s.canSurrender44)row('Vahvista luopuminen',threat.name+' · '+threat.attacker,
      ()=>s.send('surrender44',threat.id,threat.at,s.close));
    return {title:plan.kind==='hero'?'Keskeytä retki?':'Luovu kohteesta?',sub:plan.consequence};
  }
  for(const d of g.pending){
    if(!g.realm42){row(d.name,d.attacker+' · Aloita taistelu',()=>s.send('defend',d.id,null,s.close),true);continue}
    const p=defense44(g,d),hero=hero43(g,p.leader)?.name??'Ei päällikköä';
    const party=p.kind==='hero',role=party?'Retki':'Linna';
    const source=p.kind==='mine'?' · '+(s.seats42?.find(t=>t.id===p.castle)?.name??'lähin linna'):'';
    const walls=g.strategy46&&p.kind==='castle'?fort39(g,site(...coords(d.at),g.seed)).walls:0;
    const who=`${role} · ${hero}${source}`+(walls?` · Muuri +${cover49(walls)} kilpeä / ryhmä`:'');
    const wave=gateWave44(g,d);
    const opposition=wave?`${d.attacker} · ${wave.reduce((n,v)=>n+v,0)} hyökkääjää`:d.attacker;
    if(p.ready){
      row('Puolusta · '+d.name,`${who} · ${p.count} yks. | ${opposition}`,
        ()=>s.send('defend',d.id,null,s.close),true);
    }else{
      row(d.name+' · '+d.attacker,who+' · '+p.reason);
      for(const {type} of p.reserve){
        const move=[-1,party?1:0,type,0],preview=plan43(g,move,p.castle);
        if(!preview.error)row('Sijoita · '+campaignCards[type].name,who+' · '+preview.label,
          ()=>s.send('transfer43',move,p.castle,()=>{m.page=0;s.focus=-1}),true,type);
      }
      if(!p.reserve.length)row('Värvää',p.next?'Seuraava valmistuu · '+remaining(p.next-g.last):'Avaa joukkokansio',()=>s.open('train41',g.drills[0]?.type));
    }
    if(s.canSurrender44)row(party?'Luovu partiovuorosta':'Luovu · '+d.name,p.consequence,
      ()=>s.open('yieldSite44',d.id,d.at));
  }
  return {title:'Puolustus odottaa',sub:g.pending.length?'Ratkaise hyökkäykset ennen uutta päivää. Voit valmistautua rauhassa.':'Ei odottavia hyökkäyksiä.'};
}