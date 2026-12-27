import {panel53,offset53} from './layout53.mjs';
import {deckPlan41} from './deck41.mjs';
import {cityLayout46} from './city46layout.mjs';
import {tools45} from './tools45.mjs';
import {formation40,drop40} from './formation40.mjs';

// Translate a whole deployment surface, not the underlying formation. All
// drag calculations remain in its own coordinate system, including the drawer.
export function deck53(s,u){
  if(!s.layout53||!s.g.strategy46||s.fold40)return formation40(s,u);
  const {W,H}=u,v=deckPlan41(W,H,false,true);
  v.logOpen=!!s.cityLog40;v.drawerOpen=!!s.reserveOpen43;cityLayout46(v);
  const top=Math.max(0,Math.floor(v.drawerOpen?v.drawer.y:v.previewBottom));
  panel53(s,u,'deck','Joukot',{x:0,y:top,w:W,h:H-top},(dx,dy)=>{
    if(dy<0){
      const y=Math.max(H,v.y-dy);
      u.sprite('table42',0,y,W,H-dy-y,true);
      u.rect(0,y,W,H-dy-y,'#14080cb8');
    }
    formation40(s,u);
  });
  if(!s.m&&!s.reserveOpen43){
    const {dy}=offset53(s,'deck');
    const r={...v.nav,y:v.nav.y+dy,h:v.tools.y+v.tools.h-v.nav.y};
    const tools={...v.tools,y:v.tools.y+dy};
    panel53(s,u,'tools','Kaupunki',r,()=>tools45(s,u,{...v,tools,nav:{...v.nav,y:r.y}}));
  }
}
export function drop53(s,x,y){
  const {dx,dy}=offset53(s,'deck');
  return drop40(s,x-dx,y-dy);
}
