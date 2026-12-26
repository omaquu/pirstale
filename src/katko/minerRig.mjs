import {art,surface} from './relief.mjs';

// Sama LuuStudio-hahmo kuin kadulla (crew.py). Kävely ja paluu käyttävät
// profiilin kahdeksaa askelta. Hakkuuasennot kootaan saman hahmon luista.
export const W=192,H=144;
export const kinds=[['ore','#ef783a','#ffdca1'],['shards','#42cbd9','#bcfff1']];
const ink='#160f19', gold='#ecaa43';
let sheet;

function polygon(c,fill,...p){
  c.beginPath();c.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
  c.closePath();c.fillStyle=fill;c.fill();
}
function block(c,color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h)}
function pick(c,x,y,angle){
  c.save();c.translate(x,y);c.rotate(angle);
  block(c,ink,-15,-4,62,8);block(c,'#804027',-14,-2,56,4);
  block(c,'#ffc875',-14,-2,56,1);block(c,gold,31,-3,6,6);
  polygon(c,ink,33,-25,44,-18,50,-6,50,6,44,18,33,25,39,9,39,-9);
  polygon(c,'#617285',36,-21,44,-14,48,-5,48,5,44,14,36,21,41,9,41,-9);
  polygon(c,'#e1f3f5',36,-21,44,-15,49,-6,49,6,44,15,36,21,45,9,45,-9);
  block(c,ink,38,-6,10,12);block(c,gold,39,-4,8,8);block(c,'#773926',41,-2,4,4);
  c.restore();
}
function basket(c,ore,shine){
  polygon(c,ink,-39,-18,-34,-30,-24,-23,-20,-34,-10,-29,-7,-13,-13,15,-36,12);
  polygon(c,ore,-37,-16,-33,-27,-25,-21,-19,-31,-12,-29,-10,-14);
  polygon(c,shine,-34,-26,-29,-23,-33,-19,-37,-18);
  polygon(c,shine,-25,-21,-19,-31,-15,-29,-20,-22,-19,-17);
  polygon(c,'#9b5736',-37,-15,-9,-14,-13,12,-33,10);
  for(let i=0;i<4;i++)block(c,'#613426',-33+6*i,-13,3,23);
  for(let y of [-15,4]){
    block(c,ink,-38,y,28,6);block(c,'#c08c4d',-37,y,26,2);block(c,gold,-33,y+1,3,3);
  }
}
function travel(c,j,loaded,ore,shine){
  // Sido kantamus hartiaan, älä jalan heilahdukseen.
  const bob=[0,1,3,0,0,1,3,0][j];
  pick(c,88,87+bob,-2.16);
  c.drawImage(art.crew,j*96,224,96,112,48,33+[0,2,5,1,0,2,5,1][j],96,112);
  if(loaded){c.save();c.translate(96,83+bob);basket(c,ore,shine);c.restore()}
}
// Etukuvan olkavarsi ja rannesuoja. Kyynärpää taipuu kohti maata,
// molemmat kämmenet seuraavat saman jäykän varren otteita.
function arm(c,x,y,u,v,far){
  const a=Math.atan2(v-y,u-x),len=Math.hypot(u-x,v-y);
  const bend=Math.sqrt(Math.max(0,16*16-len*len/4))*(far?-.6:1);
  const ex=(x+u)/2-Math.sin(a)*bend,ey=(y+v)/2+Math.cos(a)*bend;
  function part(x1,y1,x2,y2,top,h){
    c.save();c.translate(x1,y1);c.rotate(Math.atan2(y2-y1,x2-x1)-Math.PI/2);
    c.drawImage(art.crew,24,top,11,h,-5,-3,11,Math.hypot(x2-x1,y2-y1)+6);
    c.restore();
  }
  part(x,y,ex,ey,33,16);part(ex,ey,u,v,48,20);
}
function strike(c,j,ore,shine){
  // Hidas nosto, lyhyt kiihdytys, terän pysähdys ja palautus.
  const swing=[.64,.52,.36,.19,.07,0,0,.06,.24,.63,1,1,.96,.93,.87,.77][j];
  const lean=-.15+.81*swing, angle=-1.64+1.93*swing;
  const x=96,y=103+3*swing;
  const sx=x+26*Math.sin(lean),sy=y-26*Math.cos(lean);
  const gx=sx+20*Math.cos(angle*.73+.29),gy=sy+20*Math.sin(angle*.73+.29);
  const dx=6*Math.cos(angle),dy=6*Math.sin(angle);
  // Saappaat jäävät paikoilleen myös painon siirtyessä eteen.
  for(const s of [-1,1]){
    c.save();c.translate(x+s*12,139);c.rotate(-s*.22);
    c.drawImage(art.crew,35,79,14,27,-7,-37,14,37);c.restore();
  }
  arm(c,sx+3,sy-2,gx+dx,gy+dy,true);
  c.save();c.translate(x,y);c.rotate(lean);
  c.drawImage(art.crew,35,38,26,42,-13,-27,26,42);
  c.translate(0,-29);c.rotate(-lean*.48);
  c.drawImage(art.crew,26,234,35,33,-17,-30,35,33);
  c.restore();
  pick(c,gx,gy,angle);
  arm(c,sx-4,sy+2,gx-dx,gy-dy,false);
  if(j>=10 && j<=13){
    const t=j-10;
    for(let i=0;i<6;i++){
      const x=gx+37-(i-2)*(t+1)*2,y=gy+29-(i%3+2)*(t+1)*3+t*t;
      block(c,i%2?shine:ore,x,y,5-t,5-t);
    }
  }
}
export function minerSheet(){
  if(sheet)return sheet;
  const atlas=surface(W*8,H*8),c=atlas.getContext('2d');c.imageSmoothingEnabled=false;
  for(const [row,[,ore,shine]] of kinds.entries())for(let j=0;j<32;j++){
    c.save();c.translate(j%8*W,(row*4+Math.floor(j/8))*H);
    if(j>=8 && j<24)strike(c,j-8,ore,shine);
    else travel(c,j%8,j>=24,ore,shine);
    c.restore();
  }
  return sheet=atlas;
}
