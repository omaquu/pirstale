import {leaders} from './combat.mjs';
import {duty42} from './court42.mjs';
import {terms} from './economy42.mjs';
const gold=cents=>(cents/100).toFixed(2).replace('.',',')+' kultaa';
const date=t=>new Date(t).toLocaleString('fi-FI',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'});
// Display server quotes, never debit or reserve anything on the client.
export function bazaar42(s,row){
 const {m,trade42:t,packOffer42:offer,open,back,send}=s;
 const cash=Math.round(t.gold*100),sub='Paikallinen koetili · '+gold(cash);
 const confirm=(label,detail,op,args)=>()=>open('confirmTrade42',{label,detail,op,args});
 const refresh=()=>send('market42');
 switch(m.tab){
  case 'confirmTrade42':{
   const {label,detail,op,args}=m.key;
   row(label,detail);
   row('Vahvista','Käytät koetilin varoja tai kortteja.',()=>send('trade42',{op,args},null,back),true);
   row('Peru','Palaa takaisin',back);
   return {title:'Vahvista tapahtuma',sub};
  }
  case 'mirella42':{
   row(offer.left?'Valitse yksi päivän pakka':'Päivän pakka ostettu','Uusi valinta '+date(offer.resetsAt)+' · yksi yhteinen kiintiö');
   for(const kind of terms.packKinds){
    const label=kind+' · '+gold(offer.priceCents),detail=terms.pulls+(kind==='Beast'?' petokorttia':' sotilaskorttia')+' → Pakkakammio';
    const ok=offer.left>0&&cash>=offer.priceCents;
    row(label,ok?detail:!offer.left?'Päiväkiintiö käytetty':'Kulta ei riitä',ok?confirm(label,detail,'packShop',{kind}):null,ok,'pack42'+kind);
   }
   row('Pakkakammio',`Beast × ${s.g.packs} · Soldier × ${s.g.soldierPacks}`,()=>open('packs42'));
   if(t.daily)row('Mirellan tehtävä',t.daily.title,()=>open('mirellaQuest42'));
   for(const [packId,name] of [['usvavala','Usvavala'],['equipment','Varustepakka'],['weapons','Asepakka']]){
    const o=t.offers.find(x=>x.id===packId);
    if(o){const label=name+' · '+gold(o.priceCents);row(label,'Pirstale · jäljellä '+o.left,o.left&&cash>=o.priceCents?confirm(label,'Yksi avaamaton pakka','economy',{kind:'shop',packId}):null)}
    if(t.inventory?.[packId])row('Avaa '+name,'Pakkoja '+t.inventory[packId],()=>send('trade42',{op:'open',args:{packId}}),true);
   }
   for(const card of t.cards){const title=card.name+' · '+gold(card.price);row(title,'Takaisinmyynti',cash>=card.price?confirm(title,'Osta sankari','economy',{kind:'resale',listingId:card.id,expectedPriceCents:card.price}):null)}
   row('Päivitä kauppa','Tarkista päivän tarjoukset',refresh);
   return {title:'Mirellan kauppa',sub};
  }
  case 'mirellaQuest42':{
   const q=t.daily;
   for(const r of q.requirements)row(r.label,`${r.owned} / ${r.count} · ${r.satisfied?'Valmiina':'Puuttuu'}`);
   row('Palkinto · '+q.reward.label,'Lisäpakka mahdollinen · uusitaan '+date(q.resetsAt));
   row(q.claimed?'Lunastettu':'Lunasta tehtävä','Luovuta pyydetyt kortit',q.canClaim&&!q.claimed?confirm('Luovuta pyydetyt kortit',q.reward.label,'economy',{kind:'merchant_quest',questId:q.id,slot:q.slot}):null,q.canClaim);
   return {title:q.title,sub};
  }
  case 'auction42':{
   row('Listaa sankari','Vain vapaa kortti · lähtöhinta 2 kultaa',()=>open('sellHero42'),true);
   row('Päivitä tarjoukset','Tarkista hinnat ja oma tilanne',refresh);
   if(!t.auctions.length)row('Ei avoimia huutoja','Sankarien huudot näkyvät tässä.');
   for(const o of t.auctions){
    const timing='Päättyy '+date(o.ends),label='Huuda · '+o.name+' · '+gold(o.price);
    if(o.mine)row('Oma · '+o.name,o.bids?o.bids+' tarjousta · '+timing:'Peru ilmoitus · '+timing,o.bids?null:confirm('Peru ilmoitus',o.name,'economy',{kind:'cancel',listingId:o.id}));
    else if(o.winning)row('Johdat · '+o.name,timing);
    else row(label,timing,cash>=o.price?confirm(label,'Varaa tarjous tililtä','economy',{kind:'bid',listingId:o.id,bidCents:o.price}):null,true);
   }
   return {title:'Sankarihuutokauppa',sub};
  }
  case 'sellHero42':{
   let free=0;
   leaders.forEach((h,i)=>{
    if(!h.instance||duty42(s,i)!=='Vapaa')return;
    const label='Listaa · '+h.name+' #'+(i+1),detail='7 päivää · lähtöhinta 2 kultaa';
    row(label,detail,confirm(label,detail,'economy',{kind:'list',heroId:h.instance,priceCents:200,mode:'auction',durationDays:7}),true,h.art42);free++;
   });
   if(!free)row('Ei vapaita sankareita','Tehtäviin sidottuja kortteja ei voi myydä.');
   return {title:'Valitse myytävä kortti',sub};
  }
 }
}