// LuuPaja 0.44 · Kuunruukki/toad42.mjs (local snapshot, Katko module paths).
// Korpikonna · IDOL 7. +X beak, +Y up, +Z right. Landmarks below in thousandths.
// The two packed blocks already contain the palate, tongue and hooked beak in OPEN pose.
// Close them in the tracks (not by rewriting the bind points or saved paint indices).
const smooth=(a,b,x)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u)};
const legs=[
 [[175,-55,157],[143,-133,181],[214,-179,205]],
 [[-190,-64,176],[-210,-125,218],[-162,-176,260]]
];
const hinge=[387,-25,0];
function skeleton(){
 const bones=[];
 function put(name,parent,p,limit,axis='z',pair=-1){
  bones.push({name,parent,p:p.map(x=>x/1000),axis,min:-limit,max:limit,pair});
 }
 put('Runko',-1,[0,0,0],20);
 put('Kallo',2,[318,-7,0],35);
 put('Kaula',0,[221,-18,0],30);
 put('Sammalkilpi',0,[-96,-75,0],8);
 put('Yläleuka',1,hinge,20);
 put('Alaleuka',1,hinge,47);
 for(const s of [1,-1]){
  const side=s>0?' · O':' · V';
  for(const [name,x,y,z] of [['Takakuuset',-297,103,49],['Lakikuuset',-73,167,68],['Etukuuset',120,163,40]])
   put(name+side,3,[x,y,s*z],16,'x',bones.length+s*3);
 }
 for(const s of [1,-1])for(const [k,limb] of legs.entries()){
  const names=k?['Reisi','Polvi','Takatassu']:['Lapa','Kyynärnivel','Etutassu'];
  limb.forEach(([x,y,z],j)=>put(names[j]+(s>0?' · O':' · V'),j?bones.length-1:0,[x,y,s*z],65,'z',bones.length+s*6));
 }
 return bones;
}

export function toadWeight42(x,y,z,i){
 x*=1000;y*=1000;const d=Math.abs(z)*1000;
 // Side plates, falling water and the rear wedge are part of the shell. The rear
 // wedge has no free tail: the old height-only leg mask split it along Z=0.
 const roof=178-.00070*(x-3)**2-.0000006*Math.max(0,-x-100)**3;
 if(y>roof&&x> -426&&x<255&&d<118){
  const tree=(z>0?6:9)+(x< -211?0:x<27?1:2);
  return [tree,3,smooth(0,27,y-roof)*smooth(8,21,d)*smooth(118,102,d)];
 }
 // Distinguish the neck from both the front legs and the overhanging shell lip.
 const throat=x>300&&y> -127&&d<125?1:smooth(194,278,x)*smooth(138,99,d)*smooth(102,66,y)*smooth(-155,-95,y);
 if(throat>0){
  if(throat<1)return [2,y> -54?3:0,throat];
  if(x<338)return [1,2,smooth(278,338,x)];
  // Feather the cheeks only behind the mouth corners. Keep eyes and forehead
  // on the skull, all the pink tongue on the mandible, both beak tips rigid.
  const chin=smooth(-15,-35,y)*smooth(331,421,x)*smooth(85,42,d);
  if(y< -25)return [5,1,chin];
  const beak=smooth(-35,-15,y)*smooth(378,447,x)*smooth(37,13,y)*smooth(81,43,d);
  return [4,1,beak];
 }
 if(y< -44){
  const hind=x<0,base=(z>0?12:18)+(hind?3:0);
  // A low belly and a low shell are NOT feet. Gate all four leg chains by
  // the measured lateral sockets as well as by longitudinal reach and height.
  const extent=hind?smooth(-295,-264,x)*smooth(-40,-63,x)*smooth(130,160,d):
   smooth(56,112,x)*smooth(92,133,d);
  const w=extent*smooth(-48,-112,y-0.18*(d-195));
  if(w>0){
   const k=hind?-125:-133,ankle=hind?-176:-179;
   const chain=w*(1+smooth(k+19,k-18,y)+smooth(ankle+19,ankle-11,y));
   if(chain<1)return [base,0,chain];
   return chain<2?[base+1,base,chain-1]:[base+2,base+1,chain-2];
  }
 }
 const shell=Math.max(smooth(-130,-50,y),smooth(-232,-298,x));
 return shell>0?[3,0,shell]:[0,0,1];
}

// phase, horizontal/vertical root (thousandths), neck, skull, shell, upper/lower jaw,
// delayed crown bend. Teeth meet at .49; the ward has no bite.
const rest=t=>[t,0,0,0,0,0,-10,46,0];
const sheets={
 idle:[rest(0),[.25,0,0,1.8,-.4,.15,-10,46,0],[.44,0,0,2.4,.7,.21,-10,46,0],
  [.73,0,0,-1.3,-1.1,-.12,-10,46,0],rest(1)],
 attack:[rest(0),[.12,-14,-4,3,4,0,-10,46,0],[.23,-26,-9,10,5,-.35,-4,25,-2],
  [.32,-18,-8,13,5,-.45,3,0,0],[.40,26,-4,5,0,.2,6,-9,3],
  [.44,45,-4,-1,-1,.3,5,-7,2],[.49,54,-7,-5,-5,.34,-10,46,-5],
  [.56,51,-8,-6,-4,.26,-10,46,1],[.71,22,-5,1,3,-.25,-10,46,0],
  [.87,-4,-2,2,1,0,-10,46,0],rest(1)],
 cast:[rest(0),[.17,-8,-6,-5,-3,-.7,-10,46,-2],[.36,5,-2,8,7,1.55,-10,46,7],
  [.51,6,-2,7,5,1.35,-10,46,2],[.7,4,-3,4,1,.6,-10,46,-3],
  [.85,-2,-2,-1,-2,-.25,-10,46,1],rest(1)],
 hit:[rest(0),[.15,-29,-7,7,9,-.9,-6,32,5],[.32,-18,-9,-3,-4,-.3,-10,46,-4],
  [.58,4,-2,1,2,.4,-10,46,1],rest(1)],
 return:[rest(0),[.27,-10,-4,-4,-2,-.2,-10,46,-1],[.61,3,-1,2,1,.2,-10,46,1],rest(1)],
 walk:Array.from({length:41},(_,k)=>{
  const t=k/40,a=(t%1)*Math.PI*4;
  return [t,0,-3*(1-Math.cos(a)),1.9*Math.sin(a),-1.2*Math.sin(a),0,-10,46,0];
 })
};
export function toadRoot42(clip,t){
 const rows=sheets[clip];if(!Array.isArray(rows)||t<=0||t>=1)return [0,0,0];
 let j=1;while(t>rows[j][0])j++;
 const a=rows[j-1],b=rows[j],u=smooth(a[0],b[0],t);
 return [(a[1]+(b[1]-a[1])*u)/1000,(a[2]+(b[2]-a[2])*u)/1000,0];
}

// Solve to the ankle when baking keys. The toes counter-rotate to stay level.
// In-place walking travel is .10 per cycle; rear paws brace throughout Puraisu.
function poseLeg(clip,index,[t,dx,dy]){
 const [[x,y],[u,v],[p,q]]=legs[index%2];let step=0,lift=0;
 if(clip==='walk'){
  const phase=(t+[.75,0,.25,.5][index])%1,swing=Math.max(0,(phase-.60)/.4);
  step=phase<.60?30-100*phase:-30+60*smooth(0,1,swing);
  lift=22*Math.sin(Math.PI*swing)**2;
 }else if(clip==='attack'&&!(index%2)){
  const lag=index===0?0:.045,out=smooth(.23+lag,.43+lag,t),back=smooth(.6+lag,.83+lag,t);
  step=64*(out-back);lift=76*(out*(1-out)+back*(1-back));
 }
 const X=p-x+step-dx,Y=q-y+lift-dy;
 const l=Math.hypot(u-x,v-y),m=Math.hypot(p-u,q-v);
 const bend=Math.acos(Math.max(-1,Math.min(1,(X*X+Y*Y-l*l-m*m)/(2*l*m))));
 const a=Math.atan2(X,-Y)-Math.atan2(m*Math.sin(bend),l+m*Math.cos(bend))-Math.atan2(u-x,y-v);
 const b=bend-Math.atan2(p-u,v-q)+Math.atan2(u-x,y-v);
 return [a,b,-a-b].map(r=>r*180/Math.PI);
}
function bake(clip,name,duration){
 const tracks={};
 for(const row of sheets[clip]){
  const [t,,,neck,head,shell,beak,chin,bend]=row;
  const key=(i,a)=>(tracks[i]??=[]).push([t,Math.round(a*1000)/1000||0]);
  [0,head,neck,shell,beak,chin].forEach((a,i)=>key(i,a));
  for(let i=0;i<6;i++)key(6+i,bend*[.85,1,.68][i%3]*(i<3?1:-1));
  for(let i=0;i<4;i++)poseLeg(clip,i,row).forEach((a,j)=>key(12+i*3+j,a));
 }
 return {name,duration,tracks};
}
export function toad42(){
 return {version:35,id:7,bones:skeleton(),paint:{},clips:{
  idle:bake('idle','Lepo',4.4),walk:bake('walk','Käynti',1.64),attack:bake('attack','Puraisu',1.18),
  return:bake('return','Palautus',.63),hit:bake('hit','Osuma',.55),cast:bake('cast','Metsäkilpi',1.3)
 }};
}