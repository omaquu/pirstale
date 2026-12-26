// LuuPaja 0.44 · Kuunruukki/snake42.mjs (local snapshot, Katko module paths).
// Myrkkyharja · art/8.low + art/8.high. This animal faces +Z, not +X.
// Local yaw increments are ordinary editable pose35 tracks; no extra matrix pass.
const {sin,cos,PI,abs}=Math, tau=2*PI, rad=PI/180, L=.092, wave=1.28;
const clamp=x=>Math.max(0,Math.min(1,x));
function smooth(a,b,x){const u=clamp((x-a)/(b-a));return u*u*(3-2*u)}
const rest=[8,32,63,92,115,133,150,165,180,195,210,225,237,249,261,274,287,300,313,326,339,352];
const base=[.01,-.368,-.103], joints=[base];
for(const a of rest){const [x,y,z]=joints.at(-1);joints.push([x-L*sin(a*rad),y,z-L*cos(a*rad)])}
const start=9, total=L*rest.length, k=tau/wave, bend=59;
// Release a length of the coil, rather than turning all the rings at once.
// A cross-section follows precisely the heading the section ahead had earlier.
function heading(s){
 if(s<=0)return bend*sin(-k*s);
 const j=s/L-.5,n=Math.floor(j);
 if(n<0)return rest[0]*2*s/L;
 return rest[n]+((rest[n+1]??rest[n])-rest[n])*(j-n);
}
function drive(clip,t){
 const out=clip==='uncoil', u=out?smooth(0,.22,t):1;
 const d=(out?2*t:2+t)*wave;
 const phi=t===1||t===0?0:k*d, turn=17*sin(phi)*u;
 return {d,phi,turn,u};
}
export function snakeRoot42(clip,t){
 if(clip!=='walk'&&clip!=='uncoil')return [0,0,0];
 if(clip==='uncoil'&&t===0)return [0,0,0];
 if(t===1)return snakeRoot42('walk',0);
 const {phi,turn,u}=drive(clip,t);
 // Swing the neck ahead of the travelling bend. The world supplies cruise speed;
 // only the release and the cyclic longitudinal component belong in editor space.
 const advance=clip==='walk'?1:smooth(0,.84,t);
 return [u*(-.184*cos(phi)+.007*cos(3*phi))+.183*sin(rad*turn),0,.454*advance-.041*sin(2*phi)*u];
}
export function snake42(){
 const bones=[];
 function add(name,parent,p,axis='x',limit=45,pair=-1){bones.push({name,parent,p:[...p],axis,min:-limit,max:limit,pair})}
 add('Runko',-1,[.01,-.185,.08],'y');add('Kallo',3,[0,.314,.092]);
 add('Kaulan tyvi',0,[.01,-.178,.08]);add('Niska',2,[-.012,.045,-.076]);
 add('Alaleuka',1,[0,.251,.236]);add('Kieli',4,[0,.11,.364]);
 add('Huppu · O',3,[.095,.123,-.046],'y',35,7);add('Huppu · V',3,[-.095,.123,-.046],'y',35,6);
 add('Kielen kärki',5,[0,.098,.445],'y',55);
 rest.forEach((v,i)=>add(i===rest.length-1?'Hännänpää':i>=14?'Häntä '+(i-13):'Selkä '+(i+1),i?start+i-1:0,joints[i],'y',85));
 const clip=(name,duration)=>({name,duration,tracks:{}});
 const clips={idle:clip('Lepo',3.24),uncoil:clip('Kiepistä liikkeelle',3.6),walk:clip('Matelu',1.8),attack:clip('Syövytys',1.15),return:clip('Palautus',.72),hit:clip('Osuma',.48)};
 function key(c,i,t,a){(clips[c].tracks[i]??=[]).push([+t.toFixed(5),+a.toFixed(4)||0])}
 const wind=[0,5,-12,-6,-12,15,-9,9,16],strike=[0,-14,22,10,9,-13,13,-13,-10],recoil=[0,11,-11,-6,-12,17,-8,8,19];
 for(let i=0;i<start;i++){
  const lag=i===8?.08:i===5?.04:0;
  for(const [t,a] of [[0,0],[.22+lag,wind[i]],[.41+lag,strike[i]],[.56+lag,strike[i]*.79],[.81+lag,-strike[i]*.16],[1,0]])key('attack',i,t,a);
  for(const [t,a] of [[0,0],[.18+lag,recoil[i]],[.54+lag,-recoil[i]*.28],[1,0]])key('hit',i,t,a);
  for(const [t,a] of [[0,0],[.31+lag,-strike[i]*.35],[.7+lag,strike[i]*.1],[1,0]])key('return',i,t,a);
  if(i===5||i===8){for(const [t,a] of [[0,0],[.58+lag,0],[.62+lag,-17],[.66+lag,9],[.7+lag,-14],[.76+lag,0],[1,0]])key('idle',i,t,a);continue}
  const v=[0,3,-2,1.8,-4,0,3,-3][i];
  for(const [t,a] of [[0,0],[.25,v],[.75,-v],[1,0]])key('idle',i,t,a);
 }
 for(let j=0;j<rest.length;j++)for(const c of ['idle','attack','return','hit']){
  const u=j/(rest.length-1),amp=u**5*(c==='idle'?2:5),lag=u*.19;
  for(const [t,a] of [[0,0],[.19+lag,amp],[.57+lag,-amp],[1,0]])key(c,start+j,t,a);
 }
 for(const c of ['walk','uncoil']){
  const n=c==='walk'?96:192;
  for(let f=0;f<=n;f++){
   const t=f/n,{d,phi,turn,u}=drive(c,t);
   const head=[turn,-24+3*cos(2*phi),31-6*cos(2*phi),5+3*sin(2*phi),-8+2*sin(phi),9*sin(2*phi),5*sin(phi),-5*sin(phi),15*sin(2*phi-.7)];
   head.forEach((v,i)=>key(c,i,t,i===0?v:v*u));
   let prev=turn;
   rest.forEach((a,j)=>{
    // Let the tip peel away on the outside of the rising throat.
    const peel=c==='uncoil'?29*smooth(11,19,j)*smooth(0,.075,t)*(1-smooth(.135,.28,t)):0;
    const delta=heading((j+.5)*L-d)-a-peel;
    key(c,start+j,t,delta-prev);prev=delta;
   });
  }
 }
 return {version:35,id:8,bones,paint:{},clips};
}

// The original fused stack has no surface at all between the two turns. Rewrap
// those slots (separately per LOD) on one tapered skin; never touch the face,
// tongue, hood or the top of the neck. Use measured pigment from the actual coils.
const arch=.183, arc=arch*PI/2, seam=-.185;
function neck(x,y,z){return y>=-.08 || (y>=seam && Math.hypot(x-.01,z-.06)<.24)}
const radius=s=>.104+.010*(1-smooth(-arc,.19,s))-.098*Math.pow(clamp((s-.85)/(total-.85)),2.15);
function skin(s,a){
 const r=radius(s),u=sin(a)*r,v=cos(a)*r;
 if(s<0){
  const b=-s/arch;
  return [[.01+u,seam-(arch-v)*cos(b),base[2]+(arch-v)*sin(b)],[sin(a),cos(a)*cos(b),-cos(a)*sin(b)]];
 }
 const j=Math.min(rest.length-1,Math.floor(s/L)),f=s/L-j,[x,y,z]=joints[j];
 const b=rest[j]*rad,angle=rad*(rest[j]+(f-.5)*(f<.5?rest[j]-(rest[j-1]??0):(rest[j+1]??rest[j])-rest[j]));
 return [[x-f*L*sin(b)+u*cos(angle),y+Math.min(0,r-.104)+v,z-f*L*cos(b)-u*sin(angle)],
   [sin(a)*cos(angle),cos(a),-sin(a)*sin(angle)]];
}
export function prepareSnake42(bytes){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const read=o=>view.getInt16(o,true)/32767;
 for(let block=0;block<bytes.length;block+=32768*20){
  const slots=[],gold=[],blue=[],dark=[],green=[];
  for(let o=block;o<Math.min(block+32768*20,bytes.length);o+=20){
   if(neck(read(o),read(o+2),read(o+4)))continue;
   slots.push(o);if(bytes[o+9]<96)continue;
   const [r,g,b]=bytes.subarray(o+6,o+9),rgb=[r,g,b];
   if(r>g*.96&&r>b*1.35&&r>115)gold.push(rgb);
   else if(b>r*1.11&&g>110&&b>115)blue.push(rgb);
   else if(g>r*1.24&&g>53&&g<138)green.push(rgb);
   else if(g<58)dark.push(rgb);
  }
  if(!slots.length)continue;
  // Inverse area CDF, golden-angle spiral: even coverage on the hidden belly
  // and at the tip, without relying on the neighbouring LOD's sample order.
  const area=[0],step=(total+arc+.009)/1024;
  for(let j=1;j<=1024;j++)area.push(area.at(-1)+Math.max(.034,radius(j*step-arc-.009)));
  let j=1;
  slots.forEach((o,i)=>{
   const target=(i+.5)/slots.length*area.at(-1);
   while(area[j]<target)j++;
   const s=(j-1+(target-area[j-1])/(area[j]-area[j-1]))*step-arc-.009;
   const a=i*2.39996323+(block?1.7:0),[p,n]=skin(s,a);
   const grain=(i*1.324717957)%1,th=abs(Math.atan2(sin(a),cos(a)));
   const row=th*2.7, q=s*25+.5*Math.floor(row)+.24*cos(tau*row);
   const edge=cos(tau*q)+cos(tau*row+.63);
   const trim=abs(th-1.21-.091*cos(39*s));
   const colors=trim<.12&&grain>.12?gold:edge<-.83||th>2.65?dark:th<1.04&&grain>.21?blue:green;
   const col=colors[Math.floor(grain*colors.length)]??[21,71,69];
   // Dark chevrons, turquoise lamellae and broken warm edges, all in skin space.
   const blaze=smooth(-.2,.65,cos(34*s-2.8*th));
   const value=colors===blue?.59+.46*blaze:colors===green?.6+.26*blaze:1;
   const size=Math.round(24*(12+Math.log(.0059+.0018*grain)));
   for(let h=0;h<3;h++){
    view.setInt16(o+h*2,Math.round(p[h]*32767),true);bytes[o+6+h]=Math.min(255,Math.round(col[h]*value*(h===2&&colors===blue?1.16:1)));
    bytes[o+10+h]=size;bytes[o+17+h]=Math.round(127*n[h]);
   }
   bytes[o+9]=239;bytes.set([0,0,0,127],o+13);
  });
 }
 return bytes;
}
// Linear two-joint blend around the *middle* of each link. Infer arclength
// from cross-section planes, not polar angle: the first and last links overlap
// in azimuth, and using height alone would also pull the throat into the tail.
export function snakeWeight42(x,y,z,i){
 if(y<-.182){
  if(z>base[2]&&abs(x-.01)<.139&&z<.218){
   const w=.5*clamp(1-2*(z-base[2])/L);
   return w?[start,0,w]:[0,2,1];
  }
  let best=Infinity,s=0;
  for(let j=0;j<rest.length;j++){
   const [a,,b]=joints[j],dx=x-a,dz=z-b,t=rest[j]*rad;
   const u=clamp(-(dx*sin(t)+dz*cos(t))/L);
   const dist=(dx+u*L*sin(t))**2+(dz+u*L*cos(t))**2;
   if(dist<best){
    // Use shared bisector planes at each section seam. Closest-segment
    // projection alone jumps between the inside edges of a tight bend.
    const a0=(rest[j]+(rest[j-1]??0))*.5*rad,a1=(rest[j]+(rest[j+1]??rest[j]))*.5*rad;
    const left=-(dx*sin(a0)+dz*cos(a0)),right=(x-joints[j+1][0])*sin(a1)+(z-joints[j+1][2])*cos(a1);
    best=dist;s=j+clamp(left/(left+right));
   }
  }
  if(z>=base[2]&&best>.014)return [0,2,1];
  const j=Math.floor(s+.5),b=Math.min(start+j,start+rest.length-1);
  return [b,j?b-1:0,s+.5-j];
 }
 const side=abs(x);
 if(y<-.045)return [2,0,smooth(-.18,-.086,y)];
 if(z>.203&&y>.005&&y<.265){
  if(z>.382&&y<.139&&side<.04)return z>.428?[8,5,smooth(.428,.464,z)]:[5,4,smooth(.382,.406,z)];
  if(z>.385&&y>.14)return [1,4,1]; // upper fangs
  return [4,1,smooth(.254,.19,y)*smooth(.203,.28,z)];
 }
 const hood=smooth(.098,.207,side)*smooth(.204,.04,z)*smooth(-.04,.102,y);
 if(hood>.001)return [x>0?6:7,3,hood];
 const skull=smooth(.016,.19,z)*smooth(.047,.247,y);
 return skull>0?[1,3,skull]:[3,2,smooth(-.045,.05,y)];
}