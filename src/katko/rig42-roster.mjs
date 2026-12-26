// LuuPaja 0.44 · Kuunruukki/roster41.mjs (local snapshot, Katko module paths).
// IDOL bind coordinates in thousandths. Each low/high pair is one point cloud.
// Keep the artist's skewed feet, folded membranes and non-X-facing models in bind space.
const smooth=(a,b,x)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u)};
const mix=(i,w,j=0)=>[i,j,w];
// A joint fades from the trunk into its proximal segment before bending the tip.
function chain(i,w,v,parent=0){return w<.999?mix(i,w,parent):mix(i+1,v,i)}
// Skill, duration, contact, head anticipation/release, body pitch, reach, lift, stride, recoil.
const actions={
 0:['Raatelu',.92,.30,11,-16,-4,115,31,23,9],
 2:['Kivikylki',1.18,.36,-18,12,4,43,9,13,4],
 4:['Sirpaleisku',.98,.38,6,-8,-2,53,6,16,6],
 5:['Auringonpalo',1.16,.39,-9,21,5,39,45,17,8],
 6:['Häntäloitsu',1,.32,-8,12,3,18,16,20,10],
 7:['Metsäkilpi',1.3,.36,9,-14,-2,10,5,10,3],
 8:['Syövytys',1.15,.41,-16,11,0,0,0,8,7],
 9:['Syöksy',.86,.39,10,-16,-9,142,38,19,9],
 10:['Jäämurska',1.55,.48,15,-18,-5,75,31,14,5],
 11:['Lämmin tuuli',1.34,.33,-14,16,6,34,80,17,8],
 12:['Sirppiloikka',1.04,.47,8,-11,-6,154,97,21,10],
 13:['Neulasade',1.22,.39,7,-9,-3,21,10,15,6],
 14:['Kilpimuuri',1.28,.45,10,-16,-3,57,13,11,4],
 15:['Ukkossyöksy',.93,.48,14,-12,-15,163,26,23,10],
 16:['Kastehelmi',1.18,.42,-12,16,7,50,106,21,11],
 17:['Punapihdit',.95,.43,-10,9,4,72,18,18,6],
 18:['Jokikeihäs',1.1,.42,12,-18,-3,48,21,19,7],
 19:['Varjoaskel',.83,.52,-8,6,-3,171,47,24,11],
 20:['Kivikehä',1.32,.49,9,-18,-4,34,18,12,5],
 21:['Unipöly',1.42,.43,11,-14,3,14,77,22,12],
 22:['Routamurto',1.09,.46,13,-21,-5,126,37,18,7],
 23:['Mustan auringon henkäys',1.92,.42,16,-14,-4,49,51,14,5]
};
const flying=id=>[9,11,15,21,23].includes(id);
const twice=id=>[0,13,17,21].includes(id);
function build(id){
 if(!Number.isInteger(id)||!actions[id])throw RangeError('Tuntematon luusto');
 const [name,duration,contact,wind,strike,pitch,,,stride,recoil]=actions[id];
 const bones=[],clip=(name,duration)=>({name,duration,tracks:{}});
 const clips={idle:clip('Lepo',2.4+recoil*.08),walk:clip(flying(id)?'Lento':id===8?'Luikerrus':id===16?'Loikka':'Käynti',15/stride),
  attack:clip(name,duration),return:clip('Palautus',.58),hit:clip('Osuma',.48)};
 const keys=(...pairs)=>pairs.map(([t,a])=>[+t.toFixed(4),+a.toFixed(3)||0]);
 function add(name,parent,p,axis,idle,step,prep,impact,hit,lag=0,beats=1){
  const i=bones.length,limit=Math.max(30,Math.abs(prep),Math.abs(impact),Math.abs(step),Math.abs(hit))+10;
  bones.push({name,parent,p:p.map(x=>x/1000),axis,min:-limit,max:limit,pair:-1});
  const cycle=(a,n)=>keys([0,0],...Array.from({length:2*n},(_,k)=>[(k+.5)/(2*n)+lag*.55,k%2?-a:a]),[1,0]);
  clips.idle.tracks[i]=cycle(idle,1);
  clips.walk.tracks[i]=cycle(step,beats);
  const t=contact+lag;
  clips.attack.tracks[i]=keys([0,0],[contact*.56+lag,prep],[t,impact],
   ...(twice(id)?[[t+.11,prep*.75],[t+.23,impact*.95]]:[[t+.15,impact*(id===23||id===7?.96:.63)]]),
   [.84+lag,impact*.14],[1,0]);
  clips.hit.tracks[i]=keys([0,0],[.18+lag,hit],[.52+lag,-hit*.29],[1,0]);
  clips.return.tracks[i]=keys([0,0],[.26+lag,-impact*.33],[.68+lag,impact*.09],[1,0]);
  return i;
 }
 function pair(make){
  const i=bones.length;make(1,' · O');const j=bones.length;make(-1,' · V');
  for(let k=0;k<j-i;k++){bones[i+k].pair=j+k;bones[j+k].pair=i+k}
  return positive=>positive?i:j;
 }
 function core(head,root=[0,0,0],axis='z',title='Kallo'){
  add('Runko',-1,root,axis,flying(id)?1.5:0,flying(id)?4:id===8?0:1.2,-pitch*.85,pitch,id===8?0:recoil*.48,0,2);
  add(title,0,head,axis,3.2,flying(id)?-5:3.4,wind,strike,recoil,.025,2);
 }
 function wings(p,q,amplitude,axis='x'){
  return pair((s,label)=>{
   const sign=axis==='z'?1:s;
   const shoulder=add('Siipi'+label,0,[p[0],p[1],p[2]*s],axis,2*sign,amplitude*sign,-amplitude*sign,amplitude*sign,-12*sign,0,2);
   add('Käsisulat'+label,shoulder,[q[0],q[1],q[2]*s],axis,1.3*sign,amplitude*.52*sign,-amplitude*.45*sign,amplitude*.48*sign,-7*sign,.065,2);
  });
 }
 let weight;
 if(quads[id]){
  const [head,front,back,feet,cut,knee,tail]=quads[id];
  core([...head,0],[(front[0]+back[0])/2,front[1],0]);
  const leap=[9,12,16,19,22].includes(id),heavy=[2,7,10,14,20].includes(id);
  const legs=pair((s,label)=>{
   for(const [k,[x,y,z]] of [front,back].entries()){
    const [fx,fz]=feet[(s>0?0:2)+k],phase=(id===16?1:s)*(k?-1:1);
    const reach=k?(leap?-17:-5):leap?26:heavy?8:id===0?17*s:11;
    const leg=add((k?'Takajalka':'Etujalka')+label,0,[x,y,s*z],'z',0,stride*phase,-reach*.6,reach,-phase*recoil*.6,k?.055:0);
    add((k?'Kinner':'Ranne')+label,leg,[(x+fx)/2,knee,fz],'z',0,-stride*.62*phase,reach*.57,-reach*.55,phase*recoil*.4,k?.085:.04);
   }
  });
  let base,accent;
  if(tail){
   const [x,y,tx,ty]=tail,magic=id===6,axis=magic||id===20?'z':'y';
   base=add(magic?'Häntäviuhka':'Häntä',0,[x,y,0],axis,magic?9:5,8,magic?23:10,magic?-30:-12,-8,.035);
   add('Hännänpää',base,[tx,ty,0],axis,6,11,magic?15:8,magic?-21:-13,12,.09);
  }
  if(id===10||id===14)accent=add(id===10?'Kideharja':'Selkäpanssari',0,[0,44,0],'z',1.8,2,-5,6,-3,.03);
  if(id===16)accent=pair((s,l)=>add('Korva'+l,1,[333,139,s*71],'x',s*6,s*14,s*17,-s*20,s*24,.07));
  if(id===13)accent=add('Neulasviuhka',0,[90,-99,0],'z',2,3,13,-15,8,.045);
  if(id===7)accent=add('Sammalkilpi',0,[-90,-65,0],'z',1,2,-5,7,3);
  if(id===9||id===5)accent=wings(id===9?[236,105,82]:[142,35,60],[-62,55,60],id===9?26:16,id===9?'y':'z');
  weight=(x,y,z)=>{
   const d=Math.abs(z),[hx,hy]=head;
   if((id===10||id===14)&&y>51&&x<hx)return mix(accent,smooth(51,155,y)*smooth(hx,hx-118,x));
   if(id===16&&y>132&&x>30)return mix(accent(z>0),smooth(132,193,y)*smooth(8,51,d),1);
   if(id===13&&x<340&&y>-195)return mix(accent,smooth(-192,-13,y-x*.23)*smooth(340,198,x));
   if(id===7&&y>-94&&x<298)return mix(accent,smooth(-94,20,y)*smooth(298,189,x));
   if((id===9||id===5)&&x<hx&&y>0){
    const offset=id===5?z-6:z;
    const w=smooth(0,id===5?31:50,y)*smooth(hx,hx-98,x)*smooth(0,id===5?9:98,Math.abs(offset));
    if(w>.01)return chain(accent(offset>0),w,smooth(104,-124,x));
   }
   if(tail){
    const [bx,by,tx]=tail;
    let w=smooth(bx+28,bx-60,x),v=smooth(tx+68,tx-68,x);
    if(id===19||id===22)w*=Math.max(smooth(-148,-21,y),smooth(-287,-359,x));
    if(id===20){w=Math.max(w,smooth(-217,-267,y)*smooth(-41,-124,x));v=smooth(-89,-239,y)}
    else if(id===5){w*=smooth(82,9,y);v=smooth(-68,-152,y)}
    else if(id===6)w=Math.max(w,smooth(76,120,y)*smooth(46,-26,x));
    else if(id===2)w*=smooth(-43,61,y)*smooth(130,53,d);
    else if(id===16)w*=smooth(-139,-35,y);
    else if(id!==9)w*=Math.max(smooth(by-123,by-34,y),smooth(bx-52,bx-115,x));
    if(w>.01)return chain(base,w,v);
   }
   const h=id===14?Math.max(smooth(246,342,x),smooth(73,202,y)*smooth(40,235,x)):
    smooth(hx-51,hx+47,x+.36*(y-hy))*smooth(hy-154,hy-70,y);
   if(h>.01)return mix(1,h);
   if(y<cut){
    // Use the nearest sloping leg, not the sign of Z: some feet cross the midline.
    let best=Infinity,index=0;
    const u=smooth(cut,knee-55,y);
    for(let n=0;n<4;n++){
     const [ax,,az]=n%2?back:front,[fx,fz]=feet[n];
     const r=(x-ax*(1-u)-fx*u)**2+(z-(n<2?az:-az)*(1-u)-fz*u)**2;
     if(r<best){best=r;index=legs(n<2)+2*(n%2)}
    }
    return chain(index,smooth(cut,knee+19,y),smooth(knee+19,knee-48,y));
   }
   return mix(0,1);
  };
 }
 else if(id===8){
  // Cobra faces +Z. Positive X rotation advances the neck while lowering the chin.
  core([0,317,100],[0,-190,95],'x');
  const neck=add('Kaula',0,[0,-147,92],'x',2,5,-11,15,-9);
  bones[1].parent=neck;
  const jaw=add('Alaleuka',1,[0,272,206],'x',-4,-6,-19,7,-13,.045);
  const tongue=add('Kieli',jaw,[0,116,350],'x',7,9,-14,15,-6,.085);
  const hood=pair((s,l)=>add('Huppu'+l,neck,[s*93,123,-46],'y',s*3,s*6,-s*10,s*13,s*9,.045));
  weight=(x,y,z)=>{
   if(y< -55)return mix(neck,smooth(-191,-55,y)*Math.max(smooth(-113,-55,y),smooth(301,124,Math.abs(z))*smooth(254,102,Math.abs(x))));
   if(z>208&&y<265&&y>5){
    if(z>386&&y<142&&Math.abs(x)<40)return mix(tongue,smooth(386,431,z),jaw);
    return mix(jaw,smooth(264,181,y)*smooth(205,280,z),1);
   }
   const w=smooth(98,207,Math.abs(x))*smooth(204,40,z)*smooth(-80,102,y);
   return w>.01?mix(hood(x>0),w,neck):mix(1,smooth(16,190,z)*smooth(47,247,y),neck);
  };
 }else if(id===21){
  // The moth is face-on: X spans the wings, Y runs along its abdomen.
  core([0,101,36],[0,30,30],'x');
  const wing=pair((s,l)=>{
   add('Etusiipi'+l,0,[s*45,73,30],'y',s*9,s*39,-s*34,s*46,s*19,0,3);
   add('Takasiipi'+l,0,[s*37,-28,30],'y',s*7,s*31,-s*27,s*36,s*13,.035,3);
   add('Tuntosarvi'+l,1,[s*22,169,72],'z',s*5,s*7,s*11,-s*16,s*13,.06);
  });
  weight=(x,y,z)=>{
   const d=Math.abs(x),i=wing(x>0);
   if(y>145&&z>52&&d<180)return mix(i+2,smooth(146,205,y),1);
   const w=smooth(22,79,d);
   if(w<.01)return mix(1,smooth(40,130,y));
   return w<1?mix(i+(y<0?1:0),w):mix(i,smooth(-35,26,y),i+1);
  };
 }else if(id===4||id===17){
  const sc=id===4;
  core(sc?[82,-69,-25]:[49,45,13],sc?[-91,-78,-119]:[0,26,12]);
  const claws=pair((s,l)=>{
   const p=sc?(s>0?[159,-62,129]:[114,-83,-137]):[115,76,s*77];
   const hand=add('Pihti'+l,1,p,'y',s*4,s*6,-s*17,s*22,s*13,.02);
   add('Pihdin kärki'+l,hand,sc?(s>0?[260,-58,367]:[197,-77,-208]):[268,162,s*193],'y',s*3,s*4,-s*12,s*17,s*9,.056);
   for(let k=0;k<(sc?4:3);k++)add('Jalka '+(k+1)+l,0,[96-k*103,-28,s*99+(sc?-84:0)],'y',0,s*(k%2?1:-1)*stride,s*4,-s*8,s*8,.02*k);
  });
  let sting;
  if(sc){
   sting=add('Pyrstö',0,[-287,-63,-215],'z',3,5,12,-16,11);
   add('Myrkkypiikki',sting,[-177,113,-198],'z',4,8,17,-23,10,.045);
  }
  weight=(x,y,z)=>{
   if(sc&&(y>0||x< -284&&z> -343))return chain(sting,Math.max(smooth(-10,54,y),smooth(-262,-355,x)),smooth(-255,-114,x));
   const side=sc?z+83-.43*x:z-13,d=Math.abs(side),i=claws(side>0);
   if(!sc&&x>95&&y>32)return chain(i,smooth(92,185,x),smooth(226,335,x),1);
   if(sc&&(z>287&&x>200||x>99&&z< -104&&z> -295||z>94&&x>100))return chain(i,smooth(94,159,x),smooth(199,267,x),1);
   if(d>87&&(sc||y<63)){
    const n=sc?Math.max(0,Math.min(3,Math.round((127-x)/100))):x>72?0:x> -164?1:2;
    return mix(i+2+n,smooth(87,sc?167:140,d));
   }
   return mix(1,smooth(sc?8:0,sc?151:96,x));
  };
 }else if(id===23){
  core([244,91,0],[0,-68,0]);
  const neck=add('Kaula',0,[201,-65,0],'z',1.8,3,12,-16,8);
  bones[1].parent=neck;
  const jaw=add('Alaleuka',1,[334,156,0],'z',1,3,7,-21,-8,.06);
  const wings=pair((s,l)=>{
   const wing=add('Siipikaari'+l,0,[78,-8,s*97],'x',s*3,s*26,-s*16,s*28,s*10,0,2);
   add('Lentokalvo'+l,wing,[-37,177,s*155],'x',s*2,s*12,-s*6,s*17,s*6,.051,2);
  });
  const tail=add('Häntä',0,[-96,-80,0],'y',3,4,8,-9,-5);
  add('Hännänpää',tail,[-418,-269,175],'y',5,9,7,-12,7,.07);
  const legs=pair((s,l)=>{
   const a=add('Takajalka'+l,0,[s>0?-124:0,-109,s*78],'z',0,s*13,-10,19,s*7);
   add('Takakynnet'+l,a,[s>0?-206:-27,-231,s*100],'z',0,-s*9,8,-13,-s*5,.03);
   const f=add('Etujalka'+l,0,[157,-96,s*100],'z',0,-s*12,-16,17,-s*9);
   add('Etukynnet'+l,f,[215,-233,s*207],'z',0,s*9,12,-18,s*7,.04);
  });
  weight=(x,y,z)=>{
   if(y> -21&&x<139&&Math.abs(z)>55)return chain(wings(z>0),smooth(-21,45,y)*smooth(55,97,Math.abs(z)),smooth(77,226,y));
   if(x>135&&y> -111){
    if(x>307&&y<136&&y>52)return mix(jaw,smooth(136,114,y)*smooth(307,385,x),1);
    return chainHead(neck,smooth(-111,19,y),smooth(38,148,y));
   }
   if(z>230&&x<0)return mix(tail+1,1,tail);
   if(x< -294||x< -145&&y> -172)return chain(tail,smooth(-145,-286,x),smooth(88,290,z));
   if(y< -98)return chain(legs(z>0)+(x>92?2:0),smooth(-98,-185,y),smooth(-185,-273,y));
   return mix(0,1);
  };
 }else if(id===11){
  core([262,226,0],[125,50,0]);
  const wing=pair((s,l)=>{
   const a=add('Siipi'+l,0,[187,166,s*72],'y',s*3,s*32,-s*19,s*35,s*14,0,2);
   add('Käsisulat'+l,a,[20,38,s*121],'z',1.2,17,-7,14,9,.044,2);
  });
  const tail=add('Pyrstö',0,[38,-37,0],'z',3,7,10,-10,7,.03);
  add('Pyrstösulat',tail,[-231,-213,24],'y',5,9,10,-15,11,.073);
  const leg=pair((s,l)=>{
   const a=add('Koipi'+l,0,[162,-77,s*53],'z',0,11*s,-9,12,s*4);
   add('Kynnet'+l,a,[211+s*31,-170,s*51],'z',0,-8*s,6,-15,-s*5,.04);
  });
  weight=(x,y,z)=>{
   if(y>212)return mix(1,smooth(212,302,y));
   if(y< -65&&y> -240&&x>116)return chain(leg(z>0),smooth(-65,-137,y),smooth(-137,-197,y));
   if(y< -114||x< -97&&y<8)return chain(tail,Math.max(smooth(-114,-188,y),smooth(-97,-199,x)),smooth(-190,-324,y));
   const influence=Math.max(smooth(75,-93,x),smooth(54,116,Math.abs(z)))*smooth(240,155,x)*smooth(209,153,y);
   return chain(wing(z>0),influence,smooth(65,-118,x));
  };
 }else{
  const heron=id===18,hawk=id===15;
  core(heron?[62,284,0]:hawk?[278,-45,0]:[337,102,0]);
  const wing=hawk?wings([152,-53,93],[121,177,315],37):heron?wings([-52,71,44],[-262,-26,49],12,'z'):wings([229,59,46],[-52,28,52],28,'z');
  const tail=add('Pyrstö',0,heron?[-267,3,0]:hawk?[-51,-184,0]:[-89,7,0],'z',4,8,13,-17,9,.035);
  add('Pyrstösulat',tail,heron?[-398,-94,0]:hawk?[-272,-293,0]:[-344,-54,0],'z',5,9,11,-14,12,.08);
  if(heron){
   const neck=add('Kaula',0,[36,62,0],'z',2,4,12,-21,10);bones[1].parent=neck;
   const leg=pair((s,l)=>{
    const a=add('Koipi'+l,0,[-165,-32,s*31],'z',0,s*stride,4,-5,s*5);
    add('Kinner'+l,a,[-183,-163,s*38],'z',0,-s*12,-6,9,-s*7,.04);
   });
   weight=(x,y,z)=>{
    if(y>226||x> -43&&y>65)return chainHead(neck,Math.max(smooth(165,237,y),smooth(65,174,y)*smooth(-43,41,x)),Math.max(smooth(220,306,y),smooth(125,215,x)));
    if(y< -48&&x> -304)return chain(leg(z>0),smooth(-48,-124,y),smooth(-130,-202,y));
    if(x< -295&&y< -55)return chain(tail,smooth(-55,-125,y),smooth(-122,-216,y));
    return chain(wing(z>0),smooth(2,38,Math.abs(z))*smooth(46,-147,x),smooth(-211,-337,x));
   };
  }else if(hawk)weight=(x,y,z)=>{
   if(x>216&&y<44)return mix(1,smooth(216,335,x));
   if(y< -133&&x<48)return chain(tail,smooth(48,-94,x),smooth(-192,-346,x));
   return chain(wing(z>0),smooth(58,173,Math.abs(z)),smooth(229,391,Math.abs(z)));
  };
  else weight=(x,y,z)=>{
   if(x>262&&y>20||y>112&&x>239)return mix(1,smooth(38,121,y)*smooth(239,337,x));
   if(x< -184||y<0&&x<87)return chain(tail,Math.max(smooth(-91,-222,x),smooth(0,-72,y)),smooth(-29,-106,y));
   const seam=.14*x-11;
   return chain(wing(z>seam),smooth(0,13,Math.abs(z-seam))*smooth(297,146,x)*smooth(-20,28,y),smooth(117,-97,x));
  };
 }
 // These models are folded at rest. Rotate out from the body, never through it.
 if([9,11,23].includes(id))for(const [i,b] of bones.entries()){
  if(!b.name.startsWith('Siipi')&&!b.name.startsWith('Lentokalvo')&&!b.name.startsWith('Käsisulat'))continue;
  const side=Math.sign(b.p[2])||1;
  if(b.axis==='y'||b.axis==='x'){
   const limit=b.name.startsWith('Siipi')?(id===23?38:42):14;
   b.min=-60;b.max=60;
   for(const [key,c] of Object.entries(clips)){
    const gain=key==='walk'?limit:key==='attack'?limit*.84:key==='idle'?4:9;
    c.tracks[i]=c.tracks[i].map(([t,q])=>[t,+(side*gain*(q*side>0?1:q===0?0:.14)).toFixed(3)||0]);
   }
  }
 }
 return {doc:{version:35,id,bones,paint:{},clips},weight};
}
function chainHead(neck,w,v){return w<.999?mix(neck,w):mix(1,v,neck)}

// Side and dorsal landmarks. Skull XY, shoulder/hip XYZ, four paw XZ centres
// (right fore/hind then left fore/hind), limb fade, carpus Y, optional tail XY + bend XY.
const quads={
 0:[[341,72],[230,7,60],[-68,9,74],[[270,61],[-116,86],[270,-61],[-118,-87]],18,-99,[-141,58,-327,93]],
 2:[[330,15],[154,-58,134],[-288,-47,131],[[183,140],[-319,132],[168,-139],[-316,-138]],-73,-183,[-355,112,-433,23]],
 5:[[227,48],[164,-31,65],[1,-28,76],[[237,67],[-26,97],[243,-56],[-25,-88]],-22,-121,[-68,-25,-197,-125]],
 6:[[328,76],[207,2,49],[-55,13,72],[[243,52],[-102,79],[245,-52],[-104,-81]],14,-94,[-127,36,-306,53]],
 7:[[288,8],[173,-38,164],[-178,-39,188],[[245,214],[-146,288],[246,-211],[-155,-281]],-22,-138],
 9:[[335,119],[293,0,65],[36,0,82],[[365,75],[-18,107],[365,-75],[-12,-114]],-18,-97,[-116,-18,-326,-22]],
 10:[[317,33],[73,-35,124],[-338,-27,126],[[159,135],[-345,121],[153,-136],[-341,-130]],-12,-177],
 12:[[314,78],[248,-4,52],[-131,18,70],[[437,51],[-284,92],[282,-57],[-12,-92]],-19,-150,[-275,36,-387,18]],
 13:[[343,-116],[235,-166,64],[-97,-180,58],[[202,108],[-183,-4],[360,38],[-43,-90]],-182,-267],
 14:[[271,44],[121,-39,114],[-308,-48,118],[[224,30],[-344,158],[-58,-141],[-313,-85]],-65,-193],
 16:[[300,64],[198,-89,79],[-151,-81,92],[[361,110],[-427,129],[418,-84],[-418,-65]],-98,-215,[-266,-60,-337,-49]],
 19:[[345,51],[231,0,47],[-103,12,53],[[446,50],[-229,50],[177,-51],[25,-57]],-9,-125,[-247,4,-390,-109]],
 20:[[322,38],[258,-23,98],[-44,-61,86],[[419,14],[1,18],[162,-95],[-62,-39]],-42,-162,[-278,-43,-391,-166]],
 22:[[338,52],[203,0,90],[-144,12,101],[[420,86],[-262,109],[157,-110],[-107,-119]],-12,-141,[-265,60,-404,-75]]
};
const cache=new Map();
function spec(id){if(!cache.has(id))cache.set(id,build(id));return cache.get(id)}
export function roster41(id){return structuredClone(spec(id).doc)}
export function rosterWeight41(id,x,y,z){return spec(id).weight(x*1000,y*1000,z*1000)}
export function rosterRoot41(id,clip,t){
 const action=actions[id];if(!action||t<=0||t>=1)return [0,0,0];
 const [,,contact,,,,reach,height,,recoil]=action;
 const pulse=(a,b,c)=>smooth(a,b,t)*(1-smooth(b,c,t));
 const fly=flying(id),wave=Math.sin(2*Math.PI*t);
 if(clip==='walk'){
  if(id===8)return [.008*wave,0,0];
  return [0,(fly?.065:id===16?.058:.011)*wave*wave,0];
 }
 if(clip==='idle')return [0,fly?.013*wave:0,0];
 if(clip==='attack'){
  const load=pulse(0,contact*.54,contact);
  const drive=twice(id)?pulse(contact*.57,contact,contact+.22)+pulse(contact+.06,contact+.23,1):pulse(contact*.55,contact,1);
  const lift=pulse(contact*.22,contact*.85,1);
  return [(reach*drive-20*load*(id===8?0:1))/1000,height*lift/1000,id===19?.046*wave:0];
 }
 if(clip==='hit')return [-.005*recoil*pulse(0,.17,1),.01*pulse(0,.25,.86),0];
 if(clip==='return')return [-.00019*reach*pulse(0,.28,1),.00022*height*pulse(0,.43,1),0];
 return [0,0,0];
}