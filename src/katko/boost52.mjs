// Read-only view models. Dispatch the ordinary crafting, equipment, ward and oath commands.
import {items,recipes} from './data.mjs';
import {runes,cards} from './combat.mjs';
import {built,plans,prereq,activeSite} from './plant.mjs';
import {quote43,wardPower43} from './province43.mjs';
import {tactics} from './powers.mjs';
import {fallen51} from './revival51-state.mjs';

const price=(cost,stock={})=>Object.entries(cost).filter(([k,n])=>(stock[k]??0)<n)
 .map(([k,n])=>`${items[k]} × ${n-(stock[k]??0)}`).join(' · ');
const effects={
 guard:r=>`+${r.shield} kilpeä taistelun alussa`,
 swift:r=>`+${r.move} heksa taistelussa ja parempi aloite`,
 ember:r=>`+${r.first} vahinkoa kunkin hyökkäyksen ensimmäiseen osumaan`
};
function carrier(g,id){
 for(const actor of [g,...g.wings,...g.posts42]){
  const key=Object.keys(actor.runes??{}).find(k=>actor.runes[k]===id);
  if(key==null)continue;
  const role=actor===g?'Retkellä':g.wings.includes(actor)?'Toinen partio':'Linnassa';
  return {unit:Number(key),state:actor===g?'active':'away',label:`${role}: ${cards[key].name}`};
 }
}
export function rune52(g,id){
 const r=runes[id],cost=recipes[id][1],owned=g.owned.includes(id);
 let needs='forge';
 while(prereq[needs]&&!built(g,prereq[needs]))needs=prereq[needs];
 const located=carrier(g,id);
 return {id,name:r.name,effect:effects[id](r),cost:price(cost),shortfall:price(cost,g.stock),
   needs:built(g,'forge')?null:needs,state:owned?'free':'new',label:owned?'Vapaa':'Valmistamatta',...located};
}
function chooseRune(s,row,r){
 const {g}=s;
 const heading={title:r.name+' · riimu',sub:r.effect+'.'};
 if(r.state==='new'){
   row('Valmistushinta',r.cost);
   if(r.needs){
     const work=activeSite(g,r.needs),name=plans[r.needs][0];
     row((work?'Rakenteilla: ':'Rakenna ensin: ')+name,'Kuormapiha → Sulatto → Kidepaja',()=>{
       if(s.map)s.swap();else s.close();
       if(work)s.open('house',r.needs,g.plots[r.needs]);else s.build40();
     },true);
   }
   if(r.shortfall){
    const cost=recipes[r.id][1],key=Object.keys(cost).find(k=>g.stock[k]<cost[k]);
    row('Mistä saan lisää?',`Puuttuu: ${r.shortfall}`,()=>s.open('resources42',key));
   }
   if(!r.needs&&!r.shortfall)row('Valmista riimu','Maksa kerran ja valitse sitten käyttäjä.',()=>s.send('craft',r.id),true,'sigil52-'+r.id);
   return heading;
 }
 if(r.state==='away')row(r.label,'Riimu on jo käytössä. Valitse kyseinen partio tai siirrä ryhmä reserviin.',()=>s.open('cards'));
 else if(fallen51(g,g.leader))row('Sankari on kaatunut','Värvää sankari ennen varustamista.',()=>s.open('revive51'));
 else if(r.state==='active')row('Irrota · '+cards[r.unit].name,'Riimu vapautuu heti. Et menetä sitä.',()=>s.send('rune',r.unit,null),true,r.unit);
 else {
  row('Valitse retkiryhmä','Yksi riimu ryhmää kohti. Voit irrottaa sen maksutta.');
  if(!g.army.length)row('Retkiryhmä puuttuu','Siirrä ensin joukko reservistä Retki-riville.',()=>{if(s.map)s.swap();else s.close();s.reserveOpen43=true;s.fold40=false},true);
  for(const i of g.army){
   const old=runes[g.runes[i]];
   row((old?'Vaihda · ':'Kiinnitä · ')+cards[i].name,old?`${old.name} vapautuu. Tilalle ${r.name}.`:r.effect,()=>s.send('rune',i,r.id),false,i);
  }
 }
 return heading;
}
export function boostMenu52(s,row){
 const {g,m}=s;
 if(m.tab==='rune52')return chooseRune(s,row,rune52(g,m.key));
 if(m.tab==='ward52'){
  const cost=recipes.ward43[1],missing=price(cost,g.stock);
  for(const p of g.posts42){
   const q=quote43(g,p.id);if(!q)continue;
   const label=q.post.ward43?'Suoja valmis':q.ward?'Tarvikkeita puuttuu':'Suojaa';
   row(`${label} · ${q.name}`,q.post.ward43?'Kuluu seuraavassa linnan puolustuksessa.':missing?'Puuttuu: '+missing:price(cost),q.ward?null:()=>s.send('ward43',q.id),!q.ward,'sigil52-ward');
  }
  if(g.stock.seal<recipes.ward43[1].seal)row('Mistä sinetti?','Valtaa rajalinna retkikartalla.',()=>s.open('resources42','seal'));
  row('Linnojen tasot','Rakenna ja päivitä omia linnoja.',()=>s.open('districts43'));
  return {title:'Linnan suoja',sub:`+${wardPower43} kilpeä jokaiselle ryhmälle. Vain valitun linnan seuraavaan puolustukseen.`};
 }
 for(const id of Object.keys(runes)){
  const r=rune52(g,id);
  row(`${r.name} · ${r.label}`,r.effect,()=>s.open('rune52',id),r.state==='active','sigil52-'+id);
 }
 const pick=tactics[g.oath];
 row('Aloituskortti · '+(pick?.name??'Ei valittu'),pick?pick.oath:'Käytä yksi voimakortti automaattisesti taistelun alussa.',()=>s.open('oath'),!!pick,'sigil52-oath');
 row('Linnan suoja · kertakäyttöinen',`+${wardPower43} kilpeä jokaiselle ryhmälle seuraavaan puolustukseen.`,()=>s.open('ward52'),false,'sigil52-ward');
 return {title:'Vahvistukset',sub:'Yksi riimu ryhmälle. Vaikutus säilyy, kunnes irrotat sen.'};
}
