// Post feet in the same 960 × 540 survey as town40survey, not screen pixels.
// Signed height: arm faces street. Delay staggers the lamplighter’s rounds.
// Pool offset is measured towards the road; the stalls have taller finials.
export const verge43 = [
  [ 27,425, 1.00,.31, 9], [149,413,-.90,.24, 0], [252,430, 1.02,.16, 9],
  [395,380,  .91,.04,-9,true], [525,374,-.91,.00,-9,true], [493,407,-.90,.09,-6],
  [389,453, 1.00,.14,-9], [750,428, .99,.21, 9], [823,391,-.87,.26, 6], [932,425,-1,.38, 9],
];
const {sin,abs}=Math;
export function wick43(night,delay){
  const q=Math.max(0,Math.min(1,(night-.18-delay)/.39));
  return q*q*(3-2*q);
}

// Original miniature reliefs, authored at the foot pivot. Cache each profile once;
// no per-frame paths, filters, readback or full-surface intermediate layers.
const posts=new Map();
const lights=new Map();
function stamp(x,y,w,h,paint){
  const im=document.createElement('canvas');im.width=w*4;im.height=h*4;
  const c=im.getContext('2d');c.scale(4,4);c.translate(-x,-y);
  paint(c);
  return {im,x,y,w,h};
}
function wash(c,x,y,rx,ry,rgb,strength){
  c.save();c.translate(x,y);c.scale(rx,ry);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  for(const [r,a] of [[0,1],[.24,.74],[.57,.26],[.84,.045],[1,0]])
    g.addColorStop(r,`rgba(${rgb},${a*strength})`);
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}
function plate(c,colour,d){c.fillStyle=colour;c.fill(new Path2D(d))}
const face='M8.8 -29.8 L14.5 -29.2 14 -22.6 9.5 -23.2Z',
      side='M15 -29.2 L17.2 -30 16.4 -23.6 14.5 -22.7Z';
function hardware(c,race,stall){
  const elf=race==='elf',iron=race==='iron',ash=race==='ember';
  const dark='#1e161a',brass=ash?'#cf7542':'#cf9751',sun=ash?'#ffd18e':'#ffdd9b';
  const paint=(col,d)=>plate(c,col,d);
  function bar(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
  function line(col,w,d){c.strokeStyle=col;c.lineWidth=w;c.stroke(new Path2D(d))}
  wash(c,2,0,12,3,'28,16,19',.77);wash(c,0,0,6,2,'22,12,15',.9);
  // Rough granite shoe, a tapered stave and hammered iron bands.
  paint('#281e20','M-5 0L-4 -5 -2 -7 2 -7 4 -5 5 -.8 1 1Z');
  paint('#877261','M-4.4 -.8L-3.5 -4.7 .6 -4 .6 .2Z');
  paint('#c5ac86','M-4 -4.8L-2 -6.4 2 -6.5 4 -5 .3 -3.7Z');
  paint('#514545','M.6 -3.6L3.8 -4.7 4.3 -1.2 .6 .2Z');
  const w=iron?2.45:1.9;
  bar(-w,-41,w*2,36,dark);bar(-w+.4,-40,w,34,iron?'#615555':elf?'#675233':'#744630');
  bar(-w+.48,-39,.55,32,iron?'#b8a484':'#cb9559');
  paint('#f4bf797d','M-.4 -30L0 -16 -.7 -11Z');
  for(const y of [-40,-36,-29,-10,-7]){
    bar(-w-.55,y,2*w+1.1,2.1,dark);bar(-w-.52,y+.24,2*w+.8,.65,brass);
    bar(-w+.25,y+.24,.85,.85,sun);
  }
  if(stall){
    // The pair of market standards carries its lamp upright in a brass cradle.
    paint(dark,'M-6 -26L-2 -20 2 -20 6 -26Z');
    line(brass,1,'M-6 -26L0 -21 6 -26 M-4 -21H4');
    paint(brass,'M-2 -41L0 -46 2 -41Z');
    c.translate(-15.3,-1.7);c.scale(1.2,1.2);
  }else{
    const tip=elf?'M-2.7 -39Q-2 -43 1 -45Q3 -41 0 -39Z':'M-3 -39L0 -44 3 -39Z';
    paint(dark,tip);paint(brass,'M-2 -40L0 -43 .5 -40Z');
    // Forged bracket with curled corbel and bail.
    const arm=iron?'M0 -37H14L16 -35 M1 -29L9 -37':
      'M0 -37Q12 -40 15 -37Q17 -34 14 -35 M1 -28Q3 -35 10 -38';
    line(dark,2.6,arm);line(elf?'#a69958':'#926344',.84,arm);
    line(sun,.52,'M1 -37.9Q9 -39.5 13 -38.4');
    line(dark,1.15,'M12.7 -38V-35Q10 -34 12.7 -32Q15 -34 12.7 -35');
    if(elf)paint('#758a41','M1 -31Q7 -29 8 -34Q4 -34 1 -31 M6 -38Q7 -43 12 -43Z');
    if(ash)paint('#943529','M-2 -35L-6 -23 -3 -26 -2 -19 0 -35Z');
  }
  // Two glass facets under a lipped copper hood; the same panes are lit below.
  paint(dark,'M7 -31L18.6 -31 17 -22 14 -20 9 -21Z');
  paint(elf?'#b9cfb8':'#ead09c',face);paint('#94725a',side);
  paint('#fff1cd','M9 -29.5L12 -29 9.6 -25Z');
  paint(dark,iron?'M6 -30V-32H8V-34H16V-32H20V-30Z':
    'M5.5 -30Q10 -32 12.7 -35Q16 -31 20 -30L14 -28.8Z');
  paint(elf?'#508976':ash?'#b54b28':iron?'#856d64':'#a35a33','M7 -31L12.6 -34 14 -30Z');
  line(brass,.85,'M6 -30.5L14 -29.6 19.5 -30.6 M8.7 -22L14 -21.4 17.4 -22.5');
  line(sun,.55,'M7 -31L13 -30.3 M9 -22.6L12 -22.2');
  line('#402d27',.58,'M12 -29.6L12 -22.6');
  paint(dark,'M10 -21L13 -18 15 -21Z');bar(12,-20.3,1.3,1.3,brass);
}
function spill(c,drop,stall){
  // The down-light reaches past the curb; give the paving broken flecks
  // rather than clipping the reflection to an opaque patch of orange.
  c.save();c.translate(stall?6:15,drop);
  wash(c,0,0,56,19,'255,103,16',.48);
  wash(c,0,0,34,11,'255,158,36',.46);
  wash(c,0,1.5,14,9,'255,201,87',.24);
  // Thin, staggered joints catch more of the amber core than dry sand.
  for(let i=1;i<=88;i++){
    const x=sin(57*i)*sin(i)*33,y=sin(11*i)*10;
    c.fillStyle=`rgba(255,218,122,${.48*(1-abs(x)/33)*(1-abs(y)/11)})`;
    c.beginPath();c.ellipse(x,y,1.6+1.24*sin(34*i),.32+.14*sin(i),-.06,0,Math.PI*2);c.fill();
  }
  c.restore();
  if(stall){c.translate(-15.3,-1.7);c.scale(1.2,1.2)}
  else plate(c,'#ff993d88','M1 -33L2 -33 2 -8 1 -6Z');
  wash(c,12.7,-26,37,32,'255,104,14',.52);
  wash(c,12.7,-26,21,19,'255,138,21',.47);
  wash(c,12.7,-26,10,11,'255,185,56',.82);
  plate(c,'#ffda65',face);plate(c,'#ff9e22',side);
  wash(c,11.8,-25.5,3.4,5.1,'255,253,202',1);
}
function stamps(race){
  if(!posts.has(race)){
    const pair=[false,true].map(stall=>stamp(-14,-48,36,52,b=>hardware(b,race,stall)));
    posts.set(race,pair);
  }
  return posts.get(race);
}
function glowTile(drop,stall){
  const key=stall?'market':drop;
  if(!lights.has(key))lights.set(key,stamp(-52,-74,126,108,c=>spill(c,drop,stall)));
  return lights.get(key);
}
// Hardware goes under the existing sun/blue-hour grade. The emissive pass
// follows it. Keep the fixtures upright even on an ultrawide town surface.
export function lamps43(c,boxes,race,t,night,emit){
  const market=boxes.market40;
  if(!market || (emit && night<=.18))return;
  const pair=emit?null:stamps(race);
  const sx=market.w/182,sy=market.h/59,ox=market.x-369*sx;
  c.save();
  if(emit)c.globalCompositeOperation='lighter';
  for(const [x,y,size,delay,drop,stall] of verge43){
    const u=ox+sx*x,v=sy*y,k=abs(size)*sy;
    if(u+74*k<0||u-74*k>c.canvas.width)continue;
    if(emit){
      const power=wick43(night,delay);
      if(!power)continue;
      const a=t*(3.25+delay)+x;
      c.globalAlpha=power*(.924+.043*sin(a)+.022*sin(2.31*a+y)+.011*sin(5.33*a));
    }
    const tile=emit?glowTile(drop,stall):pair[stall?1:0];
    c.setTransform(size*sy,0,0,k,u,v);
    c.drawImage(tile.im,tile.x,tile.y,tile.w,tile.h);
  }
  c.restore();
}
