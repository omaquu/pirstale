// The brook, parapets, meadows and bazaar form one registration plate. Flow
// strips follow its two banks and stop on *both* sides of the raised bridge.
import {bridgeFront,bridgePlate} from './bridge43.mjs';
import {halo,surface} from './relief.mjs';
import {occlusion} from './town39Stone.mjs';
const {sin,cos,PI}=Math;
const banks=[[305,612,21],[319,601,12],[329,614,9],[338,604,13],[351,593,10],[366,574,12],[379,562,14],[393,578,15],[403,590,12],[412,588,13],
 [452,572,26],[464,558,40],[476,535,41],[483,508,41],[497,474,39],[514,462,43],[540,438,53]];
function river(c,im,t,lava){
 const sw=im.width/960,sh=im.height/540;
 for(let k=1;k<banks.length;k++){
  const [v,u,a]=banks[k-1],[h,b,r]=banks[k];if(h-v>30)continue;
  for(let y=v;y<h;y+=2){
   const f=(y-v)/(h-v),s=a+f*(r-a),x=u+(b-u)*f-s;
   const p=y*.41-t*(lava?2:4.2),dx=1.5*sin(p)+.9*cos(.7*p);
   c.drawImage(im,(x+dx)*sw,(y+.73*cos(p))*sh,2*s*sw,2*sh,x,y,s*2,2.4);
  }
 }
 for(let i=0;i<62;i++){
  const k=1+(i*7)%15;if(k===10)continue;
  const [y,x,w]=banks[k],a=(t*.63+i*.351)%1;
  c.globalAlpha=.52*sin(PI*a);c.fillStyle=lava?'#ffe87e':'#d7f6fe';
  c.fillRect(x+sin(i*35.1)*w*.84-6*a,y+5*a,1.3+3*sin(i)**2,.66);
 }
 c.globalAlpha=1;
}
const haze=new WeakMap();
function veil(im){
 if(!haze.has(im)){
  const cv=surface(im.width,Math.ceil(im.height*.425)),b=cv.getContext('2d');
  b.drawImage(im,0,0);
  const v=b.createLinearGradient(0,.22*im.height,0,cv.height);v.addColorStop(0,'black');v.addColorStop(1,'#0000');
  b.globalCompositeOperation='destination-in';b.fillStyle=v;b.fillRect(0,0,cv.width,cv.height);haze.set(im,cv);
 }
 return haze.get(im);
}
function sky(c,im,race,t,wind,pan){
 const d=pan*8+wind*(race==='vale'?12:1.75)*sin(t*(race==='elf'?.82:.095));
 if(d)c.drawImage(veil(im),d,0,960,230);
 if(race==='vale'){
  // Small wheeling flock above the foothills.
  for(let i=0;i<6;i++){
   const x=(t*12+379+i*13)%1090-65,y=flightHeight(i,t);
   const a=sin(5.3*t+i*.83)*2.1;
   c.beginPath();c.moveTo(x-3.7,y+a);c.quadraticCurveTo(x-2,y-2,x,y);c.quadraticCurveTo(x+2,y-2,x+3.7,y+a);
   c.strokeStyle='#293543c9';c.lineWidth=.85;c.stroke();
  }
 }else if(race==='iron'){
  for(const [x,y] of [[288,48],[543,36],[835,58]])halo(c,x+d,y,46+8*sin(x+t*1.6),x>700?'#fcaa3a2a':'#5eefff2f');
 }else if(race==='ember'){
  halo(c,618+d,52,96+9*sin(t*1.8),'#ff65001b');
  for(const [x,y] of [[197,120],[392,58],[720,95],[360,328],[555,325]])halo(c,x+d*(y<200),y,(y>200?12:37)+4*sin(t*8+x),'#ff550039');
 }
}
function flightHeight(i,t){return 92+8*sin(t*.71+i*.37)+i*4+10*cos(i*57)}
export function panorama40(c,im,race,t,wind,pan,cascade){
 if(!im?.naturalWidth){c.fillStyle='#192737';c.fillRect(0,0,960,540);return}
 bridgePlate(c,im);
 c.save();c.drawImage(im,0,0,960,540);sky(c,im,race,t,wind,pan);
 const lava=race==='ember';
 c.save();c.scale(960/im.width,540/im.height);
 for(let i=0;i<3;i++)cascade(c,im,1041+i*16,445,16,82,t*(lava?39:83)+i*7,lava);
 c.restore();river(c,im,t,lava);
 if(race!=='vale')for(let j=0;j<68;j++){
  const forest=race==='elf',q=(j*.127+t*(forest?.063:.115))%1;
  const x=(j*107)%960+wind*21*sin(t*.81+j),y=45+(forest?q:1-q)*293;
  c.globalAlpha=.86*sin(q*PI);
  if(forest&&j%3){
   c.fillStyle=j%2?'#e7c44cbb':'#97af44cb';c.beginPath();c.ellipse(x,y,2.4,.43+Math.abs(sin(t*4+j)),j+t*2,0,2*PI);c.fill();
  }else{
   c.fillStyle=forest?'#fcffe3':'#ffb554';c.fillRect(x,y,1.2,1.8);halo(c,x,y,5,forest?'#c2ff8666':'#ff690053');
  }
 }
 c.restore();
}
// x, threshold, atlas size, house type. Keep this table shared with dusk
// lighting: positions are ground coordinates, not centres of the image.
export const homes41=[
 [457,305,58,0],[505,306,45,1],[412,304,47,1],
 [541,308,39,0],[388,306,33,0],[478,303,51,1],
];
export function homes40(c,g,t,items,sheet){
 // Traffic and its sleepers were painted at deck depth. Return the real
 // near parapet to the foreground before drawing the outer town wall.
 items.push([500,()=>bridgeFront(c)]);
 if(!sheet)return;
 const row=g.people==='elf'?1:g.people==='iron'||g.people==='ember'?2:0;
 for(let i=0;i<Math.min(homes41.length,g.level.castle);i++){
  const [x,y,w,k]=homes41[i];
  items.push([y,()=>{
   const span=w*(k?.72:.98);
   occlusion(c,x+w*.08,y-1,span*.74,w*.13,.68);
   occlusion(c,x,y,span*.58,w*.061,.94);
   // Reuse only the flagstone lip of the matching culture's stair, below
   // the last opaque row (226/232), never an entire floating pedestal.
   c.save();c.translate(x,y);if(i%2===0)c.scale(-1,1);
   c.imageSmoothingQuality='medium';
   c.drawImage(sheet,937,row*232+197,214,32,-span*.55,-w*.086,span*1.1,w*.123);
   c.drawImage(sheet,k*232,row*232,232,232,-w/2,-w*227/232,w,w);c.restore();
   halo(c,x+3,y-9,w*.21,'#ffb35536');
   if(!(i%2)&&row===0)for(let j=0;j<6;j++){
    const q=(j*.18+t*.29+i*.173)%1;
    halo(c,x+w*.06+q*10+2*sin(q*9+i),y-w*.58-q*25,2+q*6,`rgba(211,210,198,${.22*(1-q)})`);
   }
  }]);
 }
}
