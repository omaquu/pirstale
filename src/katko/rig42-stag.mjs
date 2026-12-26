// LuuPaja 0.44 · Kuunruukki/stag41.mjs (local snapshot, Katko module paths).
// Kuunhirvi • IDOL 3. Coordinates in the corrected prepare35 bind space (+X nose, +Z right).
// Legs: upper limb, forearm/shin, cannon, hoof. The left hind foot is a full
// 0.13 ahead of the right in the painting; mirroring pivots would miss both hocks.
const legs=[
 {ids:[2,9,10,11], p:[[.247,-.048,.047],[.211,-.119,.043],[.243,-.189,.036],[.242,-.260,.039]]},
 {ids:[3,12,13,14],p:[[-.165,-.006,.044],[-.115,-.092,.044],[-.226,-.151,.044],[-.258,-.254,.051]]},
 {ids:[4,15,16,17],p:[[.224,-.048,-.047],[.192,-.119,-.043],[.219,-.189,-.036],[.216,-.260,-.037]]},
 {ids:[5,18,19,20],p:[[-.152,-.006,-.044],[-.081,-.095,-.044],[-.183,-.158,-.044],[-.144,-.257,-.053]]}
];
function skeleton(){
 const bones=[];
 function put(i,name,parent,p,limit,axis='z',pair=-1){
  bones[i]={name,parent,p:[...p],axis,min:-limit,max:limit,pair};
 }
 put(0,'Runko',-1,[0,0,0],30);
 put(1,'Kallo ja sarvet',6,[.357,.106,0],55);
 put(6,'Kaula',0,[.232,.008,0],48);
 put(7,'Hännäntyvi',0,[-.213,.04,0],36);
 put(8,'Hännän kaari',7,[-.313,-.033,0],42,'y');
 put(21,'Hännänpää',8,[-.395,-.101,0],48);
 legs.forEach(({ids,p},i)=>{
  const names=i%2?['Reisi','Polvi','Kinner','Takasorkka']:['Lapa','Kyynärnivel','Etupolvi','Etusorkka'];
  ids.forEach((id,j)=>put(id,names[j]+(i<2?' · O':' · V'),j?ids[j-1]:0,p[j],[55,85,90,90][j],'z',legs[i^2].ids[j]));
 });
 return bones;
}
function smooth(a,b,x){const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}

export function stagWeight41(x,y,z){
 // The long rear tines overhang the rump. Keep the entire rack rigid with the face.
 if(y>.155||x>.424)return [1,6,1];
 const poll=Math.max(smooth(.319,.404,x+.37*y),smooth(.127,.155,y)*smooth(.233,.304,x));
 if(poll>0)return [1,6,poll];
 const neck=smooth(.178,.312,x+.59*y);
 if(neck>0)return [6,0,neck];
 // The inner edge of the plume runs behind the hock, not along the midline of the legs.
 const tail=Math.min(smooth(-.162,-.269,x+.34*y),smooth(-.202,-.263,x-.43*Math.min(y,0)));
 if(tail>0){
  const arc=-x-.36*y;
  if(arc>.409)return [21,8,smooth(.409,.471,arc)];
  if(arc>.283)return [8,7,smooth(.283,.364,arc)];
  return [7,0,tail];
 }
 if(y>=-.015)return [0,0,1];
 const hind=x<0,{p,ids}=legs[(z>0?0:2)+Number(hind)];
 // Crossfade across each joint only. Exclude central belly and chest fringe at the roots.
 if(y<p[3][1]+.021)return [ids[3],ids[2],smooth(p[3][1]+.021,p[3][1]-.014,y)];
 if(y<p[2][1]+.026)return [ids[2],ids[1],smooth(p[2][1]+.026,p[2][1]-.026,y)];
 const lower=smooth(hind?-.06:-.082,hind?-.123:-.16,y);
 const outer=smooth(.006,.036,Math.abs(z))*smooth(.015,.102,Math.abs(x));
 const socket=smooth(hind?-.015:-.048,hind?-.085:-.116,y);
 const w=Math.max(smooth(-.108,-.15,y),outer*socket);
 const progress=w+lower*w;
 return progress>1?[ids[1],ids[0],progress-1]:[ids[0],0,progress];
}

const rad=Math.PI/180,pi=Math.PI;
// Pose sheets: phase, root X/Y, body pitch, neck, skull, tail lift/sweep/tip.
// A positive tail pitch lowers the plume (it extends towards -X).
const rest=t=>[t,0,0,0,0,0,0,0,0];
const sheets={
 idle:[rest(0),[.18,.002,-.001,.45,1.9,-.6,-2,4,1],[.36,.003,-.002,.7,2.4,1,-3,9,-2],
  [.49,0,-.001,.2,.4,1.3,1,-4,-5],[.61,-.002,-.002,-.25,-1,0,2,-10,2],
  [.76,-.003,-.003,-.5,-1.7,-1.1,1,-4,4],[.89,-.001,-.001,-.2,-1,.3,0,2,1],rest(1)],
 attack:[rest(0),[.12,-.024,-.009,1.6,4,3,-4,-5,1],
  [.23,-.038,-.023,-2,-18,-13,-7,4,-3],[.30,-.037,-.026,-3,-26,-21,-9,7,-4],
  [.37,-.019,-.020,-2,-28,-22,-5,4,-6],[.44,.022,-.010,-1,-25,-23,1,-3,-4],
  [.50,.054,-.009,-1,-22,-23,5,-5,2],[.55,.068,-.014,-2,-19,-22,7,-4,4],
  [.59,.063,-.018,-2.5,-21,-23,4,1,7],[.66,.044,-.016,-1,-13,-14,-4,6,3],
  [.74,.023,-.010,1,-4,-6,-6,3,-4],[.82,.006,-.007,1.3,3,1,-2,-4,-5],
  [.91,-.003,-.003,.4,1,2,2,-2,1],rest(1)],
 cast:[rest(0),[.10,-.009,-.007,-.9,-3,-4,2,4,0],[.24,-.006,-.003,1.2,5,9,-4,8,2],
  [.41,.005,-.004,1.5,6,14,-7,2,-4],[.62,.007,-.004,1.2,5,12,-4,-9,-5],
  [.76,.009,-.003,.9,4,14,-2,-5,1],[.91,.003,-.001,0,-1,2,2,3,3],rest(1)],
 hit:[rest(0),[.075,-.021,-.007,1,-4,4,3,-4,0],[.16,-.041,-.015,3,6,8,5,-8,3],
  [.29,-.033,-.019,1.5,3,6,-3,3,7],[.49,-.012,-.011,-1.5,-5,-3,-7,8,-2],
  [.72,.005,-.004,-.5,-2,-2,1,-3,-4],rest(1)],
 return:[rest(0),[.23,-.013,-.009,-.6,-4,-2,4,6,1],[.47,-.008,-.006,.6,1,-2,-3,8,5],
  [.68,.004,-.003,.7,2,1,-2,-4,-3],[.85,.002,-.001,.3,.6,1,1,-3,-1],rest(1)],
 walk:Array.from({length:41},(_,k)=>{
  const t=k/40,a=(t%1)*2*pi,b=2*a;
  return [t,0,-.008+.003*Math.cos(b),.85*Math.sin(b),2.6*Math.sin(b-.6),-1.6*Math.sin(b-1.1),
   3*Math.sin(b-.8),12*Math.sin(a-.3),4*Math.sin(b-1.5)];
 })
};
export function stagRoot41(clip,t){
 const rows=sheets[clip];
 if(!Array.isArray(rows))return [0,0,0];
 let k=1;while(k<rows.length-1&&t>rows[k][0])k++;
 const a=rows[k-1],b=rows[k],u=smooth(a[0],b[0],t);
 return [a[1]+u*(b[1]-a[1]),a[2]+u*(b[2]-a[2]),0];
}

// Four-beat lateral walk: right hind, right front, left hind, left front.
// In-place; advance .20 per cycle to cancel the stance velocity.
function target(clip,t,i){
 const [x,y]=legs[i].p[3];
 if(clip==='walk'){
  const phase=(t+[.75,0,.25,.5][i])%1, swing=Math.max(0,(phase-.60)/.40);
  const lift=Math.sin(pi*swing)**2;
  const stride=phase<.60?.06-.20*phase:-.06+.12*smooth(0,1,swing);
  return [(i%2?-.202:.23)+stride,y+lift*(i%2?.045:.054),-18*lift*(1.3-swing)];
 }
 if(clip==='attack'&&!(i%2)){
  // The near hoof reaches first; the hind pair stay planted for the push.
  const start=i===0?.30:.37,end=i===0?.50:.55;
  const out=smooth(start,end,t),back=smooth(i===0?.74:.66,i===0?.91:.82,t);
  const lift=4*(out*(1-out)+back*(1-back));
  return [x+(out-back)*(i===0?.094:.057),y+.034*lift,-12*lift];
 }
 return [x,y,0];
}

// Bake only at document creation. Scale the signed bend angles together until
// the three-link span reaches the fetlock, then orient it and level the hoof.
// This preserves the opposite elbow/stifle poles without frame-dependent IK.
function legAngles(p,[tx,ty,toe],[,dx,dy,pitch]){
 const a=pitch*rad,c=Math.cos(a),s=Math.sin(a);
 const X=(tx-dx)*c+(ty-dy)*s-p[0][0],Y=(ty-dy)*c-(tx-dx)*s-p[0][1];
 const links=p.slice(1).map(([x,y],j)=>{
  x-=p[j][0];y-=p[j][1];return [Math.hypot(x,y),Math.atan2(x,-y)];
 });
 let lo=0,hi=2.75,k,u,v;
 for(let n=0;n<21;n++){
  k=(lo+hi)*.5;u=v=0;
  for(const [length,angle] of links){u+=length*Math.sin(angle*k);v-=length*Math.cos(angle*k)}
  if(u*u+v*v>X*X+Y*Y)lo=k;else hi=k;
 }
 const turn=Math.atan2(X,-Y)-Math.atan2(u,-v);
 const angles=links.map(([,angle])=>(turn+(k-1)*angle)/rad);
 angles.push(toe-pitch);
 return angles.map((angle,j)=>angle-(angles[j-1]??0));
}
function bake(clip,name,duration){
 const tracks={};
 for(const row of sheets[clip]){
  const t=row[0];
  const key=(i,a)=>(tracks[i]??=[]).push([t,Math.round(a*1000)/1000||0]);
  [0,6,1,7,8,21].forEach((id,j)=>key(id,row[j+3]));
  legs.forEach(({ids,p},i)=>legAngles(p,target(clip,t,i),row).forEach((a,j)=>key(ids[j],a)));
 }
 return {name,duration,tracks};
}
export function stag41(){
 return {version:35,id:3,bones:skeleton(),paint:{},clips:{
  idle:bake('idle','Lepo',4.6),walk:bake('walk','Käynti',1.2),attack:bake('attack','Pusku',1.26),
  return:bake('return','Palautus',.65),cast:bake('cast','Kastevalo',2.4),hit:bake('hit','Osumareaktio',.56)
 }};
}