import {surface,art} from './relief.mjs';
import {tilt} from './routing.mjs';

// Track dimensions live in the survey's unforeshortened ground plane.
export const gauge=y=>.39+.00178*y;
export const halfGauge=6.2;
export function onRail(path,d,chord=9){
  const [x,v]=path.sample(d),l=path.sample(d-chord),r=path.sample(d+chord);
  return [x,v*tilt,Math.atan2(r[1]-l[1],r[0]-l[0])];
}
const ground={
  vale:['#76543055','#86593585','#482f1ec0','#392317','#836040','#bd9565','#dbc696','#807457'],
  elf: ['#66602b55','#8d683f85','#46321ec0','#41311f','#866c46','#b3a36a','#d8cc99','#837445'],
  iron:['#38303958','#473b3f8c','#302327bf','#221c23','#675049','#95745b','#b8aba0','#595565']
};
// Transparent plate only over the surveyed floors; no painted street
// underneath or double darkness where two recipes share the same rail.
export function trackBed(routes,people){
  const plate=surface(2400,625),c=plate.getContext('2d');
  c.scale(2.5,2.5);c.translate(0,-246);c.scale(1,tilt);
  let seed=413;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const colors=people==='ember'?ground.iron:ground[people]||ground.vale;
  const beds=[new Path2D(),new Path2D(),new Path2D()], rails=new Path2D();
  const sleepers=[],grit=[],occupied=new Set();
  for(const {path} of routes){
    const n=Math.ceil(path.total/2),points=[];
    for(let i=0;i<=n;i++){
      const [x,y,a]=onRail(path,path.total*i/n);
      points.push({x,v:y/tilt,k:gauge(y),a,dx:-Math.sin(a),dy:Math.cos(a)});
    }
    function shoulder(dst,w,scatter){
      for(let j=0;j<2;j++)for(let i=0;i<=n;i++){
        const p=points[j?n-i:i], d=(j?-1:1)*p.k*(w+scatter*(rand()-.5));
        dst[j||i?'lineTo':'moveTo'](p.x+d*p.dx,p.v+d*p.dy);
      }
      dst.closePath();
    }
    shoulder(beds[0],17,10);shoulder(beds[1],12,5);shoulder(beds[2],8.4,2.5);
    for(const sign of [-1,1]){
      for(const [i,p] of points.entries()){
        const d=sign*halfGauge*p.k;
        rails[i?'lineTo':'moveTo'](p.x+d*p.dx,p.v+d*p.dy);
      }
    }
    // Use spatial occupancy, not recipe count, for tie spacing on shared legs.
    for(let i=1;i<n;i++){
      const p=points[i],x=Math.round(p.x/3),v=Math.round(p.v/3);
      const cell=v*512+x;
      if(occupied.has(cell))continue;
      for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)occupied.add(cell+j*512+k);
      sleepers.push(p);
      for(let j=0;j<27;j++){
        const d=(j<13?7+rand()**1.5*15:rand()*11)*(rand()<.5?1:-1)*p.k;
        grit.push([p.x+d*p.dx+rand()*5-2.5,p.v+d*p.dy+rand()*6-3, .46+rand()**2*1.95]);
      }
      i+=Math.max(1,Math.round(3.55*p.k)-1);
    }
  }
  // Ragged bank beneath the sleepers. Project a strip of the local painted
  // earth through the outer shoulder mask, with individual chips above it.
  const earth=people==='iron'?art.ironCourt:art.court;
  if(earth?.naturalWidth){
    c.save();c.clip(beds[0]);c.globalAlpha=.58;
    for(let i=0;i<5;i++)for(let j=0;j<6;j++){
      c.save();c.translate(i*202,246/tilt+j*157);c.scale(i%2?-1:1,j%2?-1:1);
      c.drawImage(earth,498,590,405,119,i%2?-203:0,j%2?-158:0,203,158);c.restore();
    }
    c.restore();
  }
  beds.forEach((shape,i)=>{c.fillStyle=colors[i];c.fill(shape)});
  // Coarse chips have a buried dark foot and an exposed top face. The
  // scatter overlaps the cut bank rather than stopping at a hard border.
  for(const [x,v,size] of grit){
    c.globalAlpha=.27+rand()*.57;
    if(size>1.5){c.fillStyle=colors[3];c.fillRect(x-size*.6,v-.3,size*1.4,size*1.65)}
    c.fillStyle=colors[3+Math.floor(rand()*5)];c.fillRect(x-size*.62,v-size*.61,size*1.24,size*1.15);
    if(size>2){c.fillStyle=colors[6];c.fillRect(x-size*.5,v-size*.65,size*.7,.7)}
  }
  c.globalAlpha=1;
  for(const {x,v,k,a} of sleepers){
    c.save();c.translate(x,v);c.scale(k,k);c.rotate(a+Math.PI/2+(rand()-.5)*.084);
    const w=17+rand()*4;
    c.fillStyle='#160f10a0';c.fillRect(-w/2,-1.3,w+.6,4.1);
    c.fillStyle=colors[4];c.fillRect(-w/2,-1.7,w,3.55);
    if(art.millBeam?.naturalWidth)c.drawImage(art.millBeam,Math.floor(rand()*16),0,49,14,-w/2,-1.7,w,3.5);
    c.fillStyle=rand()<.55?'#30222167':'#39281e45';c.fillRect(-w/2,-1.7,w,3.5);
    c.fillStyle='#e7c68a73';c.fillRect(-w/2,-1.7,w,.43);
    for(const i of [-1,1]){
      c.fillStyle='#241a19';c.fillRect(halfGauge*i-1.6,-1.65,3.2,3.1);
      c.fillStyle='#bc9968';c.fillRect((halfGauge+1.24)*i-.5,-.9,1,1.3);
    }
    c.restore();
  }
  c.lineJoin='round';c.lineCap='butt';
  // Web and rusty flange sit below a narrow polished running surface.
  for(const [dy,width,color] of [[2.3,3.4,'#1c1416c4'],[.7,2.25,'#392b29'],[0,1.55,'#847365'],[-.48,.84,'#ada79a']]){
    c.save();c.translate(0,dy);c.strokeStyle=color;c.lineWidth=width;c.stroke(rails);c.restore();
  }
  for(const {x,v,dx,dy,k,a} of sleepers)for(const side of [-1,1]){
    const d=k*halfGauge*side;
    c.save();c.translate(x+dx*d,v+dy*d);c.rotate(a);
    c.fillStyle=rand()<.5?'#37261976':'#f6dfb590';c.fillRect(-3,-.74,1+rand()*4,1.28);
    if(rand()<.12){c.fillStyle='#332624';c.fillRect(0,-1.2,.84,2.3)}
    c.restore();
  }
  // Timber wheel stops end each siding, once per door rather than per job.
  const stops=new Set();
  for(const {path} of routes)for(const d of [0,path.total]){
    const [x,y,a]=onRail(path,d,3),id=x+':'+y;
    if(stops.has(id))continue;
    stops.add(id);
    c.save();c.translate(x,y/tilt);c.rotate(a);c.scale(gauge(y),gauge(y));
    c.fillStyle='#251919';c.fillRect(-2,-11,5,22);
    if(art.millBeam?.naturalWidth){c.rotate(Math.PI/2);c.drawImage(art.millBeam,-11,-1.7,22,3.8)}
    c.restore();
  }
  return plate;
}
