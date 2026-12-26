// The origin is the socket of the staff. All dimensions below are in 1/300
// staff lengths; draw directly at the destination DPR, including in town.
const colors = {
  vale: ['#671527','#c72d34','#fd6950'],
  elf:  ['#073c39','#008c71','#67d9a1'],
  iron: ['#102552','#2463a5','#89c3e7'],
  ember:['#260d24','#922419','#ff802e'],
};
const rivals = [['#42113f','#933282','#df7bba'],['#492815','#bd501b','#ffb04a'],['#161529','#493d71','#9983c6']];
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
export function drawBanner39(ctx,x,y,height,timeSeconds=0,wind=1,owner='player',people='vale'){
  if(!(height>0))return;
  const {a,b}=ctx.getTransform();
  if(height*Math.hypot(a,b)>105)return standard(ctx,x,y,height,timeSeconds,wind,owner,people);
  const frame=wind?Math.floor(timeSeconds*48):0,key=`${people}/${owner}`;
  let slot=flags.get(key);
  if(!slot){
    if(flags.size>=16)flags.delete(flags.keys().next().value);
    const panel=document.createElement('canvas');panel.width=154;panel.height=168;
    slot={panel,c:panel.getContext('2d')};flags.set(key,slot);
  }
  if(slot.frame!==frame||slot.wind!==wind){
    slot.c.clearRect(0,0,154,168);standard(slot.c,10,162,150,frame/48,wind,owner,people);
    slot.frame=frame;slot.wind=wind;
  }
  const scale=height/150;
  ctx.drawImage(slot.panel,x-10*scale,y-162*scale,154*scale,168*scale);
}
function standard(ctx,x,y,height,timeSeconds,wind,owner,people){
  const c=ctx,enemy=owner&&owner!=='player',type=colors[people]?people:'vale';
  let dye=0;
  if(enemy)for(const ch of owner)dye=(Math.imul(dye,31)+ch.charCodeAt(0))>>>0;
  const [dark,mid,bright]=enemy?rivals[dye%3]:owner?colors[type]:['#301f36','#704370','#b48aaf'];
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
  const crest=emblems.get(enemy?'rival':type);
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
