const TAU=Math.PI*2;
const UP=[0,1,0];
const identity=[[1,0,0],UP,[0,0,1]];
export function buildSeaFurniture({splat,line,ellipsoid,jitter,float},cards,rafts,buoys) {
  function surface(origin,width,length,tint) {
    const [x,y,z]=origin;
    const nx=Math.ceil(width/.041),nz=Math.ceil(length/.041);
    for (let i=0;i<nx;i++) for (let j=0;j<nz;j++) {
      splat([x+width*((i+.5+jitter()*.43)/nx-.5),y+jitter()*.008,z+length*((j+.5+jitter()*.43)/nz-.5)],
        [.031,.014,.032],tint(i,j),.98,UP);
    }
  }
  function box(x,z,w,d,y,depth,top,trim) {
    surface([x,y,z],w,d,top);
    for (const sign of [-1,1]) {
      line([x-w/2,y-depth*.55,z+sign*d/2],[x+w/2,y-depth*.55,z+sign*d/2],depth*.63,trim);
      line([x+sign*w/2,y-depth*.55,z-d/2],[x+sign*w/2,y-depth*.55,z+d/2],depth*.63,trim);
    }
  }
  for (const [x,z,yaw] of cards) {
    float(x,z,yaw,[.80,.14,.77],.002,'card');
    box(0,0,.88,1.26,.178,.105,(u,v)=>[0x1e363b,0x263e43,0x2d4648][(u+v)%3],0x293939);
    const trim=0x9ba47e,y=.193;
    for (const sign of [-1,1]) {
      line([-0.415,y,sign*.61],[.415,y,sign*.61],.024,trim);
      line([sign*.415,y,-.61],[sign*.415,y,.61],.024,trim);
      for (const end of [-1,1]) {
        ellipsoid([sign*.399,y+.012,end*.588],[.042,.022,.042],identity,0x9acfc5,.022);
      }
    }
    // The small diamond marks the middle of an empty card berth.
    const corners=[[0,y,.10],[.07,y,0],[0,y,-.10],[-.07,y,0]];
    for (let i=0;i<4;i++) line(corners[i],corners[(i+1)%4],.014,0x648888);
  }
  const woods=[0x866344,0x624933,0x765741,0x69513a,0x98744e];
  for (const [x,z,yaw] of rafts) {
    float(x,z,yaw,[.367,.22,.355],.033,'raft');
    // Five longitudinal timbers, cross planks and two rope lashings.
    for (let u=-2;u<=2;u++) {
      const x=u*.237;
      for (let v=0;v<=20;v++) for (let k=0;k<14;k++) {
        const q=k/14*TAU;
        splat([x+.124*Math.cos(q),.028+.134*Math.sin(q),(v-10)*.070],
          [.038,.037,.057],woods[(u+2+Math.floor(k/4))%5],.98,[Math.cos(q),Math.sin(q),0]);
      }
      for (const z of [-.715,.715]) {
        ellipsoid([x,.028,z],[.117,.115,.029],identity,0x96714a,.033);
        for (const r of [.06,.092]) for (let k=0;k<15;k++) {
          const q=k/15*TAU;
          splat([x+r*Math.cos(q),.028+r*Math.sin(q),z+Math.sign(z)*.026],
            [.019,.013,.012],0x664a37,.94);
        }
      }
    }
    for (let v=-3;v<=3;v++) {
      box(0,v*.176,1.25,.163,.244,.065,(u,j)=>woods[(v+5+Math.floor(u/13)+Math.floor(j/3))%5],0x63472f);
    }
    for (const z of [-.46,.46]) for (const offset of [-.024,.014]) {
      line([-.623,.255,z+offset],[.623,.255,z+offset],.026,0xb09262);
      for (const end of [-1,1]) line([end*.624,.243,z+offset],[end*.575,-.05,z+offset],.027,0x9f8052);
    }
  }
  for (const [i,[x,z]] of buoys.entries()) {
    float(x,z,0,[.47,.60,.47],-.02,'buoy');
    const tint=i?0x427e83:0xa65540;
    ellipsoid([0,.034,0],[.285,.27,.285],identity,tint,.042);
    ellipsoid([0,.128,0],[.289,.054,.289],identity,0xbfbaa4,.036);
    for (let j=0;j<4;j++) {
      const q=TAU*j/4+TAU/8,px=.111*Math.cos(q),pz=.111*Math.sin(q);
      line([px,.24,pz],[px,.61,pz],.025,0x5c5644);
    }
    const lamp=i?0xffe6a5:0xffd68c;
    ellipsoid([0,.465,0],[.110,.132,.110],identity,lamp,.028);
    ellipsoid([0,.613,0],[.158,.048,.158],identity,0x77755d,.031);
    ellipsoid([0,.638,0],[.103,.054,.103],identity,0x455356,.030);
    splat([0,.463,0],[.20,.24,.20],lamp,.27);
    splat([0,.46,0],[.39,.33,.39],lamp,.085);
  }
}

