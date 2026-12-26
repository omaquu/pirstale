import rules from './terms42.json' with {type:'json'};
import {pay,check} from './idle.mjs';
// Production time is capped by the idle engine. Do not fast-forward the meal
// clock on a map-day command, lighting change, or discarded offline hours.
export const mealTicks=rules.mealHours*720;
export const provision42=()=>({missing:0,careUntil:0,carry:{}});
export function efficiency42(g){
 if(!g.supply42)return 100;
 const lacks=Number(g.supply42.missing>0)+Number(g.terms42.unpaid>0);
 return 100-rules.shortfall*lacks+(g.tick<g.supply42.careUntil?rules.careBonus:0);
}
// Centi-units keep whole inventories and make ten short logins equivalent
// to one long one. No XP or material is granted for a fractional unit.
export function mineral42(g,key,n){
 if(!g.supply42||!n)return n;
 const a=g.supply42.carry,total=(a[key]||0)+n*efficiency42(g);
 a[key]=total%100;return Math.floor(total/100);
}
export function supper42(g,count){
 if(!g.supply42||g.tick%mealTicks)return;
 const meal=Math.min(count,g.stock.food);
 if(meal)pay(g,{food:meal});
 g.supply42.missing=count-meal;
}
export function provisionOrder42(g,k){
 const q=g.supply42;
 if(k==='meal42'){
  check(q.missing>0,'Linnaväki on jo ruokittu.');pay(g,{food:q.missing});q.missing=0;
  return 'Linnaväki sai eväät.';
 }
 check(k==='care42'&&g.tick>=q.careUntil,'Työväen hoito on jo käynnissä.');
 pay(g,{potion:1});q.careUntil=g.tick+mealTicks;
 return 'Työväki hoidettu · kaivostuotanto +'+rules.careBonus+' %.';
}
