import {bridgeClip,bridgeWalk} from './bridge43.mjs';
import { drawPeople41 } from './people41.mjs';
export { warmPeople41 } from './people41.mjs';

// Travel in screen-space arc length. Distance freezes at each end of a street
// while a courier pauses; never reset the gait on an intermediate corner.
export function pace40(path, seconds, speed) {
  if (!path || path.length < 2 || !(speed > 0)) return null;
  const lengths = [];
  let total = 0;
  for (let j = 1; j < path.length; j++) {
    const d = Math.hypot(path[j][0] - path[j - 1][0], path[j][1] - path[j - 1][1]);
    lengths.push(d);
    total += d;
  }
  if (!(total > 0)) return null;
  const period = total / speed + 1.25,
    lap = Math.floor(seconds / period),
    walked = Math.min(total, (seconds % period) * speed),
    back = lap % 2;
  let at = back ? total - walked : walked;
  for (const [j, d] of lengths.entries()) {
    if (!(d > 0)) continue;
    if (at > d + 0.0001) {
      at -= d;
      continue;
    }
    const [x, y] = path[j],
      dx = path[j + 1][0] - x,
      dy = path[j + 1][1] - y;
    return {
      x: x + (dx * at) / d,
      y: y + (dy * at) / d,
      distance: lap * total + walked,
      facing: (dx < 0 ? -1 : 1) * (back ? -1 : 1),
    };
  }
  return null;
}
const ease = t => (t=Math.min(1,Math.max(0,t)), t*t*(3-2*t));
const pitch = .365; // projected ground depth per unit of horizontal travel

// Measure the surveyed line in body lengths on the ground, not image pixels.
// Integrate 1/h along each segment; applying today's depth to the whole trip
// would make the boots accelerate on every trip back from the quay.
function stroll(path, i, t, height, lane, crossing) {
  const segments = [], scale = height / 540;
  const size = y => Math.max(12,(scale*12.5 + .046*y) * (1 + .024*(i%3-1)));
  // Offset each street in the ground plane, using the local tangent so the
  // inside and outside lanes stay separated through the merchant's hairpin.
  const line=crossing?bridgeWalk(path,lane,scale):path.map(([x,y],j)=>{
    const a=path[Math.max(0,j-1)], b=path[Math.min(path.length-1,j+1)];
    const dx=b[0]-a[0], dy=(b[1]-a[1])/pitch;
    const w=lane*16.8*scale/(Math.hypot(dx,dy)||1);
    return [x-dy*w,y+dx*w*pitch];
  });
  let length = 0;
  for(let j=1; j<line.length; j++) {
    const [x,y]=line[j-1], dx=line[j][0]-x, dy=line[j][1]-y;
    if (!dx && !dy) continue;
    const h=size(y), r=size(y+dy)/h-1, log=Math.log1p(r);
    const d=Math.hypot(dx,dy/pitch)/h*(r ? log/r : 1);
    segments.push({x,y,dx,dy,r,log,d,at:length});
    length+=d;
  }
  if (!length) return null;
  function point(s) {
    const q=segments.find(v=>s<=v.at+v.d) || segments.at(-1);
    const u=Math.min(1,Math.max(0,(s-q.at)/q.d));
    const f=q.r ? Math.expm1(q.log*u)/q.r : u;
    return [q.x+q.dx*f,q.y+q.dy*f];
  }
  const speed=.535+((i*7)%11)*.029, walk=length/speed, period=walk+1.25;
  const seconds=t+i*5.87, lap=Math.floor(seconds/period), local=seconds-lap*period;
  const marched=Math.min(length,local*speed), at=lap%2 ? length-marched : marched;
  const [x,y]=point(at), a=point(at-.35), b=point(at+.35);
  // Use the time at each terminus for a planted half turn. The direction is
  // always a rotation about the vertical axis, never a negative scale.
  const turn=ease((local-walk-.08)/1.07);
  const angle=Math.atan2((b[1]-a[1])/pitch,b[0]-a[0])+Math.PI*((lap%2)+turn);
  const movement=ease(Math.min(local,walk-local)/.18);
  const phase=(lap*length+marched)/.64;
  return {id:`street:${i}`,type:i%3,x,y,h:size(y),angle,phase,movement,
    action:movement?'walk':'pause', breath:Math.sin(seconds*2.7),pivot:Math.sin(turn*Math.PI)};
}

export function residents41(boxes,g,t,height) {
  const paths=boxes.streets40, crew=[];
  if(paths?.length) {
    const population=4+2*Math.min(g.level.castle||1,5);
    for(let i=0;i<population;i++) {
      // Fixed lanes, not a visibility test. Passing couriers keep both IDs.
      const lane=[-.5,.5,-1.5,1.5][Math.floor(i/paths.length)%4];
      const q=stroll(paths[i%paths.length],i,t,height,lane,i%paths.length===0&&!!boxes.market40);
      if(q) crew.push(q);
    }
  }
  for (const [i,w] of (boxes.workers41||[]).entries()) {
    if(w.h>0) crew.push({...w,id:w.id??`worker:${i}`,worker:true,type:0});
  }
  return crew;
}
export function promenade40(c,boxes,g,t,draw) {
  c.save();
  if(g.realm40&&boxes.market40)bridgeClip(c);
  drawPeople41(c,residents41(boxes,g,t,c.canvas.height));
  c.restore();
}
