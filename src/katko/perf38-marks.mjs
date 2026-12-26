import { attackable } from './intent35.mjs';
import { dim } from './relief.mjs';

// Orthographic map: one cell has the same projected size at every depth.
// The rider paintings share the same 192 px hoof-to-crest crop. Never clamp
// one party in screen pixels while the camera magnifies its opponent.
export const mountHeight = zoom => .90 * zoom;

// Only use hit-tested sightings produced by this frame. Pending records name
// the defender's tile; their attacker must be sighted independently.
export function combatMarks(c,g,hits,target,w,h,t,hud){
  const out=[];
  if(!target&&!g.pending?.length)return out;
  const small=h<510, top=hud?Math.min(h*.32,small?82:110):0;
  const bottom=h-(hud?Math.min(h*.4,142):0);
  const r=Math.min(w<520||small?16:21,(bottom-top-6)*.44,w*.25);
  if(r<6)return out;
  for(const q of hits){
    if(q.kind==='cart'||q.x+q.w/2<0||q.x-q.w/2>w||q.y<0||q.y-q.h>h)continue;
    const pending=q.enemy&&g.pending?.some(e=>e.attackerId===q.unitId);
    if(!pending&&!(target===q.id&&attackable(g,target)))continue;
    if(out.some(a=>a.id===q.id))continue;
    const x=dim(q.x,r+3,w-r-3);
    const hover=q.y-q.h-(q.im.gate?dim(q.w*.19,14,82):0)-r-7+3*Math.sin(t*3.5);
    const y=dim(hover,top+r+3,bottom-r-3);
    out.push({id:q.id,x,y});
    c.save();c.translate(x,y);c.scale(r/20,r/20);
    c.lineJoin='round';c.lineCap='round';
    // Enamel pendant, warm rim and a down-facing point at the unit.
    c.beginPath();c.arc(0,0,17,0,Math.PI*2);
    c.strokeStyle='#241424';c.lineWidth=5;c.stroke();
    const enamel=c.createLinearGradient(0,-17,0,17);
    enamel.addColorStop(0,'#ba3531');enamel.addColorStop(.52,'#730f27');enamel.addColorStop(1,'#340f23');
    c.fillStyle=enamel;c.fill();c.strokeStyle='#ffcb74';c.lineWidth=1.6;c.stroke();
    c.fillStyle='#ffdb82';c.beginPath();c.moveTo(-5,17);c.lineTo(5,17);c.lineTo(0,22);c.fill();
    for(const a of [-.77,.77]){
      c.save();c.rotate(a);
      c.beginPath();c.moveTo(-2.8,8);c.lineTo(-2.25,-14);c.lineTo(0,-20);c.lineTo(2.25,-14);c.lineTo(2.8,8);c.closePath();
      c.strokeStyle='#291929';c.lineWidth=2.6;c.stroke();c.fillStyle='#fffbea';c.fill();
      c.beginPath();c.moveTo(0,-18);c.lineTo(2.2,-13);c.lineTo(2.65,7);c.lineTo(0,7);c.fillStyle='#9bbdd5';c.fill();
      c.beginPath();c.moveTo(-6,9);c.quadraticCurveTo(0,6,6,9);c.moveTo(0,9);c.lineTo(0,16);
      c.lineWidth=5;c.stroke();c.strokeStyle='#ffd176';c.lineWidth=2.7;c.stroke();
      c.fillStyle='#ffe697';c.beginPath();c.arc(0,16,2.1,0,7);c.fill();c.restore();
    }
    c.restore();
  }
  return out;
}

// Only the ground ellipses separate actors. A roof, canopy or lance is
// NOT an obstacle. Never feed an offset into travel, AP, sight or picking.
function contact(p,size){
  if(p.enemy)return [p.x,p.y,.43*p.h+.37*size+3,.12*p.h+.121*size+4];
  if(p.kind==='fort'||p.kind==='castle')return [p.x,p.y-.113*p.h,.47*p.w+.37*size+3,.118*p.h+.121*size+4];
  if(p.kind==='ore'||p.kind==='shards'||p.kind==='cave')return [p.x,p.y-.101*p.h,.49*p.w+.37*size+3,.105*p.h+.121*size+4];
}
// Score both shoulders of a visible opponent. Prefer the approach side,
// but don't park on a tree stump or on the neighbouring castle's toe.
export function meetingSide(x,y,p,size,hits,items){
  const reach=.43*p.h+.4*size+3;
  let best=Infinity,side=-1;
  for(const sign of [-1,1]){
    const u=p.x+sign*reach,v=p.y+dim((y-p.y)*.27,-.17*size,.19*size);
    let score=Math.abs(x-u)/reach;
    for(const q of hits){
      if(q===p)continue;
      const shape=contact(q,size);if(!shape)continue;
      const [a,b,rx,ry]=shape;
      if(Math.hypot((u-a)/rx,(v-b)/ry)<1)score+=20;
    }
    for(const q of items){
      if(!q.tree||Math.abs(q.x-u)>q.w+size)continue;
      if(Math.hypot((q.x-u)/(.32*q.w+.27*size),(q.y-.2*q.h-v)/(.24*q.h+.14*size))<1)score+=2.2;
    }
    if(score<best){best=score;side=sign}
  }
  return side;
}
export function separateMount(x,y,size,hits,approach=null,blend=1){
  let a=x,b=y;
  if(approach){
    const p=approach,enemy=p.enemy,keep=p.im?.gate!=null;
    // Let the two horses stand flank to flank, or stop just outside
    // the bridge / pit. For a frontal camera, stagger rather than
    // stacking the actors vertically or hiding one behind a building.
    const side=p.side??(keep?1:x>p.x+.055*size?1:-1);
    const u=keep?p.x+p.w*p.im.toe+.29*size:p.x+side*(enemy?.43*p.h+.4*size+3:.33*p.w+.32*size);
    const v=p.y+(enemy?dim((y-p.y)*.27,-.17*size,.19*size):keep?.19*size+3:.145*size+3);
    a+=(u-x)*blend;b+=(v-y)*blend;
  }
  // Project along the bearing only for actual foot contacts. Repeat
  // locally if moving off one footing brought us against another.
  for(let n=0;n<4;n++){
    let changed=false;
    for(const p of hits){
      if(Math.abs(p.x-a)>p.w+size||Math.abs(p.y-b)>p.h+size)continue;
      const shape=contact(p,size);if(!shape)continue;
      const [cx,cy,rx,ry]=shape,dx=a-cx,dy=b-cy;
      const d=Math.hypot(dx/rx,dy/ry);
      if(d<.99999){
        a=cx+(d?dx/d:0);b=cy+(d?dy/d:ry);changed=true;
      }
    }
    if(!changed)break;
  }
  return [a,b];
}