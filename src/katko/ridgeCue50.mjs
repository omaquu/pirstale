import {altitude50,cover50} from './ground50.mjs';
import {active,cards,commanderMoves} from './combat.mjs';

// Draw only at clear sites. A target gets the actual incoming reduction,
// never a hypothetical penalty for a melee stack about to run into range.
export function ridgeCue50(s,u,l,cells,b,range,victims){
 if(!b.field50||b.siege||b.result||s.anim||s.m)return;
 const {c}=u, actor=active(b), from=b.command?-1:actor.cell;
 const canShoot=b.command?commanderMoves(b.leader)[s.choice]?.ops.some(([op])=>op==='hit'):
    actor.side===0&&cards[actor.type].range>1&&cards[actor.type].target!=='ally';
 const taken=new Set(b.units.filter(v=>v.hp).map(v=>v.cell));
 c.save();
 for(let cell=0;cell<cells.length;cell++){
   const tier=altitude50(b,cell);
   if(!tier||b.blocks.includes(cell))continue;
   const [x,y,d]=l.point(cell),{area}=cells[cell];
   const penalty=canShoot&&victims.includes(cell)?cover50(b,from,cell):0;
   const high=tier===2,lit=area.contains(s.mx,s.my);
   if(lit)s.tip=(taken.has(cell)&&s.tip?s.tip+' · ':'')+`Korkeus ${tier}`+
     (penalty?` · Laukaus −${penalty} %`:taken.has(cell)?'':' · Suoja alhaalta tulevilta laukauksilta');
   if(penalty){
     const w=Math.min(49,Math.max(28,d*.71)),h=Math.min(18,Math.max(12,d*.24));
     const xx=x-d*.22,yy=Math.max(l.top+h*.55,y-d*.64);
     c.beginPath();c.roundRect(xx-w/2,yy-h/2,w,h,4);
     c.fillStyle='#241924ef';c.fill();c.strokeStyle='#e7b45b';c.lineWidth=1;c.stroke();
     u.txt('−'+penalty+' %',xx,yy,h*.8,'#ffe0a2','center',w-3,true);
   }else if(!taken.has(cell)&&(high||range.has(cell)||lit)){
     const w=Math.max(2.5,Math.min(6,d*.09));
     c.beginPath();
     for(let i=0;i<tier;i++){
       const cy=y+i*w*.84;
       c.moveTo(x-w,cy);c.lineTo(x,cy-w*.65);c.lineTo(x+w,cy);
     }
     c.lineWidth=3.5;c.strokeStyle='#23170cb0';c.stroke();
     c.lineWidth=1.6;c.strokeStyle=lit?'#fffbd9':'#ffe6a9ec';c.stroke();
   }
 }
 c.restore();
}
