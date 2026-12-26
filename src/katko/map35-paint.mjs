import {meetingSide,mountHeight} from './perf38-marks.mjs';
import {adjacent37} from './nav37.mjs';
import {sites,walls} from './map39-sites.mjs';
import {siteMarks} from './map39-marks.mjs';
import {drawBanner39} from './banner39.mjs';
import {fort39} from './fort39.mjs';
import {art,dim,halo,surface} from './relief.mjs';
import {keepAt} from './map36-keeps.mjs';
export {castlesReady} from './map36-keeps.mjs';
import {coords} from './land.mjs';
import {known} from './vision.mjs';
export {hitArt} from './wet37-atlas.mjs';
let shade;
function shadow(c,x,y,w,h){
 if(!shade){shade=surface(128,64);const s=shade.getContext('2d');s.scale(1,.5);const g=s.createRadialGradient(64,64,1,64,64,64);g.addColorStop(0,'#100e0ded');g.addColorStop(.52,'#120e1290');g.addColorStop(1,'#100e0d00');s.fillStyle=g;s.fillRect(0,0,128,128)}
 c.drawImage(shade,x-w*.57,y-h*.26,w*1.14,h*.36);
}
const sizes={town:1.23,ore:1.13,shards:1.17,cave:1.24,chest:.56,shrine:1.12,well:.78,wreck:1.15};
const keys={town:9,chest:13,shrine:11,well:15,wreck:14};
export function paint(c,g,plot,opts,w,h,z,t,path,target,rx,ry,meeting=target,arrival=g.at){
 const {project,points,flora,invaders}=plot,hits=[];
 c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.lineJoin='round';c.lineCap='round';
 if(opts.grid){c.beginPath();for(let x=Math.floor(rx)-22;x<=rx+22;x++)for(let y=Math.floor(ry)-22;y<=ry+22;y++)if(known(g,x,y)){
  c.moveTo(...project(x-.5,y-.5));for(const [a,b] of [[.5,-.5],[.5,.5],[-.5,.5],[-.5,-.5]])c.lineTo(...project(x+a,y+b));
 }c.lineWidth=1;c.strokeStyle='#fff7c246';c.stroke()}
 // Only camera/world changes affect projected roots and road occlusion.
 // Wind, illumination, banners, parties and hit lists still update per frame.
 let items=plot.projection?.items;
 if(!items){
  items=[];
  function place(q,im,x,y,H){const W=H*im.width/im.height;if(x+W*.5<0||x-W*.5>w||y<0||y-H>h)return;const item={...q,im,x,y,w:W,h:H};items.push(item);return item}

  for(const q of points){
   const [a,b]=project(q.x,q.y);
   if(q.kind==='castle'||q.kind==='fort'){
    const keep=place(q,...keepAt(g,q,a,b,z));
    if(!keep)continue;
    keep.site=q; // fort39 hashes map coordinates, never the projected pixels
    const fort=fort39(g,q),wall=walls[fort.walls];
    keep.ember=fort.people==='ember';
    if(wall){
     const w=keep.w*.555;
     // Same depth slot as the keep. The mask remains separate from the
     // gate so the transparent corners do not become clickable.
     keep.curtain={im:wall,ember:keep.ember,x:keep.x-keep.w*.165,y:keep.y-keep.h*.019,w,h:w*wall.height/wall.width};
    }
    continue;
   }
   place(q,sites[q.kind]??art['land'+keys[q.kind]],a,b,z*sizes[q.kind]);
  }
  // Shorten foreground spurs and trees that would otherwise bury a landmark
  // on rotation. Keep the roots planted and let the crown recede continuously.
  const landmarks=items.slice();
  // A ridge may stand well off the path but obscure the full width in projection.
  // Index only the visible strips; no extra per-pixel pass or rerouting on pan.
  const strips=new Map();
  for(const line of plot.roads)for(let i=0;i<line.length;i+=3){
   const pt=project(...line[i]);
   if(pt[0]<-z||pt[0]>w+z||pt[1]<-z||pt[1]>h+z)continue;
   const column=Math.floor(pt[0]/z);
   if(!strips.has(column))strips.set(column,[]);
   strips.get(column).push(pt);
  }
  for(const q of flora){
   const [x,y]=project(q.x,q.y,q.alt);let H=q.h*z;
   if(x+H<0||x-H>w||y<0||y-H>h)continue;
   for(const p of landmarks){
    if(y<p.y||y-H>p.y)continue;
    const side=Math.max(0,Math.abs(x-p.x)-p.w*.43);
    H=Math.min(H,(y-p.y)*.86+side*1.9+.08*z);
   }
   if(!q.tree&&H>z*.5){
    const column=Math.floor(x/z);
    for(let j=column-1;j<=column+1;j++){
     const strip=strips.get(j);if(!strip)continue;
     for(const [a,b] of strip){
      const gap=y-b;
      if(gap>0&&gap<H)H=Math.min(H,Math.max(gap*.86,Math.abs(a-x)*1.6));
     }
    }
   }
   if(H>z*.07)place(q,art[q.art],x,y,H);
  }
  items.sort((a,b)=>a.y-b.y);
  if(items.some(p=>p.curtain))items=items.flatMap(p=>p.curtain?[p,p.curtain]:p);
  if(plot.projection)plot.projection.items=items;
 }
 plot.drawProps(c,items,w,h,opts.wind??1,t,plot.stats,plot.joined);
 for(const q of items){
  const {x,y,w:W,h:H,im}=q;
  if(!q.id||!q.kind)continue;
  hits.push(q);
  siteMarks(c,g,q,t,opts.wind??1);
  if(im.glow||q.kind==='well')halo(c,x+W*(im.glowX??.12),y-H*(im.glowY??.21),H*(.245+.025*Math.sin(t*2+q.id.length)),im.glow??'#73ecff72');
  if(im.gate)halo(c,x+im.gate*W,y-H*.18,W*(.093+.007*Math.sin(t*5)),'#ff942c48');
 }
 for(const q of invaders){
  const [x,y]=project(q.x,q.y),H=mountHeight(z);
  const side=g.nav37&&q.at===meeting&&adjacent37(arrival,q.at,q)
    ?meetingSide(...project(...coords(arrival)),{x,y,h:H},H,hits,items):undefined;
  const im=side===1?art.ride0_0:art.ride0_4,W=H*im.width/im.height;
  if(x+W*.5<0||x-W*.5>w||y<0||y-H>h)continue;
  shadow(c,x,y,H,H);placeEnemy(c,q,x,y,H,im,t,opts.wind??1,side);
  hits.push({...q,side,id:q.at,unitId:q.id,kind:'enemy',enemy:true,im,x,y,w:W,h:H});
 }
 let prev=project(...coords(g.at));
 for(const q of path){if(!known(g,q.x,q.y))break;const [x,y]=project(q.x,q.y);c.save();c.translate(x,y);c.rotate(Math.atan2(y-prev[1],x-prev[0]));const size=dim(z*.012,.6,1.65);c.scale(size,size);
  c.beginPath();c.moveTo(10,0);c.lineTo(-6,-7);c.lineTo(-3,0);c.lineTo(-6,7);c.closePath();c.fillStyle=q.n<=g.ap?'#77f89f':'#ff967a';c.strokeStyle='#231624';c.lineWidth=2;c.stroke();c.fill();c.restore();prev=[x,y]}
 if(target&&target!==g.at){const [a,b]=coords(target);c.strokeStyle='#ffd362';c.lineWidth=2;c.beginPath();c.ellipse(...project(a,b,known(g,a,b)?undefined:.35),z*.44,z*.29,0,0,7);c.stroke()}
 c.restore();return hits;
}
function placeEnemy(c,q,x,y,H,im,t,wind,side){
 const W=H*im.width/im.height;c.fillStyle='#aa233566';c.strokeStyle='#ff8267';c.lineWidth=2;c.beginPath();c.ellipse(x,y,H*.43,H*.12,0,0,7);c.fill();c.stroke();c.drawImage(im,x-W/2,y-H,W,H);c.save();c.translate(x+(side===1?-.35:.35)*W,y-H*.62);if(side===1)c.scale(-1,1);
 drawBanner39(c,0,0,H*.37,t,wind,q.owner||q.id,q.people);c.restore();
}