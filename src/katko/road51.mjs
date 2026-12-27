// The 3D map, minimap and both armies use the same surveyed footpaths. A
// camera-sized graph would change junctions on pan. Give each curve to its
// first endpoint and include its neighbours across district seams instead.
import {around} from './land.mjs';
import {footpaths} from './map36-paths.mjs';
import {known} from './vision.mjs';

const size=32, margin=10; // paths <8 tiles plus the perpendicular bend
const districts=new Map();
const flat=()=>0;
function district(g,i,j){
  // Match the chart's 16x16 chunks. Include a one-chunk halo in the cache
  // key so an in-place reveal can change even a previously rejected bend.
  const chart=g.chart;
  if(!chart || !(chart[`${2*i},${2*j}`] || chart[`${2*i+1},${2*j}`] ||
    chart[`${2*i},${2*j+1}`] || chart[`${2*i+1},${2*j+1}`]))return [];
  const key=`${g.seed}/${i},${j}`;
  let stamp='';
  for(let a=2*i-1;a<=2*i+2;a++)for(let b=2*j-1;b<=2*j+2;b++)stamp+='/'+(chart[`${a},${b}`]??'');
  const old=districts.get(key),treasures=g.treasures??[];
  if(old?.stamp===stamp && old.treasures.length===treasures.length && old.treasures.every((id,i)=>treasures[i]===id))return old.roads;
  const sites=around(i*size+16,j*size+16,28,28,g.seed)
    .filter(p=>known(g,p.x,p.y)&&!treasures.includes(p.id));
  const roads=footpaths(g,sites,flat).filter(([[a,b]])=>Math.floor(a/size)===i && Math.floor(b/size)===j);
  if(districts.size>=64)districts.delete(districts.keys().next().value);
  districts.set(key,{stamp,treasures:treasures.slice(),roads});
  return roads;
}

function nearby(g,x,y,w,h){
  const out=[];
  for(let i=Math.floor((x-w-margin)/size);i<=Math.floor((x+w+margin)/size);i++)
    for(let j=Math.floor((y-h-margin)/size);j<=Math.floor((y+h+margin)/size);j++)
      out.push(...district(g,i,j));
  return out;
}

// Rasterise once per bounded search, not per A* expansion. A road is the
// sequence of grid cells crossed by the painted centreline, not a straight
// shortcut between its ends. Occupancy and corner tests still apply.
export function roadCells51(g,x,y,w=0,h=0){
  const cells=new Set();
  for(const line of nearby(g,x,y,w,h))for(const [a,b] of line){
    const u=Math.round(a),v=Math.round(b);
    if(Math.abs(x-u)<=w && Math.abs(y-v)<=h)cells.add(`${u},${v}`);
  }
  return cells;
}

export function roads51(g,x,y,r,altitude){
  return nearby(g,x,y,r,r)
    .filter(line=>line.some(([a,b])=>Math.abs(x-a)<=r+.5 && Math.abs(y-b)<=r+.5))
    .map(line=>line.map(([a,b])=>[a,b,altitude(a,b,g.seed)]));
}
