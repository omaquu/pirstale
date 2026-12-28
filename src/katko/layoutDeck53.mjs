import {panel53,offset53} from './layout53.mjs';
import {deckPlan41} from './deck41.mjs';
import {cityLayout46} from './city46layout.mjs';
import {tools45} from './tools45.mjs';
import {formation40,drop40} from './formation40.mjs';

// Keep the saved anchor on the closed hand. The drawer extends upwards;
// only move the hand when that extension would leave the viewport.
export function deck53(s,u){
  if(!s.layout53||!s.g.strategy46||s.fold40)return formation40(s,u);
  const {W,H}=u,v=deckPlan41(W,H,false,true);
  cityLayout46(v);
  const y=Math.max(0,Math.floor(v.previewBottom));
  const above=s.reserveOpen43?Math.max(0,y-Math.floor(v.drawer.y)):0;
  panel53(s,u,'deck','Joukot',{x:0,y,w:W,h:H-y,above},()=>formation40(s,u));
  // table41 draws this bank inside the hand while a modal is up. Don't
  // draw it twice or let a detached bank cover the open reserve drawer.
  if(s.m||s.reserveOpen43)return;
  // Use the very same local geometry as the formation, including new tools.
  // An explicitly repositioned bank remains independently draggable.
  const {nav,tools}=s.deck43;
  const r={...nav,h:tools.y+tools.h-nav.y,parent:offset53(s,'deck')};
  panel53(s,u,'tools','Kaupunki',r,()=>tools45(s,u,s.deck43));
}
export function drop53(s,x,y){
  const {dx,dy,scale}=offset53(s,'deck');
  return drop40(s,(x-dx)/scale,(y-dy)/scale);
}
