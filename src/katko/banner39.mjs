import {validateFlag51} from './flag51.mjs';
// The origin is the socket of the staff. All dimensions below are in 1/300
// staff lengths; draw directly at the destination DPR, including in town.
const colors = {
  vale: ['#671527','#c72d34','#fd6950'],
  elf:  ['#073c39','#008c71','#67d9a1'],
  iron: ['#102552','#2463a5','#89c3e7'],
  ember:['#260d24','#922419','#ff802e'],
};
const rivals = [['#42113f','#933282','#df7bba'],['#492815','#bd501b','#ffb04a'],['#161529','#493d71','#9983c6']];
// Original cutwork, in flag51 index order. Keep the same silhouettes at
// riding scale and on the brass buttons. Holes use even-odd fill throughout.
export const dyes51=[colors.vale,colors.elf,colors.iron,
  ['#321146','#7e329c','#dc84f6'],['#782608','#ce5814','#ffa346'],['#0b0c19','#29273b','#757c95']];
const cuts51=[
  'M0 -50 L10 -17 L33 -32 L18 -10 L50 0 L18 10 L33 32 L10 17 L0 50 L-10 17 L-33 32 L-18 10 L-50 0 L-18 -10 L-33 -32 L-10 -17 Z M0 -14 L10 0 L0 14 L-10 0 Z',
  'M0 -49 L26 -15 L13 -18 L36 6 L18 3 L45 31 L10 24 L9 36 L18 46 H-18 L-9 36 L-10 24 L-45 31 L-18 3 L-36 6 L-13 -18 L-26 -15 Z',
  'M12 -46 A46 46 0 1 0 42 23 A37 37 0 0 1 12 -46 Z M20 -34 L26 -19 L42 -13 L26 -7 L20 9 L14 -7 L-2 -13 L14 -19 Z',
  'M-48 -40 L-6 -15 Q-4 -34 9 -29 L23 -22 L12 -18 L9 -12 L48 -40 L42 -19 L26 -8 L40 -12 L32 4 L12 10 L23 14 L8 17 L18 34 L0 47 L-18 34 L-8 17 L-23 14 L-12 10 L-32 4 L-40 -12 L-26 -8 L-42 -19 Z',
  'M-48 -28 L-19 -5 L0 -44 L19 -5 L48 -28 L35 21 H-35 Z M0 -13 L9 0 L0 13 L-9 0 Z M-34 29 H34 L36 41 H-36 Z',
  'M0 -49 L25 -28 H-25 Z M-15 -20 H15 V0 H-15 Z M-5 -14 H5 V-5 H-5 Z M-24 -16 L-48 -26 V-4 L-24 -8 Z M24 -16 L48 -26 V-4 L24 -8 Z M-24 6 H24 L17 13 L25 39 L37 46 H-37 L-25 39 L-17 13 Z',
  // Susi, ankkuri, ristikkäiset miekat, liekki, kide, lohikäärme.
  'M-44 -46 L-13 -32 L0 -37 L13 -32 L44 -46 L37 -8 L47 7 L28 5 L31 23 L17 19 L9 42 L0 49 L-9 42 L-17 19 L-31 23 L-28 5 L-47 7 L-37 -8 Z M-29 -12 L-8 -3 L-11 6 L-24 0 Z M29 -12 L8 -3 L11 6 L24 0 Z M-8 22 H8 L0 32 Z',
  'M-7 -19 A16 16 0 1 1 7 -19 V-9 H25 V3 H7 V30 Q24 27 31 12 L21 10 L46 -5 L47 23 L40 19 Q30 40 0 50 Q-30 40 -40 19 L-47 23 L-46 -5 L-21 10 L-31 12 Q-24 27 -7 30 V3 H-25 V-9 H-7 Z M-6 -33 A6 6 0 1 0 6 -33 A6 6 0 1 0 -6 -33 Z',
  'M-46 -47 L-25 -40 L23 12 L34 1 L42 9 L30 21 L45 37 L36 46 L20 30 L8 42 L0 34 L12 23 L-40 -25 Z M46 -47 L40 -25 L15 -1 L4 -13 L25 -40 Z M-22 12 L-14 3 L-3 15 L-12 23 L0 34 L-8 42 L-20 30 L-36 46 L-45 37 L-30 21 L-42 9 L-34 1 Z',
  'M-6 -51 Q23 -34 17 -8 Q29 -10 32 -27 Q61 26 13 47 Q25 26 10 16 Q9 4 0 -4 Q-2 12 -14 24 Q-20 33 -13 46 Q-56 31 -34 -19 Q-32 -6 -21 -3 Q-25 -22 -6 -51 Z',
  'M-46 -13 L-25 -39 H25 L46 -13 L0 47 Z M-31 -11 L-12 -10 L-5 23 Z M31 -11 L12 -10 L5 23 Z M-12 -20 L0 -32 L12 -20 Z',
  'M-46 -38 L-10 -31 L5 -49 L6 -29 L32 -36 L21 -20 L40 -8 L49 12 L34 22 L12 8 L0 10 Q37 24 11 49 L-26 49 Q-9 30 -28 15 L-43 19 L-33 0 L-49 -7 L-26 -16 Z M5 -15 L20 -10 L12 -4 L3 -6 Z M33 4 L42 9 L35 12 Z',
];
const badges51=[];
export function badge51(id){return badges51[id]??=new Path2D(cuts51[id])}
const arms = {
  ember:'M0 -52 Q34 -13 21 3 L41 -13 Q45 31 0 49 Q-44 32 -39 -16 L-22 4 Q-20 -18 0 -52 Z M0 -5 L-12 19 L0 33 L12 19 Z',
  vale:'M0 -47 L12 -14 L36 -28 L24 -3 L51 0 L23 9 L32 28 L10 17 L0 48 L-10 17 L-32 28 L-23 9 L-51 0 L-24 -3 L-36 -28 L-12 -14 Z',
  elf:'M0 -50 Q31 -17 0 17 Q-31 -17 0 -50 M-47 -23 Q-36 24 -5 27 Q-13 -10 -47 -23 M47 -23 Q36 24 5 27 Q13 -10 47 -23 M0 20 L8 32 L0 51 L-8 32 Z',
  iron:'M-40 -35 H40 L50 -5 H13 V5 L25 13 L0 47 L-25 13 L-13 5 V-5 H-50 Z M-24 -24 V-17 H24 V-24 Z',
  rival:'M0 -46 L9 -20 L47 -35 L31 1 L15 4 L24 15 L0 45 L-24 15 L-15 4 L-31 1 L-47 -35 L-9 -20 Z M-27 -12 L-12 0 L-5 -8 Z M27 -12 L12 0 L5 -8 Z',
};
let weave, spear;
const emblems = new Map();
function embroidery(c){
  if(!weave){
    const tile=document.createElement('canvas');tile.width=tile.height=64;
    const t=tile.getContext('2d'),im=t.createImageData(64,64);
    let n=11;
    for(let i=0;i<4096;i++){
      n=(Math.imul(n,1664525)+1013904223)>>>0;
      const thread=((i+(i>>6))%4<2)^(n>>>31);
      im.data[4*i]=im.data[4*i+1]=im.data[4*i+2]=thread?255:0;
      im.data[4*i+3]=5+((n>>16)&31);
    }
    t.putImageData(im,0,0);weave=c.createPattern(tile,'repeat');
    spear=new Path2D('M0 -301 L12 -278 L5 -270 H9 V-263 H-9 V-270 H-5 L-12 -278 Z');
    for(const key in arms)emblems.set(key,new Path2D(arms[key]));
  }
  return weave;
}
// Small, repeated field colours share a supersampled impression for one
// cloth step. Never resample a large town standard or a magnified crest.
const flags=new Map();
export function drawBanner39(ctx,x,y,height,timeSeconds=0,wind=1,owner='player',people='vale',flag51=null){
  if(!(height>0))return;
  const flag=validateFlag51(flag51)?flag51:null;
  const {a,b}=ctx.getTransform();
  if(height*Math.hypot(a,b)>105)return standard(ctx,x,y,height,timeSeconds,wind,owner,people,flag);
  const frame=wind?Math.floor(timeSeconds*48):0,key=`${people}/${owner}/${flag?flag.color+':'+flag.symbol:'-'}`;
  let slot=flags.get(key);
  if(!slot){
    if(flags.size>=16)flags.delete(flags.keys().next().value);
    const panel=document.createElement('canvas');panel.width=154;panel.height=168;
    slot={panel,c:panel.getContext('2d')};flags.set(key,slot);
  }
  if(slot.frame!==frame||slot.wind!==wind){
    slot.c.clearRect(0,0,154,168);standard(slot.c,10,162,150,frame/48,wind,owner,people,flag);
    slot.frame=frame;slot.wind=wind;
  }
  const scale=height/150;
  ctx.drawImage(slot.panel,x-10*scale,y-162*scale,154*scale,168*scale);
}
function standard(ctx,x,y,height,timeSeconds,wind,owner,people,flag){
  const c=ctx,enemy=owner&&owner!=='player',type=colors[people]?people:'vale';
  let dye=0;
  if(enemy)for(const ch of owner)dye=(Math.imul(dye,31)+ch.charCodeAt(0))>>>0;
  const [dark,mid,bright]=flag?dyes51[flag.color]:enemy?rivals[dye%3]:owner?colors[type]:['#301f36','#704370','#b48aaf'];
  const thread=embroidery(c),gold=enemy?'#f0e2d6':'#ffdf84';
  c.save();c.translate(x,y);c.scale(height/300,height/300);c.lineJoin='round';
  const metal=c.createLinearGradient(-7,0,8,0);
  for(const [u,color] of [[0,'#2d1720'],[.25,'#99612e'],[.42,'#fff3af'],[.64,'#be8644'],[1,'#291825']])metal.addColorStop(u,color);
  c.fillStyle=metal;c.strokeStyle='#281421';c.lineWidth=5;
  c.strokeRect(-5,-266,10,269);c.fillRect(-5,-266,10,269);c.stroke(spear);c.fill(spear);
  for(const v of [-256,-129,-27])c.fillRect(-9,v,18,8);
  // Pin both hems to the hoist. Crests, alternating light and dark facets
  // and the swallow-tail follow the same travelling fold, even at zero wind.
  const gust=Math.min(1.45,Math.max(0,wind)),phase=gust?timeSeconds*4.8+dye%7:0;
  const width=243+12*gust*Math.sin(phase),cut=type==='iron'? .87:type==='elf'? .66:.74;
  function seam(u){return -189+u*(26-19*gust)+9*Math.sin(9*u)+gust*u*(19*Math.sin(9*u-phase)+7*Math.sin(16*u-phase*1.5))}
  const edge=(u,s)=>seam(u)+s*(63-u*(type==='elf'?32:7)+5*Math.sin(9*u-phase*gust)*u);
  c.beginPath();c.moveTo(3,-252);
  for(let i=1;i<=30;i++)c.lineTo(width*i/30,edge(i/30,-1));
  c.quadraticCurveTo(width*(.5+cut/2),edge(.89,-.58),width*cut,seam(cut));
  c.quadraticCurveTo(width*(.5+cut/2),edge(.89,.58),width,edge(1,1));
  for(let i=29;i>=0;i--)c.lineTo(3+(width-3)*i/30,edge(i/30,1));
  c.closePath();c.lineWidth=11;c.stroke();c.save();c.clip();
  const silk=c.createLinearGradient(0,-249,width,-206),fold=.035*gust*Math.sin(phase);
  for(const [u,col] of [[0,dark],[.07,mid],[.19+fold,bright],[.345+fold,mid],[.46+fold,dark],[.53+fold,mid],[.64+fold,bright],[.76,mid],[.84,dark],[.96,mid],[1,bright]])silk.addColorStop(u,col);
  c.fillStyle=silk;c.fill();c.strokeStyle=gold;c.lineWidth=11;c.stroke();
  c.strokeStyle='#693820';c.lineWidth=4;c.stroke();
  c.setLineDash([5,4]);c.strokeStyle='#ffedbe';c.lineWidth=2;c.stroke();c.setLineDash([]);
  c.beginPath();c.moveTo(16,-270);c.lineTo(16,-105);c.lineWidth=4;c.stroke();
  c.save();c.translate(width*.335,seam(.335));c.rotate((seam(.42)-seam(.25))/100);
  const crest=flag?badge51(flag.symbol):emblems.get(enemy?'rival':type);
  if(flag&&type==='elf')c.scale(.88,.88);
  c.strokeStyle='#402019';c.lineWidth=6;c.stroke(crest);c.fillStyle=gold;c.fill(crest,'evenodd');
  c.strokeStyle='#fff8c8';c.lineWidth=2;c.stroke(crest);c.restore();
  // Secondary diagonal tension folds radiating from the brass rings.
  for(const s of [-1,1]){
    const v=-189+s*58;
    const shade=c.createLinearGradient(5,v,12,v-s*28);
    shade.addColorStop(0,'#220d2480');shade.addColorStop(.38,'#ffecbb5e');shade.addColorStop(1,'#270b2000');
    c.fillStyle=shade;c.fillRect(0,-305,270,240);
    c.beginPath();c.arc(10,v-s*6,5,0,7);c.fillStyle=metal;c.fill();
  }
  c.fillStyle=thread;c.fillRect(0,-305,270,240);c.restore();c.restore();
}
