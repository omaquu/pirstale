import {image,gold,light} from './ink35.mjs';
import {leaders} from './pirstale.mjs';
// Render-only sorting. The server and all active posts retain their saved indices.
export function compare59(a,b){
  const tier=q=>q.blocked?.tier ?? leaders[q.id]?.draft?.hero?.tier ?? -1;
  return tier(b)-tier(a) || Number(!!a.blocked)-Number(!!b.blocked);
}
export function choices59(available,s){
  if(!s.unavailable59?.length)return available;
  const blocked=s.unavailable59.map(blocked=>({blocked}));
  return [...available,...blocked];
}
// Blocked prints are explanatory placards, never items in the command array.
export function unavailableCard59(u,h,x,y,w,height){
  const {c,txt}=u;
  const img=image(h.name.toLowerCase()),cy=y+height*.43;
  c.save();u.plate(x,y,w,height,0);
  if(img){
    const band=Math.min(w*.65,height*.54);
    c.globalAlpha=.54;c.drawImage(img,x+3,cy-band/2,w-6,band);c.globalAlpha=1;
  }
  txt(h.name,x+w/2,y+height*.094,Math.min(18,height*.14),light,'center',w-8,true);
  txt('VARATTU',x+w/2,y+height*.77,Math.min(13,height*.1),gold,'center',w-6);
  txt(h.reason,x+w/2,y+height*.91,Math.min(15,height*.122),light,'center',w-6);
  c.restore();
}
