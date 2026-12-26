// LuuPaja 0.44 · Kuunruukki/fox44.mjs (local snapshot, Katko module paths).
// Usvakettu, IDOL 6. Bind-space landmarks in thousandths (+X nose, +Z right).
// The two flanks overlap in profile. The four plumes, unlike the feet, are
// medial curls, not bilateral pairs. The highest one curls back over the rump.
const legs=[
 [[255,24,49],[201,-55,46],[218,-131,44],[226,-171,51]],
 [[-29,23,48],[-12,-50,52],[-116,-111,60],[-118,-172,78]]
];
const plumes=[
 [[-89,55,0],[-36,127,0],[-46,175,0]],
 [[-105,38,0],[-204,116,0],[-318,154,0]],
 [[-108,25,0],[-264,61,0],[-416,47,0]],
 [[-100,1,0],[-253,-31,0],[-361,-126,0]]
];
const names=['Kruunu','Yläkaari','Sivukaari','Alakaari'];
function skeleton(){
 const bones=[];
 function put(name,parent,p,limit,axis='z',pair=-1){
  bones.push({name,parent,p:p.map(n=>n/1000),axis,min:-limit,max:limit,pair});
 }
 put('Runko',-1,[0,0,0],25);
 put('Kallo',2,[350,99,0],45);
 put('Kaula',0,[244,42,0],38);
 put('Alaleuka',1,[421,61,0],28);
 for(let l=0;l<4;l++){
  const side=l<2?1:-1,start=4+l*4;
  const labels=l%2?['Reisi','Polvi','Kinner','Takatassu']:['Lapa','Kyynärnivel','Ranne','Etutassu'];
  legs[l%2].forEach(([x,y,z],j)=>put(labels[j]+(side>0?' · O':' · V'),j?start+j-1:0,
    [x,y,z*side],[60,100,100,100][j],'z',start+j+side*8));
 }
 plumes.forEach((p,k)=>p.forEach((pt,j)=>put(`Häntä ${k+1} · ${names[k]} · ${['tyvi','kaari','kärki'][j]}`,
  j?19+3*k+j:0,pt,[36,55,65][j],['xzz','zyz','zyz','zyz'][k][j])));
 return bones;
}
function smooth(a,b,x){const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
// Piecewise linear separators through the thickness minima of transverse slices.
function line(knots,x){
 for(let j=1;j<knots.length;j++){
  const [u,a]=knots[j-1],[v,b]=knots[j];
  if(x<=v)return a+(b-a)*Math.max(0,(x-u)/(v-u));
 }
 return knots.at(-1)[1];
}
const high=[[100,39],[155,39],[206,57],[253,89],[315,108],[390,113],[450,100]];
const low=[[100,16],[150,17],[202,32],[245,35],[300,29],[355,12],[394,-24],[421,-80],[433,-85],[465,-92]];
function plumeWeight(x,y,z){
 const d=-x,cap=y-Math.max(49+.44*(x+100),60+1.74*(d-105));
 // The crown bends forward then doubles back. Across the upper hook, use
 // distance towards -X, not just height, to retain the entire curled tip.
 if((cap>0||y>160&&d<166||y>137&&d<125)&&x<50){
  const root=Math.max(smooth(0,36,cap)*smooth(50,5,x),smooth(108,135,y));
  if(root<1)return [20,0,root];
  const tip=Math.min(smooth(137,173,y),smooth(3,-81,x));
  if(tip>0)return [22,21,tip];
  return [21,20,smooth(92,137,y)];
 }
 const base=smooth(72,144,d)*Math.max(smooth(68,34,Math.abs(z)),smooth(122,159,d));
 if(!base)return null;
 const top=y-line(high,d),bottom=y-line(low,d);
 const k=top>0?1:bottom>0?2:3,i=20+k*3;
 if(base<1)return [i,0,base];
 // Feather the shared fan only where a continuous skin bridges two plumes.
 if(d<224&&Math.abs(top)<10)return [23,26,smooth(-10,10,top)];
 if(d<268&&Math.abs(bottom)<8)return [26,29,smooth(-8,8,bottom)];
 const arc=k===1?d+.32*(y-115):k===2?d+.28*(50-y):d-.48*(y+36);
 const mid=[0,206,265,252][k],end=[0,327,420,407][k];
 return arc>end-54?[i+2,i+1,smooth(end-54,end+54,arc)]:[i+1,i,smooth(mid-48,mid+48,arc)];
}
export function foxWeight44(x,y,z,index){
 x*=1000;y*=1000;z*=1000;
 if(x<50&&(y>-51||x<-157)){
  const w=plumeWeight(x,y,z);if(w)return w;
 }
 if(x>398&&x<478&&y<63){
  const jaw=smooth(404,447,x)*smooth(63,46,y)*smooth(478,467,x);
  if(jaw)return [3,1,jaw];
 }
 const poll=smooth(312,390,x+.36*(y-72));
 if(poll)return [1,2,poll];
 const neck=smooth(216,326,x+.50*(y-48));
 if(neck)return [2,0,neck];
 const hind=x<91,i=(z>0?4:12)+(hind?4:0);
 const socket=smooth(25,-65,y)*smooth(4,38,Math.abs(z))*
   (hind?smooth(75,12,x):smooth(130,192,x)*smooth(294,248,x));
 const limb=Math.max(socket,smooth(-49,-89,y));
 if(!limb)return [0,0,1];
 const hinge=hind?-111:-131;
 if(y<-153)return [i+3,i+2,smooth(-153,-182,y)];
 if(y<hinge+23)return [i+2,i+1,smooth(hinge+23,Math.max(-153,hinge-23),y)];
 const bend=limb*(1+smooth(-26,-86,y));
 return bend>1?[i+1,i,bend-1]:[i,0,bend];
}

// Time, displacement (mm), trunk, skull, neck, jaw. +Z bends the nose up.
const rest=t=>[t,0,0,0,0,0,0],rad=Math.PI/180,pi=Math.PI;
const sheets={
 idle:[rest(0),[.16,1,-1,.3,1,1,2],[.31,2,-2,.55,2.4,1.3,4],[.46,0,-1,.15,-1,1,1],
  [.61,-2,-2,-.25,-1,-1,-2],[.76,-1,-3,-.48,1,-2,2],[.91,0,-1,-.2,0,-.8,1],rest(1)],
 attack:[rest(0),[.12,-6,-4,-1,-4,-3,4],[.24,-18,-17,-3,-9,-8,9],[.31,-19,-19,-3.4,-7,-9,10],
  [.39,-6,-10,0,3,-2,2],[.47,11,-4,1.6,13,9,-7],[.53,18,-6,2.6,17,11,-11],
  [.61,15,-5,2,12,10,-8],[.72,7,-4,.8,4,4,-3],[.84,-2,-4,-.7,-3,-3,3],[.94,-1,-1,0,1,-1,1],rest(1)],
 hit:[rest(0),[.08,-13,-5,.9,6,2,3],[.17,-25,-12,2.5,12,7,-6],[.34,-15,-13,1,-3,-2,-3],
  [.53,3,-6,-1.1,-6,-5,6],[.75,2,-2,.3,2,1,-1],rest(1)],
 return:[rest(0),[.19,-6,-5,-.6,-4,-2,1],[.4,-3,-4,-.4,-1,-1,3],[.66,3,-2,.5,2,1,1],[.86,1,-1,.2,0,1,0],rest(1)],
 walk:Array.from({length:41},(_,k)=>{
  const t=k/40,a=(t%1)*4*pi;
  return [t,0,-6+2*Math.cos(a),.8*Math.sin(a),-2*Math.sin(a-.8),2.6*Math.sin(a-.48),2*Math.sin(a)];
 })
};
export function foxRoot44(clip,t){
 const rows=sheets[clip];if(!Array.isArray(rows))return [0,0,0];
 let j=1;while(j<rows.length-1&&t>rows[j][0])j++;
 const a=rows[j-1],b=rows[j],u=smooth(a[0],b[0],t);
 return [(a[1]+u*(b[1]-a[1]))/1000,(a[2]+u*(b[2]-a[2]))/1000,0];
}
// Offline key generation, no per-frame IK. Stretch the signed joint angles
// together to match the target span, then orient the leg and level the paw.
function solveLeg(l,walk,[t,dx,dy,pitch]){
 const p=legs[l%2];let [x,y]=p[3],toe=0;
 if(walk){
  const phase=(t+[.75,0,.25,.5][l])%1,swing=Math.max(0,(phase-.60)/.4);
  const lift=Math.sin(pi*swing)**2;
  x+=phase<.6?48-160*phase:-48+96*smooth(0,1,swing);
  y+=lift*(l%2?32:36);toe=-19*lift*(1.3-swing);
 }
 const a=pitch*rad,c=Math.cos(a),s=Math.sin(a);
 const X=(x-dx)*c+(y-dy)*s-p[0][0],Y=(y-dy)*c-(x-dx)*s-p[0][1];
 const links=p.slice(1).map(([u,v],j)=>{
  u-=p[j][0];v-=p[j][1];return [Math.hypot(u,v),Math.atan2(u,-v)];
 });
 let lo=0,hi=2.8,k,u,v;
 for(let n=0;n<22;n++){
  k=(lo+hi)/2;u=v=0;
  for(const [length,angle] of links){u+=length*Math.sin(angle*k);v-=length*Math.cos(angle*k)}
  if(u*u+v*v>X*X+Y*Y)lo=k;else hi=k;
 }
 const turn=Math.atan2(X,-Y)-Math.atan2(u,-v);
 const angles=links.map(([,angle])=>(turn+(k-1)*angle)/rad);
 angles.push(toe-pitch);
 return angles.map((angle,j)=>angle-(angles[j-1]??0));
}
const spread=[[24,-18,31],[-16,-34,-15],[-7,39,22],[2,-25,-27]];
const round=a=>Math.round(a*1000)/1000||0;
function plumeTrack(clip,k,j){
 const lag=.026*k+.044*j,peak=spread[k][j];
 const wave=(a,b,c,d,e)=>[[0,0],[.15+lag,a],[.28+lag,b],[.44+lag,c],[.59+lag,d],[.76+lag,e],[1,0]];
 // Keep the low trailing curl above the sole plane even at maximum recoil.
 if(k===3&&j===0){
  if(clip==='attack')return [[0,0],[.24,2],[.38,-2],[.48,-5],[.61,-3],[.81,-1],[1,0]];
  if(clip==='hit')return [[0,0],[.08,-3],[.18,-7],[.34,-5],[.58,1],[1,0]];
  if(clip==='tail4')return wave(-1,1,-3,-12,-6);
  if(clip==='walk'||clip==='idle')return wave(.3,1,0,-4,-1);
 }
 if(clip==='attack')return wave(-.18,-.34,1,.74,-.16).map(([t,q])=>[round(t),round(q*peak)]);
 if(clip==='hit')return [[0,0],[.13+lag,-peak*.45],[.42+lag,peak*.25],[.69+lag,-peak*.1],[1,0]];
 if(clip==='return')return [[0,0],[.19+lag,peak*.29],[.51+lag,-peak*.18],[1,0]];
 if(clip.startsWith('tail')&&clip!==`tail${k+1}`)return [[0,0],[1,0]];
 const amp=clip.startsWith('tail')&&k===0?[24,18,28][j]:clip==='idle'?[3,8,7][j]:clip==='walk'?[4,11,9][j]:[10,26,21][j];
 const sign=Math.sign(peak);
 return wave(.5,1,.22,-1,-.46).map(([t,q])=>[round(t),round(q*amp*sign)]);
}
function bake(clip,name,duration){
 const tracks={};
 for(const row of sheets[clip]??[rest(0),rest(1)]){
  const key=(i,a)=>(tracks[i]??=[]).push([row[0],round(a)]);
  for(let i=0;i<4;i++)key(i,row[i+3]);
  for(let l=0;l<4;l++)solveLeg(l,clip==='walk',row).forEach((a,j)=>key(4+l*4+j,a));
 }
 for(let k=0;k<4;k++)for(let j=0;j<3;j++)tracks[20+3*k+j]=plumeTrack(clip,k,j).map(([t,a])=>[round(t),round(a)]);
 return {name,duration,tracks};
}
export function fox44(){
 const clips={idle:bake('idle','Lepo',3.8),walk:bake('walk','Käynti',1.04),attack:bake('attack','Häntäloitsu',1.64),
  return:bake('return','Palautus',.78),hit:bake('hit','Osuma',.63)};
 names.forEach((name,k)=>{const id=`tail${k+1}`;clips[id]=bake(id,`Häntä ${k+1} · ${name}`,2.35)});
 return {id:6,version:35,bones:skeleton(),paint:{},clips};
}