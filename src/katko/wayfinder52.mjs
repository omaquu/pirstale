// All locations use one order. The selected location recentres, never toggles away.
export function directions52(s){
 const go=tab=>()=>s.open(tab);
 return [
   {name:'Kaupunki',symbol:'castle',active:!s.map,run:()=>s.map?s.swap():s.pan=0},
   {name:'Retkikartta',symbol:'compass',active:s.map,run:()=>s.map?s.center():s.swap()},
   ...(s.map?[{name:'Päivän matkat',symbol:'time',run:go('day47')}]:[]),
   {name:'Sankarit',symbol:'hero',run:go('heroes')},
   {name:'Joukot',symbol:'cards',run:go('cards')},
   {name:'Vahvistukset',symbol:'shield',run:go('craft')},
   {name:'Valtakunta',symbol:'log',run:go('realm')},
   {name:'Asetukset',symbol:'gear',run:go('settings')},
 ];
}
export function railLayout52(width,height,top,count,expanded){
 const margin=width<620?5:10,w=Math.min(width-margin*2,width<620?134:158);
 const free=height-top-6,visible=Math.min(expanded?count:2,Math.max(2,Math.floor((free-44)/34)));
 const cell=Math.min(46,Math.max(34,Math.floor((free-44)/visible)));
 const h=visible*cell+44;
 return {x:width-w-margin,y:top,w,h,visible,cell};
}
export const daylight52={
 Aamu:'Auringonnousu lämmittää värejä ja varjot lyhenevät.',
 Päivä:'Aurinko valaisee maaston ja rakennukset kirkkaasti.',
 Ilta:'Laskeva aurinko pidentää varjoja. Ikkunoihin syttyy valoja.',
 Yö:'Maasto tummuu ja lyhdyt erottuvat paremmin.'
};
export function lightInfo52(sky){
 return `${sky.name} · ${sky.time} — ${daylight52[sky.name]} Valo ei muuta liikettä, tuotantoa tai taistelua.`;
}
