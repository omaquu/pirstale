// Skeletal landmarks in scene metres. Z points forward.
export const arms=[
  {shoulder:[-.57,3.26,.11],elbow:[-1.10,2.60,.32],wrist:[-1.43,3.39,.60]},
  {shoulder:[.54,3.22,.16],elbow:[1.22,2.51,.27],wrist:[1.76,2.79,1.04]}
];
export const castingPalm=[-1.55,3.50,.68];
export const skullOffsets=[[-.49,.62,.08],[.02,.94,-.10],[.46,.54,.11]];

export function floatingSkullOffset(i,time) {
  const [x,y,z]=skullOffsets[i], spin=time*.65+i*2.1;
  return [x+.088*Math.cos(spin),y+.066*Math.sin(spin*1.7),z+.11*Math.sin(spin)];
}

export function buildAnatomy({bone,tube,ellipsoid,axes,setPart}) {
  const ivory=[0xbab39a,0xd1c9b2,0xa8a290,0xc0bca7,0xb3af99];
  const tint=(row,side=0)=>ivory[(row+side+ivory.length)%ivory.length];
  const spine=(y,bump=0)=>[.03*Math.sin((3-y)*2.9),y,-.15+.09*Math.sin((3.45-y)*2.28)+bump];
  const rotation=axes(.03,0,0);
  setPart('trunk');
  // Cervical, thoracic and lumbar vertebrae with separate dorsal processes.
  for (let i=0;i<24;i++) {
    const cervical=i<7, lumbar=i>=19;
    const y=cervical?3.72-i*.066:i<19?3.24-(i-7)*.106:2.00-(i-19)*.092;
    const p=spine(y), size=cervical?.076:lumbar?.108:.094;
    ellipsoid(p,[size,.035,size*.82],rotation,tint(i),.024);
    bone(p,spine(y-.020,-.125),.027,.023,0xaaa18c);
    for (const sign of [-1,1]) bone(p,[p[0]+sign*(size+.033),y-.012,p[2]-.040],.023,.022,0xb9b39a);
  }
  // The rib centreline runs from the vertebra along an oval and slopes toward
  // the sternum. Ribs 8–10 converge into the costal arch, 11–12 end freely.
  for (let i=0;i<12;i++) {
    const y=3.22-i*.098;
    const width=.24+.302*Math.sin((i+1)*Math.PI/15);
    const depth=.25+.11*Math.sin((i+1)*Math.PI/15);
    for (const sign of [-1,1]) {
      const start=spine(y), sweep=i<7?Math.PI-(.10+.016*i):i<10?2.70:2.17-(i-10)*.24;
      tube(t=>{
        const a=t*sweep;
        return [start[0]+sign*width*Math.sin(a),y-.16*Math.sin(a*.84)-.078*t,
          start[2]+depth*(1-Math.cos(a))*.88];
      },t=>(.036-.018*t)*(1-i*.022),.018,tint(i,sign),.62);
    }
  }
  tube(t=>[.012*Math.sin(t*5),3.18-.72*t,.325+.054*Math.sin(t*2.7)],
    t=>.064-.036*t,.021,0xcac0a4,.57);

  for (const sign of [-1,1]) {
    const side=sign<0?0:1, {shoulder,elbow,wrist}=arms[side];
    // Clavicle and triangular scapula rim.
    tube(t=>[sign*(.056+.48*t),3.25+.111*Math.sin(t*Math.PI)+.035*t,.25-.17*t],
      t=>.039-.010*t,.023,0xc4bda8,.76);
    const scapula=[[sign*.14,3.24,-.25],[sign*.50,3.26,-.19],[sign*.23,2.79,-.26]];
    for(let i=0;i<3;i++) bone(scapula[i],scapula[(i+1)%3],.038,.023,tint(i,side));
    // Iliac crest and pubic/ischial ring leave a genuine opening in the pelvis.
    const socket=[sign*.30,1.58,.08];
    tube(t=>[sign*(.07+.38*Math.sin(t*2.58)),1.64+.32*Math.sin(t*Math.PI),-.11+.18*t],
      t=>.068+.029*Math.sin(t*Math.PI),.025,tint(4,side),.84);
    tube(t=>{
      const a=t*Math.PI*2;
      return [sign*(.164+.156*Math.cos(a)),1.57+.171*Math.sin(a),.12+.056*Math.cos(a-.3)];
    },.043,.021,0xc2b89e,.78);
    bone([sign*.384,1.77,.029],socket,.083,.026,tint(3,side));
    bone([sign*.08,1.57,.14],[sign*.025,1.50,.23],.037,.023,0xc2b89e);
    const knee=[sign*.27,.98,.14+side*.09],ankle=[sign*.36,.37,-.015-side*.05];
    bone(socket,knee,.089,.023,tint(1,side));
    ellipsoid([knee[0],knee[1]+.01,knee[2]+.074],[.064,.075,.039],rotation,0xc8bfa9,.022);
    bone(knee,ankle,.062,.025,tint(3,side));
    bone([knee[0]+sign*.075,knee[1]-.061,knee[2]-.018],
      [ankle[0]+sign*.063,ankle[1]-.016,ankle[2]-.035],.034,.022,tint(2,side));
    for(let i=0;i<5;i++) {
      const x=ankle[0]+sign*(i-2)*.028;
      const tip=[x,.24,ankle[2]+.26-i*.024];
      bone(ankle,[x,.27,tip[2]-.054],.025,.022,tint(i,side));
      bone([x,.27,tip[2]-.054],tip,.017,.018,tint(i+1,side));
    }

    setPart(side?'right':'left');
    bone(shoulder,elbow,.113,.029,tint(3,side));
    // The radius and ulna run separately from the elbow to the open wrist.
    bone([elbow[0]-sign*.046,elbow[1]-.026,elbow[2]-.023],
      [wrist[0]-sign*.047,wrist[1]-.025,wrist[2]-.025],.057,.025,tint(1,side));
    bone([elbow[0]+sign*.044,elbow[1]+.016,elbow[2]+.053],
      [wrist[0]+sign*.040,wrist[1]-.010,wrist[2]+.036],.071,.025,tint(2,side));
    ellipsoid(shoulder,[.105,.107,.099],rotation,0xbdb9a4,.023);

    setPart(side?'rightHand':'leftHand');
    const casting=side===0;
    const palm=casting?castingPalm:[wrist[0]+.134,wrist[1]+.067,wrist[2]+.174];
    const toPalm=p=>[p[0]+palm[0],p[1]+palm[1],p[2]+palm[2]];
    for(let i=0;i<5;i++) {
      const thumb=i===4, spread=(i-1.5)*.122;
      const a=toPalm(casting?[thumb?.134:-.172,thumb?-.020:0,thumb?.16:spread]:
        [thumb?-.21:spread+.07,thumb?.086:.014,thumb?.04:.137-spread*.45]);
      bone(wrist,a,thumb?.056:.045,.03,tint(i,side));
      ellipsoid(a,[.049,.045,.045],rotation,0xb8b09c,.028);
      let start=a;
      for(let j=0;j<(thumb?2:3);j++) {
        const d=(1-j*.21)*(thumb?.15:.16-.014*Math.abs(i-1.3));
        const end=casting?[start[0]+(thumb?-.30:-1)*d,start[1]+d*(.36+j*.24),start[2]+d*(thumb?1.00:spread*2.6)]:
          [start[0]+(thumb?-.58:.42+spread*2.9)*d,start[1]+d*(.48+j*.39),start[2]+d*(.85-j*.35)];
        bone(start,end,.044-j*.006,.026,tint(i+j,side));
        start=end;
      }
    }
  }
}
