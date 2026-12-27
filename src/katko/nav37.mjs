// All geometry is in map units. No camera, Three.js, random stream or fog cache.
import {around,coords,hash,MAP37,route,terrain} from './land.mjs';
import {roadCells51} from './road51.mjs';

const keep=p=>p?.kind==='castle'||p?.kind==='fort';
const key=(x,y)=>`${x},${y}`;
const fronts=[[0,1],[1,0]], sides=[...fronts,[0,-1],[-1,0]];
const valid=id=>typeof id==='string' && /^-?(?:0|[1-9]\d{0,8}),-?(?:0|[1-9]\d{0,8})$/.test(id) && key(...coords(id))===id;

// A whole open lane on each integer row and column; a tree or boulder occupies
// the interior of a unit square. Radius includes clearance for the mounted party.
// Densities and offsets are independent of tile boundaries and render quality.
function scatter(a,b,seed,points){
  const modern=seed>=MAP37, r=hash(a,b,seed^8),z=hash(a,b,seed^57);
  const u=hash(a,b,seed^22),v=hash(a,b,seed^23);
  let x=modern?a+.5:a/2+u*.45, y=modern?b+.5:b/2+v*.45;
  const k=terrain(x,y,seed);
  let id,h;
  if(k==='sand'&&z<.3){id=4;h=.16+r*.23}
  else if((k==='peak'||k==='ash'||k==='snow'&&r<.24)&&z<.61){id=k==='snow'?6:k==='ash'?7:r>.38?5:4;h=.4+z*1.89+hash(a,b,seed^56)*.24}
  else if(r<({wood:.86,plain:.32,snow:.33,dune:.037}[k]||0)){id=k==='snow'?3:k==='dune'?2:z>.28?0:1;h=.39+z*.71}
  if(id===undefined)return;
  const radius=Math.min(.46,id<4?.27+h*.12:.29+h*.16);
  if(modern){
    const jitter=.49-radius;
    x+=(2*u-1)*jitter; y+=(2*v-1)*jitter;
    for(const p of points){
      const dx=x-p.x,dy=y-p.y;
      if(dx*dx+dy*dy<(keep(p)?1.15:.85)**2)return;
      if(keep(p)){
        const s=p.kind==='castle'?1:.77;
        if((dx+1.11*s)**2+(dy+.74*s)**2<=(1.21*s+radius)**2)return;
      }
    }
  }
  return {x,y,art:'land'+id,h,phase:r*6.28,tree:id<4,radius};
}
export function flora37(seed,x,y,w,h){
  const points=around(x+w/2,y+h/2,w/2+4,h/2+4,seed), out=[];
  const n=seed>=MAP37?1:2;
  for(let i=n*x;i<n*(x+w);i++)for(let j=n*y;j<n*(y+h);j++){
    const q=scatter(i,j,seed,points);
    if(q)out.push(q);
  }
  return out;
}

// The door is the bridge toe. The painting's masonry lies NW, centred at
// (-1.11,-.74) with radius 1.21 (fort: ×.77). Reserve the enclosing grid
// nodes including the toe; only east/south neighbours face the gate.
function blocked(g,points,from){
  const cells=new Set();
  for(const p of points){
    if(g.treasures?.includes(p.id))continue;
    cells.add(p.id);
    if(keep(p))for(let i=p.kind==='castle'?2:1;i>=0;i--){
      cells.add(key(p.x-i,p.y));cells.add(key(p.x-i,p.y-1));
    }
  }
  for(const h of [g,...(g.wings||[]),...(g.invaders||[])]){
    if(!h.paused && h.at!==from)cells.add(h.at);
  }
  return cells;
}
// Spawn, recall and retreat never place a unit inside masonry or another unit.
export function station37(g,id,guard=false,from){
  if(!g.nav37)return id;
  const [x,y]=coords(id),points=around(x,y,9,9,g.seed),cells=blocked(g,points,from);
  const offsets=guard?[[0,0],[1,-1],[-1,1],...sides]:sides;
  for(const [dx,dy] of offsets)if(!cells.has(key(x+dx,y+dy)))return key(x+dx,y+dy);
  for(let n=1;n<=6;n++)for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){
    const at=key(x+i,y+j);
    if(Math.max(Math.abs(i),Math.abs(j))===n&&!cells.has(at))return at;
  }
  throw Error('Vapaata lähtöruutua ei löytynyt.');
}
export function adjacent37(from,id,p){
  if(!valid(id)||!valid(from))return false;
  const [x,y]=coords(id),[a,b]=coords(from);
  return (keep(p)?fronts:sides).some(([dx,dy])=>x+dx===a && y+dy===b);
}

export function path37(g,from,to,stepCost,astar){
  if(!valid(from)||!valid(to)||from===to)return [];
  const [sx,sy]=coords(from),[u,v]=coords(to),len=Math.max(Math.abs(sx-u),Math.abs(sy-v));
  const x=len>48?sx+Math.round(32*(u-sx)/len):u, y=len>48?sy+Math.round(32*(v-sy)/len):v;
  const target=key(x,y),cx=(sx+x)/2,cy=(sy+y)/2,w=Math.abs(sx-x)/2+10,h=Math.abs(sy-y)/2+10;
  const points=around(cx,cy,w+4,h+4,g.seed),cells=blocked(g,points,from);
  if(cells.has(from))return [];
  const p=points.find(p=>p.id===target);
  const approach=cells.has(target);
  if(approach && !p && len<=48){
    const unit=[g,...(g.wings||[]),...(g.invaders||[])].some(h=>!h.paused && h.at===target);
    if(!unit)return []; // Clicking masonry is not an order to walk behind it.
  }
  const goals=approach?(keep(p)?fronts:sides).map(([dx,dy])=>key(x+dx,y+dy)).filter(id=>!cells.has(id)):[target];
  if(!goals.length || goals.includes(from))return [];
  const tested=new Map();
  function open(prev,a,b,id){
    if(Math.abs(a-cx)>w||Math.abs(b-cy)>h||cells.has(id))return false;
    if(prev.x===a||prev.y===b)return true;
    if(cells.has(key(prev.x,b))||cells.has(key(a,prev.y)))return false;
    // Both diagonals cross the centre of one unit square. Even with maximum
    // jitter every generated radius covers its centre. No other square can touch.
    const i=Math.min(prev.x,a),j=Math.min(prev.y,b),k=key(i,j);
    if(!tested.has(k))tested.set(k,!scatter(i,j,g.seed,points));
    return tested.get(k);
  }
  const roads=g.strategy46 && roadCells51(g,cx,cy,w,h);
  const price=roads ? (a,b,seed)=>stepCost(a,b,seed,roads.has(key(a,b))) : stepCost;
  return route(from,target,astar,g.seed,price,{goals,open,minStep:roads?.size ? .5 : 1});
}