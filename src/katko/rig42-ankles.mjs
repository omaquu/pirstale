// LuuPaja 0.44 · Kuunruukki/ankles44.mjs (local snapshot, Katko module paths).
import {roster41,rosterWeight41,rosterRoot41} from './rig42-roster.mjs';

// Packed low + high, in 1/1000 bind units. Right fore, right hind, left fore,
// left hind. Each row runs from the socket to elbow/stifle, wrist/hock, pad.
// These poses are not mirrored, in particular 13, 14 and the leaping 16.
const fit={
 0:[
 [229,3,56, 215,-69,59, 231,-141,59, 270,-176,63],
 [-68,10,64, -87,-57,66, -159,-116,84, -118,-175,91],
 [229,3,-56, 215,-69,-59, 231,-141,-59, 270,-176,-63],
 [-68,10,-64, -87,-57,-66, -159,-116,-84, -118,-175,-91]],
 2:[
 [155,-64,119, 124,-158,144, 156,-213,146, 180,-262,146],
 [-294,-58,121, -296,-144,124, -354,-209,134, -322,-262,140],
 [151,-64,-119, 104,-158,-144, 132,-213,-144, 166,-262,-146],
 [-292,-58,-121, -298,-144,-124, -355,-209,-138, -322,-262,-143]],
 5:[
 [167,-43,59, 177,-105,59, 208,-155,68, 236,-183,69],
 [1,-41,67, 1,-111,69, -57,-148,78, -31,-181,96],
 [167,-43,-49, 177,-105,-49, 210,-155,-58, 240,-183,-56],
 [1,-41,-57, 1,-111,-59, -55,-148,-68, -29,-181,-86]],
 9:[
 [281,-15,66, 276,-99,73, 321,-147,68, 367,-182,79],
 [31,-14,68, 7,-98,75, -66,-149,88, -22,-184,108],
 [281,-15,-66, 276,-99,-73, 321,-147,-68, 367,-182,-79],
 [31,-14,-68, 9,-98,-75, -63,-149,-88, -20,-184,-109]],
 10:[
 [71,-38,129, 35,-147,134, 73,-231,116, 128,-284,132],
 [-337,-40,122, -356,-137,127, -410,-229,107, -365,-284,119],
 [71,-38,-129, 35,-147,-134, 78,-231,-121, 131,-284,-136],
 [-337,-40,-122, -356,-137,-127, -409,-229,-114, -365,-284,-130]],
 12:[
 [254,-21,56, 276,-129,67, 382,-207,42, 419,-251,53],
 [-139,0,58, -163,-99,62, -303,-204,83, -296,-261,94],
 [246,-21,-55, 203,-124,-66, 239,-211,-57, 264,-253,-61],
 [-107,-9,-59, -29,-112,-69, -95,-193,-76, -43,-254,-95]],
 13:[
 [210,-192,88, 184,-255,99, 161,-299,104, 199,-325,110],
 [-114,-194,1, -141,-256,-2, -213,-302,-7, -191,-328,-5],
 [243,-191,12, 280,-250,24, 308,-298,26, 355,-317,39],
 [-85,-194,-72, -43,-254,-81, -83,-298,-95, -44,-316,-92]],
 14:[
 [136,-84,112, 101,-184,98, 167,-255,56, 210,-283,37],
 [-294,-81,150, -277,-185,149, -368,-252,165, -358,-289,161],
 [-33,-84,-145, -118,-192,-168, -77,-253,-150, -73,-285,-145],
 [-307,-81,-124, -309,-180,-128, -380,-247,-95, -332,-282,-91]],
 16:[
 [187,-109,80, 196,-209,89, 362,-235,101, 414,-280,104],
 [-149,-105,101, -166,-222,121, -351,-272,115, -410,-365,131],
 [177,-108,-53, 174,-218,-46, 297,-259,-62, 361,-326,-68],
 [-146,-105,-68, -185,-222,-68, -350,-272,-68, -406,-365,-74]],
 19:[
 [238,3,54, 305,-92,59, 394,-173,52, 437,-216,50],
 [-106,5,49, -133,-78,51, -239,-158,51, -239,-216,48],
 [210,2,-52, 154,-87,-51, 146,-157,-45, 165,-203,-50],
 [-82,4,-51, -21,-87,-52, -69,-149,-54, 2,-208,-58]],
 20:[
 [264,-52,107, 293,-146,120, 366,-206,62, 414,-245,20],
 [-75,-65,24, -77,-132,20, -125,-184,5, -41,-216,15],
 [170,-57,-107, 132,-135,-127, 97,-192,-110, 142,-230,-104],
 [-66,-65,-41, -58,-132,-42, -94,-185,-30, -42,-213,-40]],
 22:[
 [211,-21,101, 222,-125,107, 347,-183,91, 401,-225,86],
 [-151,-18,83, -167,-107,92, -281,-168,98, -286,-223,107],
 [184,-19,-92, 130,-112,-95, 144,-181,-94, 148,-226,-111],
 [-149,-9,-76, -121,-99,-75, -179,-169,-78, -138,-218,-110]],
 23:[
 [156,-106,109, 132,-187,158, 211,-236,196, 221,-283,196],
 [-120,-109,78, -141,-190,102, -248,-248,97, -252,-289,103],
 [148,-107,-136, 144,-181,-201, 218,-239,-250, 228,-285,-264],
 [1,-111,-75, 12,-194,-82, -45,-252,-96, -8,-305,-103]]
};
const smooth=(a,b,x)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u)};
const cache=new Map();
function spec(id){
 if(!Number.isInteger(id)||!Object.hasOwn(fit,id))return null;
 if(cache.has(id))return cache.get(id);
 const doc=roster41(id),{bones}=doc,first=bones.length;
 const legs=fit[id].map((row,n)=>{
  const a=id===23?[12,10,16,14][n]:2+n*2,b=first+n*2,ids=[a,a+1,b,b+1];
  const p=ids.map((_,j)=>row.slice(j*3,j*3+3));
  const hind=n%2,side=n<2?' · O':' · V',end=[2,14].includes(id)?'sorkka':id===23?'kynnet':'tassu';
  const labels=[hind?'Reisi':'Lapa',hind?'Polvi':'Kyynärnivel',hind?'Takanilkka':'Etunilkka',(hind?'Taka':'Etu')+end];
  ids.forEach((i,j)=>{
   bones[i]={name:labels[j]+side,parent:j?ids[j-1]:0,p:p[j].map(v=>v/1000),axis:'z',min:-65,max:65,pair:i+(n<2?4:-4)};
  });
  return {ids,p};
 });
 const result={legs,doc};cache.set(id,result);return result;
}

// Keep the low trailing plumes, breast decorations and hanging armour out of
// the limb catchments. In particular 20 has toes under the curl of its tail.
function outside(id,x,y,z){
 switch(id){
  case 0:return x< -255;
  case 2:return x< -428&&Math.abs(z)<65||x>305;
  case 5:return x< -108&&Math.abs(z-6)<40;
  case 9:return x< -160;
  case 12:return x< -313&&y> -94;
  case 13:return x< -251||x>350&&y> -245;
  case 14:return x>292||x>33&&x<214&&z< -40||x< -448&&y> -200;
  case 16:return x< -283&&y> -245&&Math.abs(z)<49;
  case 19:return x< -309;
  case 20:return x< -175||x< -64&&y< -235||x>355&&z< -65;
  case 22:return x< -361;
  case 23:return x< -309||x<0&&z>215;
  default:return false;
 }
}
export function ankleWeight44(id,x,y,z,index){
 const data=spec(id);if(!data)return null;
 const X=x*1000,Y=y*1000,Z=z*1000;
 const old=rosterWeight41(id,x,y,z);
 const oldLeg=id===23?old[0]>=10:old[0]>=2&&old[0]<10;
 const base=oldLeg?[0,0,1]:old;
 if(Y>10||outside(id,X,Y,Z))return base;
 // Nearest 3-D segment, not a sagittal split. Folded limbs can have two
 // joints at almost the same height, and some toes cross the centre plane.
 let best=Infinity,second=Infinity,along=0,leg;
 for(const l of data.legs){
  const {p}=l;if(Y>=p[0][1])continue;
  let dist=Infinity,u=0;
  for(let k=0;k<3;k++){
   const a=p[k],b=p[k+1],dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
   const q=X-a[0],r=Y-a[1],s=Z-a[2];
   const t=Math.max(0,Math.min(1,(q*dx+r*dy+s*dz)/(dx*dx+dy*dy+dz*dz)));
   const d=(q-dx*t)**2+(r-dy*t)**2+(s-dz*t)**2;
   if(d<dist){dist=d;u=k+t}
  }
  if(dist<best){second=best;best=dist;leg=l;along=u}else second=Math.min(second,dist);
 }
 if(!leg)return base;
 const {ids,p}=leg;
 const radius=({2:105,10:133,14:140,22:101,23:88,13:65,0:64,5:62})[id]??84;
 const depth=(p[0][1]-Y)/(p[0][1]-p[1][1]);
 const socket=smooth(0,.84,depth)*smooth(radius*1.35,radius*.48,Math.sqrt(best))*smooth(0,33,Math.sqrt(second)-Math.sqrt(best));
 const w=Math.max(socket,smooth(.77,1.48,depth));
 if(w<.001)return base;
 // Bias the pad crossover toward the heel. All distal splats (including
 // claw tips behind the wrist in profile) follow the same terminal joint.
 const progress=Math.max(along, Y<p[2][1]?2+(p[2][1]-Y)/(p[2][1]-p[3][1]):0);
 const f=w*(1+smooth(.58,1.42,progress)+smooth(1.54,2.38,progress)+smooth(2.40,3,progress));
 const j=Math.min(3,Math.floor(f));return [ids[j],j?ids[j-1]:0,f-j];
}
const rad=Math.PI/180;
function curve(keys,t){
 for(let j=1;j<keys.length;j++){
  const [a,x]=keys[j-1],[b,y]=keys[j];if(t<=b)return x+(y-x)*smooth(a,b,t);
 }
 return keys.at(-1)[1];
}
// Three links, damped planar IK baked into editable rotation keys. The toe
// compensates for the accumulated pitch, except during toe-off and tucking.
function solve(p,root,pitch,dx,dy,roll,bend){
 const a=pitch*rad,c=Math.cos(a),s=Math.sin(a);
 const x=p[3][0]+dx-root[0],y=p[3][1]+dy-root[1];
 const tx=root[0]+x*c+y*s,ty=root[1]+y*c-x*s;
 const q=[0,bend*rad,-bend*.66*rad],X=[],Y=[];
 for(let j=0;j<9;j++){
  let u=p[0][0],v=p[0][1],r=0;
  for(let k=0;k<3;k++){
   X[k]=u;Y[k]=v;r+=q[k];
   const h=p[k+1][0]-p[k][0],l=p[k+1][1]-p[k][1];
   u+=h*Math.cos(r)-l*Math.sin(r);v+=h*Math.sin(r)+l*Math.cos(r);
  }
  let A=625,B=0,D=625;
  for(let k=0;k<3;k++){
   const pivotX=X[k];X[k]=Y[k]-v;Y[k]=u-pivotX;
   A+=X[k]**2;B+=X[k]*Y[k];D+=Y[k]**2;
  }
  const det=A*D-B*B,ex=(D*(tx-u)-B*(ty-v))/det,ey=(A*(ty-v)-B*(tx-u))/det;
  for(let k=0;k<3;k++)q[k]=Math.max(-.8,Math.min(.8,q[k]+Math.max(-.11,Math.min(.11,ex*X[k]+ey*Y[k]))));
 }
 const angles=q.map(x=>x/rad);angles.push(roll-pitch-angles.reduce((a,b)=>a+b));
 return angles.map(v=>Math.max(-62,Math.min(62,Math.round(v*1000)/1000))||0);
}
function bake({doc,legs}){
 const {id,bones,clips}=doc,root=bones[0].p.map(v=>v*1000);
 const flying=id===9||id===23,heavy=[2,10,14,20].includes(id),jump=id===16;
 for(const [clip,{tracks}] of Object.entries(clips)){
  const old={...tracks};
  for(const [n,{ids,p}] of legs.entries()){
   const hind=n%2,side=n<2?1:-1;
   const stride=heavy?23:id===13?18:jump?52:39;
   const frames=clip==='idle'?1:clip==='walk'?24:clip==='attack'?32:16;
   ids.forEach(i=>tracks[i]=[]);
   for(let j=0;j<=frames;j++){
    const t=j/frames,pitch=curve(old[0],t),[ox,oy]=rosterRoot41(id,clip,t);
    let x=0,y=0,toe=0,bend=0;
    if(clip==='walk'){
     const phase=(jump?hind?-1:1:id===20&&hind?-1:side*(hind?-1:1));
     const swing=phase*Math.sin(t*2*Math.PI),lift=Math.max(0,swing),reach=swing*Math.cos(t*2*Math.PI);
     x=stride*(.77*swing-.72*reach);y=(heavy?18:jump?39:id===13?16:27)*lift**2;
     toe=-19*lift+3*swing;bend=(hind?-1:1)*12*lift;
     if(flying||jump)y+=oy*1000*.9;
    }else if(clip!=='idle'){
     const amp=curve(old[ids[0]],t),local=curve(old[ids[1]],t);
     const action=clip==='attack',leap=[0,9,12,16,19,22,23].includes(id)&&action;
     x=(leap?.88:action?.53:.23)*ox*1000+amp*(leap?1.7:.68);
     y=(leap?.90:action?.48:.23)*oy*1000+Math.abs(amp)*(leap?.73:.32);
     toe=local*.72-amp*.24;bend=(hind?-1:1)*Math.abs(amp)*.7;
    }
    const angles=j===0||j===frames?[0,0,0,0]:solve(p,root,pitch,x-ox*1000,y-oy*1000,toe,bend);
    ids.forEach((i,k)=>tracks[i].push([+t.toFixed(5),angles[k]]));
   }
  }
 }
}
export function ankles44(id){
 const data=spec(id);if(!data)return null;
 if(!data.baked){bake(data);data.baked=true}
 return structuredClone(data.doc);
}