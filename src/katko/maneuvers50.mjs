import {campaignCards} from './force35.mjs';

// Alternative orders replace the full printed attack. They never add a free
// action, change targeting or bypass a per-stack charge limit.
const variants={
 pierce:{name:'Murtolaukaus',desc:'Murra 3 kilpeä / ampuja, sitten 70 % isku.',ops:[['sunder',3],['hit',.7]]},
 feint:{name:'Harhautus',desc:'65 % isku ja −4 voimaa kohteen seuraavaan iskuun.',ops:[['hit',.65],['weaken',4]]},
 brace:{name:'Suojaisku',desc:'60 % isku ja 3 kilpeä itselle / yksikkö.',ops:[['hit',.6],['shield',3]]},
 spark:{name:'Säröloitsu',desc:'Murra 2 kilpeä / yksikkö, sitten 75 % isku.',ops:[['sunder',2],['hit',.75]]},
 sweep:{name:'Kaarilyönti',desc:'70 % isku ja 25 % viereisiin vihollisiin.',ops:[['hit',.7],['burst',.25]]},
 ward:{name:'Suojaside',desc:'Paranna 2 HP ja anna 3 kilpeä / parantaja. Käyttää hoitokerran.',ops:[['heal',2],['shield',3]]},
 protect:{name:'Suojaloitsu',desc:'60 % isku ja 4 kilpeä hauraimmalle toverille / yksikkö.',ops:[['hit',.6],['ward',4]]},
};
function tactic(c){
 if(c.target==='ally')return 'ward';
 if(c.ops.some(([op])=>op==='sunder'))return 'feint';
 if(c.style==='bow')return 'pierce';
 if(c.style==='magic')return 'spark';
 if(c.style==='support')return 'protect';
 if(c.ops.some(([op])=>op==='shield'||op==='ward'))return 'sweep';
 return 'brace';
}
const cache=new WeakMap();
export function unitMoves50(b){
 const a=b?.units?.[b.turn],c=campaignCards[a?.type];
 if(!c||b.command||b.result)return [];
 if(!cache.has(c))cache.set(c,[{name:c.skill,desc:c.brief??c.text??'',ops:c.ops},variants[tactic(c)]]);
 return b.field50?cache.get(c):cache.get(c).slice(0,1);
}
