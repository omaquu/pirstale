// Pure world-space fields. No viewport, clock, pack RNG or mutable RNG state.
export function hash(x, y, s = 0) {
  let a = Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801) ^ Math.imul(s, 2246822507);
  a = Math.imul(a ^ (a >>> 16), 0x7feb352d);
  a = Math.imul(a ^ (a >>> 15), 0x846ca68b);
  return ((a ^ (a >>> 16)) >>> 0) / 4294967296;
}
const smooth = (u) => u * u * (3 - 2 * u),
  mix = (a, b, t) => a + (b - a) * t;
export function noise(x, y, s) {
  let i = Math.floor(x),
    j = Math.floor(y),
    a = smooth(x - i),
    b = smooth(y - j);
  return mix(mix(hash(i, j, s), hash(i + 1, j, s), a), mix(hash(i, j + 1, s), hash(i + 1, j + 1, s), a), b) * 2 - 1;
}
export function height(x, y, seed = 0) {
  const rough = noise(x * 0.28, y * 0.28, seed ^ 45) * 0.13 + noise(x * 0.79, y * 0.79, seed ^ 67) * 0.055 + noise(x * 2.7, y * 2.7, seed ^ 103) * 0.026;
  let continent = noise(x / 27, y / 25, seed ^ 21) * 0.64 + noise(x / 10, y / 11, seed ^ 19) * 0.36 + 0.14;
  if(seed>=4294967296){
    const starts=startSites(seed),home=starts[0];
    const distance=p=>Math.max(Math.abs(x-p.x),Math.abs(y-p.y));
    let shore=distance(home)-9;
    // The two outlying garrisons and their patrols need dry ground as well.
    if(seed>=MAP51)shore=Math.min(shore,distance(starts[4])-4,distance(starts[5])-4);
    return Math.max(continent+rough,.20+.34*noise(x/5,y/5,seed^56)*.32-.16*Math.max(0,shore));
  }
  // A temperate cape at spawn, smoothly blended into the unbounded archipelago.
  const t = Math.max(0, Math.min(1, (Math.max(Math.abs(x) * 0.68, Math.abs(y)) - 9) / 9));
  let cape = Math.min(0.59, (x + 12.3) * 0.153, (7.55 - y + 0.16 * x) * 0.18) + noise(x / 5, y / 5, seed ^ 3) * 0.2;
  const elevation = mix(cape, continent, smooth(t)) + rough;
  // Keep the starting peninsula dry, even when the sea rises around its edge.
  const shore = Math.max(Math.abs(x) - 10, y - 6, -y - 8);
  const base = seed ? Math.max(elevation, 0.11 - Math.max(0, shore) * 0.18) : elevation;
  if (!seed || x < -3 || x > 9 || y < -2 || y > 8) return base;
  // Tide inlet, with the mine and the evening shrine on rocky spits.
  const cove = Math.hypot((x-3.1)*.84,y-3.35)-2.36 + .24*noise(x,y,seed^43)+.09*noise(x*3,y*3,seed);
  const spit = Math.max(.93-Math.hypot(x-4,y-2), .97-Math.hypot(x-1,y-5));
  return Math.min(base, .39*Math.max(cove,spit,1.56-Math.hypot(x,y)));
}
function lowlands(x, y, seed) {
  const cover = noise(x * 0.22, y * 0.27, seed ^ 5) + noise(x * 0.71, y * 0.71, seed ^ 8) * 0.45;
  return cover > 0.34 ? 'wood' : 'plain';
}
// Third argument is the world seed. Tile rasterizers can reuse a height as (x,y,h,seed).
export function terrain(x, y, field = 0, worldSeed) {
  const cached = worldSeed !== undefined || !Number.isInteger(field);
  const seed = cached ? worldSeed ?? 0 : field;
  const h = cached ? field : height(x, y, seed);
  if(seed>=4294967296){const home=startSites(seed)[0];if(Math.hypot(x-home.x,y-home.y)<1.9)return 'plain'}
  if (Math.abs(x) < 1.5 && Math.abs(y) < 1.5) return 'plain';
  if (h < 0) return 'sea';
  if (h < 0.078) return 'sand';
  // The pass to Vaskilaki stays below the snow line. Its four easy steps
  // leave enough movement even if the whole approach to Harmaavahti is steep.
  if (seed && Math.hypot(x - 1.5, y + 2.5) < 1.8) return lowlands(x, y, seed);
  const near = Math.max(0, 1 - Math.hypot(x, y) / 26),
    temp = noise(x / 17, y / 18, seed ^ 32) + near * (0.089 * x + 0.14 * y) + 0.18 * noise(x, y, seed ^ 7);
  const ridge = Math.abs(noise(x / 8, y / 9, seed ^ 43) + 0.24 * noise(x / 2, y / 2, seed ^ 80));
  if (((x - 5 + noise(x / 2, y / 2, seed ^ 26)) / 6) ** 2 + ((y + 8 + 1.1 * noise(x / 2, y / 2, seed ^ 12)) / 3.9) ** 2 < 1 || temp < -1.05) return 'snow';
  if (temp > 1.05 || ((x - 15 + noise(x / 3, y / 4, seed ^ 13) * 1.8) / 5.5) ** 2 + ((y + noise(x / 2, y / 2, seed ^ 95)) / 7) ** 2 < 1) return 'dune';
  if (ridge < 0.115 && h > 0.18 && Math.hypot(x, y) > 3) return temp > 0.57 ? 'ash' : 'peak';
  return lowlands(x, y, seed);
}
export const terrainNames = { sea: 'Avomeri', sand: 'Hiekkaranta', snow: 'Tunturit', peak: 'Vuorensola', ash: 'Tuhkamaa', wood: 'Metsä', plain: 'Niitty', dune: 'Aavikko' };
const fixed = [
  ['0,0', 'castle', 'Usvalinna'],
  ['-4,-2', 'ore', 'Rautakolo'],
  ['4,2', 'shards', 'Kuunsärmä'],
  ['-2,3', 'chest', 'Erakon kätkö'],
  ['6,-2', 'fort', 'Harmaavahti'],
  ['2,-4', 'shards', 'Vaskilaki'],
  ['-1,-5', 'shrine', 'Aamunkoi'],
  ['-8,2', 'town', 'Tervala'],
  ['-9,-5', 'fort', 'Korppivahti'],
  ['9,5', 'town', 'Merivaara'],
  ['10,-6', 'ore', 'Pakkaslouho'],
  ['2,-7', 'well', 'Kuurasilmä'],
  ['8,0', 'chest', 'Kultaholvi'],
  ['-6,5', 'well', 'Saarilähde'],
  ['-6,-7', 'shards', 'Kideharju'],
  ['1,5', 'shrine', 'Iltarusko']
];
const starts = 'Kelo Valo Harma Kuu Kilpi Varjo Koivu Savi Talvi Hiisi Viima Utu Kivi Vaski Myrsky Kulta Terva Salama Sysi Sumu Helmi Kuura Vesi Rauta Korpi Jää Raja Kide'.split(' '),
  ends = 'ranta niemi suo vaara salmi laki saari lampi satama metsä kansi kehto rinne koski puro harju kuilu kylä torni petäjä silta kallio viita niitty'.split(' ');
export const coords = (id) => id.split(',').map(Number);
function landmark(id, kind, name) {
  const [x, y] = coords(id);
  return { id, x, y, kind, name, danger: Math.min(6, Math.floor(Math.hypot(x, y) / 13)) };
}
const origin = fixed.map((t) => landmark(...t));
// 33rd bit separates campaign geography from every saved uint32 classic map.
export const MAP37 = 2 ** 33;
export const MAP39 = 2 ** 34;
export const MAP51 = 2 ** 35;
// Even if every single diagonal is a road: 18 LP/day, half LP per cell.
// Extra room covers both gates, patrol starts and adjacent interaction.
const frontierRadius=28*18*2+16;
const worlds=new Map();
const keep37 = kind => kind === 'castle' || kind === 'fort';
function fits37(points,x,y,kind){
  return points.every(p=>{
    const gap = keep37(kind) && keep37(p.kind) ? 7 : keep37(kind) || keep37(p.kind) ? 4 : 3;
    return Math.max(Math.abs(x-p.x),Math.abs(y-p.y)) >= gap;
  });
}
// Finite perimeter scans, then a certified layout if greedy choices exhausted a ring.
// A demo's two productive mines keep their historic addresses.
function starts37(seed){
  const version=seed>=MAP39?MAP39:MAP37;
  const demo = seed < version + 2 ** 32;
  const {x:a,y:b} = demo ? origin[0] : startSites(seed-version)[0];
  const specs=[['castle','Usvalinna',0,0],['ore','Rautakolo',-4,-2],['shards','Kuunsärmä',4,2],
    ['chest','Erakon kätkö',-2,4],['fort','Harmaavahti',8,-3],['fort','Korppivahti',-9,3],
    ['shrine','Aamunkoi',1,-5],['well','Kuurasilmä',2,6],['town','Tervala',-6,-8]];
  if(version===MAP39)specs.push(['cave','Kideholvi',-4,1]);
  const make=(kind,name,x,y)=>({...landmark(`${x},${y}`,kind,name),danger:kind==='fort'?1:0});
  const points=[];
  for(const [i,[kind,name,u,v]] of specs.entries()){
    const r=Math.max(Math.abs(u),Math.abs(v));
    let x=a+u,y=b+v;
    if(i && !(demo && (i<=3 || kind==='cave' && fits37(points,x,y,kind)))){
      let best=-1;
      for(let dx=-r;dx<=r;dx++)for(let dy=-r;dy<=r;dy++){
        if(Math.max(Math.abs(dx),Math.abs(dy))!==r || !fits37(points,a+dx,b+dy,kind))continue;
        const score=hash(dx,dy,seed^(i*125));
        if(score>best){best=score;x=a+dx;y=b+dy}
      }
      if(best<0)return specs.map(([k,n,x,y])=>make(k,n,a+x,b+y));
    }
    points.push(make(kind,name,x,y));
  }
  return points;
}
function starts51(seed){
  // Keep the entire neutral layout, including the original site order.
  const points=starts37(seed-MAP51+MAP39),home=points[0];
  const vertical=hash(home.x,home.y,seed^472)<.5;
  for(const [i,p] of points.entries())if(p.kind==='fort'){
    const side=i===4?-1:1;
    const far=side*(frontierRadius+Math.floor(hash(i,31,seed)*64));
    const offset=Math.floor(hash(i,37,seed)*1025)-512;
    const x=home.x+(vertical?offset:far),y=home.y+(vertical?far:offset);
    points[i]={...p,x,y,id:`${x},${y}`};
  }
  return points;
}
export function startSites(seed){
 if(seed<4294967296)return origin;
 if(worlds.has(seed))return worlds.get(seed);
 if(seed>=MAP37){
   const points=seed>=MAP51?starts51(seed):starts37(seed);
   if(worlds.size>24)worlds.clear();worlds.set(seed,points);return points;
 }
 const a=35+Math.floor(hash(73,24,seed)*650)*(hash(12,13,seed)>.5?1:-1),b=35+Math.floor(hash(97,64,seed)*650)*(hash(4,8,seed)>.5?1:-1);
 const result=[];
 const specs=[['castle','Usvalinna',0],['ore','Rautakolo',3],['shards','Kideharju',4],['chest','Erakon kätkö',3],['fort','Harmaavahti',7],['fort','Korppivahti',9],['shrine','Aamunkoi',5],['well','Kuurasilmä',5],['town','Tervala',7]];
 for(const [i,[kind,name,r]] of specs.entries()){
  const options=[];for(let dx=-r;dx<=r;dx++)for(let dy=-r;dy<=r;dy++){
   if(Math.max(Math.abs(dx),Math.abs(dy))!==r||result.some(p=>Math.max(Math.abs(p.x-a-dx),Math.abs(p.y-b-dy))<2))continue;
   options.push({x:a+dx,y:b+dy,score:hash(dx,dy,seed^(i*125))});
  }
  const {x,y}=options.sort((u,v)=>u.score-v.score)[0];result.push({...landmark(`${x},${y}`,kind,name),danger:kind==='fort'?1:0});
 }
 if(worlds.size>24)worlds.clear();worlds.set(seed,result);return result;
}
function place(a, b, seed) {
  const origin=startSites(seed);
  let kind = ['town', 'ore', 'shards', 'fort', 'chest', 'shrine', 'well', 'fort', 'ore', 'shards'][Math.floor(hash(a, b, seed ^ 65) * 10)];
  // Two central slots for forts (minimum 7 between keeps), five for the rest.
  const modern=seed>=MAP37, stride=modern?8:6;
  const n=modern?(keep37(kind)?2:5):4, pad=modern?(keep37(kind)?3:2):1;
  const x=a*stride+pad+Math.floor(hash(a,b,seed^13)*n);
  const y=b*stride+pad+Math.floor(hash(a,b,seed^79)*n);
  // A scout must not activate a new enemy garrison beside the starting gate.
  if(seed>=MAP51 && kind==='fort' && Math.max(Math.abs(x-origin[0].x),Math.abs(y-origin[0].y))<frontierRadius)kind='town';
  if(modern ? !fits37(origin,x,y,kind) : origin.some(p=>Math.max(Math.abs(p.x-x),Math.abs(p.y-y))<3))return;
  if (height(x, y, seed) < 0.04) {
    if ((a % 2 !== 0 || b % 2 !== 0) && hash(a, b, seed ^ 28) < 0.7) return;
    kind = 'wreck';
  }
  let name = starts[Math.floor(hash(a, b, seed ^ 135) * starts.length)] + ends[Math.floor(hash(a, b, seed ^ 86) * ends.length)];
  if(seed>=MAP39 && kind==='shards' && hash(a,b,seed^805)<.42){kind='cave';name+=' · Kideluola'}
  const o=landmark(`${x},${y}`, kind, name);
  if(seed>=4294967296){const h=origin[0],distance=Math.hypot(x-h.x,y-h.y);if(distance<6.5)return;o.danger=Math.min(6,Math.floor(distance/13))}return o;
}
export function around(x, y, w, h, seed = 0) {
  const inside = (p) => p && Math.abs(x - p.x) <= w && Math.abs(y - p.y) <= h;
  const result = startSites(seed).filter(inside);
  const stride=seed>=MAP37?8:6;
  for (let b = Math.floor((y - h) / stride); b <= Math.floor((y + h) / stride); b++)
    for (let a = Math.floor((x - w) / stride); a <= Math.floor((x + w) / stride); a++) {
      let p = place(a, b, seed);
      if (inside(p)) result.push(p);
    }
  return result;
}
export const nearby = around;
export const site = (x, y, seed) => around(x, y, 0, 0, seed)[0];
export const isMine = (p) => p?.kind === 'ore' || p?.kind === 'shards' || p?.kind === 'cave';
export function yield39(kind){
 return kind==='cave'?{key:'crystal',amount:1,period:60}:['ore','shards'].includes(kind)?{key:kind,amount:2,period:10}:null;
}
export const costAt = (x, y, seed) => (['peak', 'ash', 'snow'].includes(terrain(x, y, seed)) ? 2 : 1);
// Eight-way movement. A ship carries the party over water. The bounded search is per order, not a world border.
export function route(from, to, option = 0, worldSeed = 0, stepCost = costAt, nav) {
  // Legacy route(from, to, false) requests Dijkstra instead of A*.
  const astar = typeof option !== 'boolean' || option;
  const seed = typeof option === 'boolean' ? worldSeed : option;
  if (from === to || typeof to !== 'string' || !/^(-?\d{1,9}),(-?\d{1,9})$/.test(to)) return [];
  const [sx, sy] = coords(from),
    [tx, ty] = coords(to),
    dist = (x, y) => Math.max(Math.abs(tx - x), Math.abs(ty - y));
  if (dist(sx, sy) > 48 || `${tx},${ty}` !== to) return [];
  const stopShort = nav && !nav.goals.includes(to) ? 1 : 0;
  // Index buckets in minimum step units. A* must not overestimate a road,
  // and a fractional LP is not an integer array index. Keep public n in LP.
  const step = nav?.minStep ?? 1;
  const queue = [[{ x: sx, y: sy, id: from, n: 0 }]],
    costs = new Map([[from, 0]]);
  for (let f = 0; f < queue.length; f++) {
    let bucket = queue[f];
    while (bucket?.length) {
      let p = bucket.pop();
      if (p.n !== costs.get(p.id)) continue;
      if (nav ? nav.goals.includes(p.id) : p.id === to) {
        let path = [];
        while (p.prev) {
          path.push({ x: p.x, y: p.y, id: p.id, n: p.n });
          p = p.prev;
        }
        return path.reverse();
      }
      for (const [dx, dy] of [
        [1, -1],
        [-1, -1],
        [1, 1],
        [-1, 1],
        [0, -1],
        [0, 1],
        [1, 0],
        [-1, 0]
      ]) {
        let x = p.x + dx,
          y = p.y + dy,
          id = `${x},${y}`;
        if ((costs.get(id) ?? Infinity) <= p.n + step) continue;
        if (nav && !nav.open(p,x,y,id)) continue;
        const n = p.n + stepCost(x, y, seed);
        if ((costs.get(id) ?? Infinity) <= n) continue;
        costs.set(id, n);
        const value = n / step + (astar ? Math.max(0,dist(x,y)-stopShort) : 0);
        (queue[value] ??= []).push({ x, y, id, n, prev: p });
      }
    }
  }
  return [];
}
export const sector = (x, y) => `${Math.floor((x + 3) / 6)},${Math.floor((y + 3) / 6)}`;
// Split a long expedition into bounded local searches without limiting the world to the visible window.
export function journey(from, to, seed, stepCost=costAt, astar=true) {
  const [x, y] = coords(from),
    [u, v] = coords(to),
    len = Math.max(Math.abs(u - x), Math.abs(v - y));
  if (!Number.isFinite(len) || Math.max(Math.abs(u), Math.abs(v)) > 999999999) return [];
  return route(from, len <= 48 ? to : `${x + Math.round((32 * (u - x)) / len)},${y + Math.round((32 * (v - y)) / len)}`, astar, seed, stepCost);
}
const north = 'Kalma Kaiku Rauta Sydän Talvi Hopea Virta Kuu Musta Kulta Havun Sumu Tuuli Hiili'.split(' ');
export function provinces(cx, cy, w, h, seed = 0) {
  const out = [];
  for (let j = Math.floor((cy - h) / 13); j <= Math.floor((cy + h) / 13); j++)
    for (let i = Math.floor((cx - w) / 18); i <= Math.floor((cx + w) / 18); i++) {
      let x = i * 18 + 2 + hash(i, j, seed ^ 55) * 14,
        y = j * 13 + 2 + hash(i, j, seed ^ 72) * 9;
      if (Math.abs(x) < 17 && Math.abs(y) < 11) continue;
      const zone = terrain(x, y, seed),
        name = north[Math.floor(hash(i, j, seed ^ 63) * north.length)] + { sea: 'meri', sand: 'rannat', peak: 'vuoret', snow: 'tunturit', wood: 'korpi', plain: 'laakso', ash: 'kummut', dune: 'hiekat' }[zone];
      out.push([x, y, name.toUpperCase()]);
    }
  return out;
}