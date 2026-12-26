import {art,surface} from './relief.mjs';
import {anchor} from './routing.mjs';
import {gate41} from './town39Walls.mjs';
import {yards40} from './town40yards.mjs';
import {lots40} from './town40survey.mjs';
import {townBounds,imageRect,elevation,townArt} from './town35layout.mjs';
import {stone} from './town39Stone.mjs';

// A torn-edged swatch of the same painted earth as the landscape. Modulate
// coverage, not colour: grass and the veins under the ash can break through.
const swatches={};
function brush(iron,base){
 const river=typeof iron==='string';
 if(swatches[iron])return swatches[iron];
 const w=448,h=136,c=surface(w,h).getContext('2d');
 if(river)c.drawImage(base,334,681,319,49,0,0,w,h);
 else if(iron)c.drawImage(base,353,558,495,160,0,0,w,h);
 else c.drawImage(art.court,492,587,429,122,0,0,w,h);
 const im=c.getImageData(0,0,w,h),a=im.data;
 let n=761;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const u=i/w*2-1,v=j/h*2-1,k=(j*w+i)*4;
  n=(Math.imul(n,48271)+7)>>>0;
  const edge=.062*Math.sin(i*.08+j*.21)+.051*Math.sin(.28*i-.17*j)+(n/4294967296-.5)*.23;
  const cover=Math.max(0,Math.min(1,(1-Math.hypot(u,v)+edge)*2.6));
  a[k+3]=255*cover*cover*(3-2*cover);
  a[k]*=iron?.75:.87;a[k+1]*=iron?.74:.81;a[k+2]*=iron?.74:.8;
 }
 c.putImageData(im,0,0);return swatches[iron]=c.canvas;
}
function stamp(c,im,x,y,rx,ry,angle=0){
 c.save();c.translate(x,y);c.rotate(angle);c.drawImage(im,-rx,-ry,2*rx,2*ry);c.restore();
}
// A shallow worn sill, inside the gatehouse footprint only. Use this
// biome's own paving in irregular courses; do not extend or reroute roads.
function threshold(c,base){
 const [x,y]=gate41;
 const t=surface(150,90).getContext('2d');
 t.translate(75,45);
 for(let j=-5;j<=5;j++){
  const span=90+j*3+9*Math.sin(j*4);
  t.drawImage(base,371+(j+5)*13,758+((j+5)*7)%16,75,7,-span*.5,j*8,span,9);
 }
 const fade=t.createRadialGradient(0,0,15,0,0,44);
 fade.addColorStop(0,'#000');fade.addColorStop(1,'#0000');
 t.globalCompositeOperation='destination-in';t.fillStyle=fade;t.fillRect(-75,-45,150,90);
 c.drawImage(t.canvas,x-30,y-18,60,36);
}
let bed,signature;
export function ground(c,list,g,race,aspect,base){
 if(!base?.naturalWidth||!art.court?.naturalWidth)return;
 const walls=!!(g.walls||g.construction?.some(j=>j.k==='walls'));
 const id=[race,!!g.realm40,aspect,list.map(s=>s.key+s.stage).join(),walls,!!g.level?.castle,!!g.level?.dock,!!g.rates?.ore,!!g.rates?.shards].join(':');
 if(id!==signature){
  signature=id;
  const t=surface(2400,825).getContext('2d');t.scale(2.5,2.5);t.translate(0,-210);
  const im=brush(g.realm40?race:race==='iron',base);
  const road=(x,y,u,v,size)=>{
   const n=Math.ceil(Math.hypot(u-x,v-y)/16);
   for(let j=0;j<=n;j++){
    const f=j/n;
    stamp(t,im,x+(u-x)*f+3*Math.sin(j*.5),y+(v-y)*f,size+3*Math.cos(j),15,Math.sin(j)*.12);
   }
  };
  if(walls&&!g.realm40)road(483,545,476,462,33);
  if(walls&&g.realm40){
   const [x,y]=gate41;
   stamp(t,im,x,y,69,21);threshold(t,base);
  }
  if(!g.realm40&&g.level?.castle){
   t.globalAlpha=.46;
   road(466,262,493,348,27);road(493,348,466,454,33);
   stamp(t,im,464,273,58,14);stamp(t,im,875,250,57,14);
  }
  const lots=g.realm40?townBounds(list,race,aspect):null;
  for(const [plot,site] of list.entries())if(site){
   const {key,stage}=site,frame=townArt[race][key][stage-1];
   const [x,y]=g.realm40?lots40[plot]:anchor(plot),[w,h]=elevation(key,stage);
   const bounds=lots?.find(b=>b.plot===plot);
   const [left,,width]=bounds?[bounds.left,0,bounds.right-bounds.left]:imageRect({x,y,w:w*aspect,h},frame),cx=left+width/2;
   t.globalAlpha=g.realm40?.7:.93;
   stamp(t,im,cx,y-6,width*(g.realm40?.68:.83),Math.min(49,width*.22),Math.sin(plot*2)*.07);
   stamp(t,im,x,y+5,key==='castle'?57:35,17,.03);
   // Short worn flagstone break from the sill, not a circular platform.
   t.globalAlpha=.72;
   for(let i=0;i<4;i++){
    const span=(key==='castle'?28:16)+Math.cos(i+plot)*2+i*1.1;
    t.drawImage(art.millPier,35+i*8,13,87,11,x-span/2,y+2.7*i,span,3.8);
   }
  }
  t.globalAlpha=.86;
  if(g.level?.dock&&g.rates?.ore)stamp(t,im,684,499,81,18,.072);
  if(g.level?.dock&&g.rates?.shards)stamp(t,im,797,496,80,17,-.066);
  t.globalAlpha=1;
  if(g.realm40)yards40(t,base,list,g);
  bed=t.canvas;
 }
 c.drawImage(bed,0,210,960,330);
}
// Close each column of the real alpha contour with a short masonry course.
// This pass is clipped to the foot; no extra opacity in the picking mask.
export function footing(frame,mask){
 const [,,w,h,,,door]=frame,h0=Math.floor(h*.69),height=h-h0+20;
 const c=surface(w+24,height).getContext('2d');
 const toe=new Path2D();
 for(let u=0;u<w;u++){
  let v=h-1;while(v>h0&&mask[v*w+u]<130)v--;
  if(v<=h0)continue;
  const d=Math.min(1,Math.abs(u-door)/(w*.1));
  toe.rect(12+u,v-h0-6,1,7+d*(4.4+1.6*Math.cos(u*.18)));
 }
 c.save();c.translate(0,3);c.fillStyle='#160f17';c.filter='blur(3px)';c.fill(toe);c.restore();
 c.save();c.clip(toe);
 for(let x=0;x<w+24;x+=143)stone(c,'curtain',x-1,-40,146,height+47);
 c.fillStyle='#301c1870';c.fillRect(0,0,w+24,height);c.restore();
 return (ctx,x,y,width,high)=>ctx.drawImage(c.canvas,x-width*12/w,y+high*h0/h,width*(w+24)/w,high*height/h);
}
// Blend two painted depth planes without a horizontal seam at the waterfall.
const veils=new WeakMap();
export function backdrop(c,im,dx){
 if(!dx)return;
 let strip=veils.get(im);
 if(!strip){
  const b=surface(1440,357).getContext('2d');b.drawImage(im,0,0);
  const fade=b.createLinearGradient(0,246,0,357);
  fade.addColorStop(0,'#000');fade.addColorStop(1,'#0000');
  b.globalCompositeOperation='destination-in';b.fillStyle=fade;b.fillRect(0,0,1440,357);
  strip=b.canvas;veils.set(im,strip);
 }
 c.drawImage(strip,dx,0);
}