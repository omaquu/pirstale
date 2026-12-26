// Bank-to-door lanes. Cut the paving from this world's own sunlit high road,
// then taper and feather it along the small branches. Cached by ground().
import {surface,art} from './relief.mjs';
import {lots40} from './town40survey.mjs';
import {occlusion} from './town39Stone.mjs';
const cuts=new WeakMap();
function cobbles(im){
 if(cuts.has(im))return cuts.get(im);
 const t=surface(245,30).getContext('2d');
 t.drawImage(im,356,756,245,30,0,0,245,30);
 const pix=t.getImageData(0,0,245,30),a=pix.data;
 for(let j=0;j<30;j++)for(let i=0;i<245;i++){
  const k=(i+j*245)*4;
  const f=Math.min(i,244-i,j,29-j)+1.4*Math.sin(i*.27)+.6*Math.cos(i*.8);
  a[k+3]=207*Math.min(1,Math.max(0,f/6));
 }
 t.putImageData(pix,0,0);cuts.set(im,t.canvas);return t.canvas;
}
function path(c,im,way,span){
 for(let i=1;i<way.length;i++){
  const [x,y]=way[i-1],[u,v]=way[i],dx=u-x,dy=(v-y)*2.8;
  const len=Math.hypot(dx,dy);
  c.save();c.translate(x,y);c.scale(1,1/2.8);c.rotate(Math.atan2(dy,dx));
  const w=Math.min(245,(len+8)*2);
  c.drawImage(im,(i*39)%(246-w),0,w,30,-5,-span*.5,len+10,span);c.restore();
 }
}
function fence(c,x,y,u,v){
 const l=Math.hypot(u-x,v-y),n=Math.ceil(l/13);
 function beam(x,y,u,v,d){
  c.save();c.translate(x,y);c.rotate(Math.atan2(v-y,u-x));
  const w=Math.hypot(u-x,v-y);
  c.fillStyle='#29180dcc';c.fillRect(0,-d*.44,w,d+.9);
  c.drawImage(art.millBeam,0,-d*.5,w,d);c.restore();
 }
 for(const a of [3,7])beam(x,y-a,u,v-a,1.3);
 for(let i=0;i<=n;i++){
  const a=i/n,b=x+(u-x)*a,e=y+(v-y)*a;
  occlusion(c,b+1,e,4.4,1.5,.67);
  beam(b,e,b+.3*Math.cos(i),e-9-Math.sin(i*31),2.3);
 }
}
export function yards40(c,base,list,g){
 const road=cobbles(base),lane=(p,w=16)=>path(c,road,p,w);
 c.save();
 if(list[5])lane([lots40[5],[163,313],[155,321],[139,330]],24);
 if(list[9])lane([[336,290],[333,306],[349,324],[353,345]]);
 if(list[7])lane([[833,291],[824,305],[790,323],[758,334]]);
 if(list[8])lane([lots40[8],[690,313],[684,325],[653,342]],14);
 if(list[1])lane([[222,354],[223,368],[199,381],[171,399]],18);
 if(list[6])lane([[884,415],[892,423],[891,438]],21);
 if(list[2])lane([[752,355],[758,370],[789,388]],17);
 if(list[4])lane([[103,404],[106,418],[124,438]],18);
 if(list[0])lane([[344,418],[340,435]],20);
 if(list[3])lane([[678,418],[665,437]],20);
 if(g.level?.castle){
  lane([[377,308],[410,306],[470,307],[515,311],[551,309]],13);
  lane([[391,306],[361,314],[354,340]],12);
 }
 if(g.level?.dock){
  if(g.rates?.ore)lane([[649,447],[635,472],[652,502]],22);
  if(g.rates?.shards)lane([[858,445],[864,479],[835,501]],22);
 }
 // Terraced garden and lumber yard. Keep the loading side open.
 if(list[2]){fence(c,778,360,807,352);fence(c,807,352,804,333)}
 if(list[0]){fence(c,366,422,403,413);fence(c,403,413,398,398)}
 if(list[4]){fence(c,38,400,52,410);fence(c,52,410,83,411)}
 if(list[1])fence(c,246,360,279,357);
 c.restore();
}
// Extend genuine painted rocaille past the vertical wall faces. The central
// flight ends at the threshold; only a sliver of the bank remains visible.
export function foundation40(c,sheet,race,x,y,left,w,castle){
 const row=race==='elf'?1:race==='vale'?0:2;
 const z=Math.min(w/(castle?235:85),1.25),height=28*z;
 c.drawImage(sheet,928,232*row+151,232,81,left-w*.054,y-height*.67,w*1.108,height);
 if(castle){
  // The actual entrance ramp is narrower than the western curtain wall.
  c.drawImage(sheet,1005,232*row+169,80,54,x-22*z,y-6*z,44*z,16*z);
 }
}
