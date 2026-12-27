// Kätkö-only replacement. Keep the original layout-44 raid and its vertex order intact.
import {roster41} from './rig42-roster.mjs';
export const surmaBind='surma52-4';
export function surma52(){
 const d=roster41(4),{bones,clips}=d;
 d.layout=44;d.bindId=surmaBind;
 // The LuuPaja torso and the tip socket were squared up by the same 22° yaw.
 const c=Math.cos(22*Math.PI/180),s=Math.sin(22*Math.PI/180);
 for(const i of [0,1,14,15]){
  const [x,y,z]=bones[i].p;
  bones[i].p=[x*c+(z+.08)*s,y,(z+.08)*c-x*s];
 }
 d.socket=[15,[.117,.05,.021]];
 for(const sign of [1,-1]){
  const right=sign>0,arm=right?2:8,wrist=arm+1,finger=right?16:17;
  const at=(x,y,z)=>[x,y,.018+sign*z];
  const joint=(name,parent,p,pair)=>({name:name+(right?' · O':' · V'),parent,p,axis:'y',min:-45,max:45,pair});
  // Raise the paired chelae clear of the tactical count strip, without moving
  // the legs, the label, the camera or the launch socket on the tail.
  const lift=finger+2,level=finger+4,base=at(.145,-.067,.048);
  bones[lift]={...joint('Saksien nosto',1,base,lift+sign),axis:'z',max:60};
  bones[arm]=joint('Saksivarsi',lift,base,arm+sign*6);
  const hinge=at(.281,-.046,.208);
  bones[level]={...joint('Ranteen taivutus',arm,hinge,level+sign),axis:'z'};
  bones[wrist]=joint('Kiinteä saksi',level,hinge,wrist+sign*6);
  bones[finger]=joint('Liikkuva saksi',wrist,at(.351,-.042,.162),finger+sign);
  const feet=right?[.133,.075,.026,-.036]:[.052,-.015,-.09,-.18];
  feet.forEach((x,j)=>{bones[arm+2+j].p=at(x,-.063,.073)});
  // Delayed opening, then clamp on the existing .38 Sirpaleisku pose.
  const lead=right?.19:.22;
  const tracks={
   idle:[[0,0,0,0],[lead,-2,2,4],[.52,0,-1,-1],[.5+lead,2,-3,-5],[1,0,0,0]],
   walk:[[0,0,0,0],[.25,4,-6,-5],[.75,-4,6,6],[1,0,0,0]],
   attack:[[0,0,0,0],[lead,-10,1,11],[.31,-4,4,10],[.38,6,5,-32],[.45,5,4,-31],[.67,-2,2,3],[1,0,0,0]],
   hit:[[0,0,0,0],[.17,-6,-5,9],[.51,2,3,-4],[1,0,0,0]],
   return:[[0,0,0,0],[.28,3,2,-8],[.66,-1,-1,2],[1,0,0,0]]
  };
  const heights={idle:[27,26,28,30,27],walk:[27,25,30,27],attack:[27,28,30,34,32,28,27],hit:[27,35,25,27],return:[27,26,29,27]};
  for(const [clip,rows] of Object.entries(tracks)){
   clips[clip].tracks[lift]=rows.map(([t],i)=>[t,heights[clip][i]+(right?17:15)]);
   clips[clip].tracks[level]=rows.map(([t])=>[t,right?-26:-22]);
   [arm,wrist,finger].forEach((i,j)=>{clips[clip].tracks[i]=rows.map(r=>[r[0],sign*r[j+1]||0])});
  }
 }
 return d;
}

function smooth(a,b,t){const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u)}
// Five lanes per pincer (arm, shell ×4) in every 32 samples, including the sun prefix.
export function surmaWeight(x,y,z,index){
 const lane=index%32;
 if(lane<10){
  const side=lane<5?1:-1,arm=side===1?2:8,wrist=arm+1;
  const radius=(z-.018)*side;
  if(lane%5===0)return [arm,1,smooth(.043,.106,radius)];
  if(x<.294)return [wrist,arm,smooth(.212,.294,x)];
  const mid=.215-.05*(x-.213)/.29;
  if(radius<mid-.002 && x>.319)return [arm===2?16:17,wrist,smooth(.319,.389,x)];
  return [wrist,arm,1];
 }
 // Original IDOL carapace faces +X after registration. Ignore the swept legs
 // when binding the arched stinger and never paint the skull onto the hands.
 if((y>0 || x<-.30) && Math.abs(z)<.115){
  const base=Math.max(smooth(-.004,.052,y),smooth(-.27,-.38,x));
  return base<.999?[14,0,base]:[15,14,smooth(-.28,-.14,x)];
 }
 const d=Math.abs(z-.018);
 if(d>.082){
  const r=z>.018;
  const axis=x-(r?.51:-.49)*Math.max(0,d-.1);
  const leg=r?(axis>.107?0:axis>.05?1:axis>-.005?2:3):(axis>.02?0:axis>-.055?1:axis>-.137?2:3);
  return [(r?4:10)+leg,0,smooth(.082,.154,d)];
 }
 return [1,0,smooth(.012,.148,x)];
}
