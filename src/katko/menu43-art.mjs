// Menu metalwork and illustrated entries. All positions are CSS canvas pixels.
import {sigil52} from './sigil52.mjs';
import {armsArt49} from './armsArt49.mjs';
import { image } from './ink35.mjs';
import { icon, resource } from './ornament36.mjs';
import { houseArt36 } from './town35.mjs';
import { plans, lvl } from './plant.mjs';
import { items } from './data.mjs';
import { fort39 } from './fort39.mjs';

export const brass = '#efc887', cream = '#fff2d6', sage = '#acdfbc';
export function gradient(c,x,y,w,h,...colors) {
  const g=c.createLinearGradient(x,y,x+w,y+h);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}
function disk(c,x,y,r,fill,edge,width=1) {
  c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fillStyle=fill; c.fill();
  if(edge){c.lineWidth=width; c.strokeStyle=edge; c.stroke()}
}
function metal(c,y,d) {
  return gradient(c,0,y,0,d,'#fff2b6','#c49250','#76421e','#dfac5e','#f7db95');
}
function medallion(c,key,x,y,d) {
  c.save(); c.translate(x,y); c.scale(d/64,d/64);
  const rim=metal(c,-30,60);
  disk(c,0,2,29,'#110c0a','#170d08',3);
  disk(c,0,0,29,rim,'#572d12');
  disk(c,0,0,26,gradient(c,0,-24,0,48,'#32302b','#111b20','#2c221b'),'#39220f',2);
  for(let i=0;i<48;i++){
    c.fillStyle=i%3?'#ac824c':'#ffe19b';c.fillRect(-.53,21+(i%3?2:0),1.06,i%3?2:4);
    c.rotate(Math.PI/24);
  }
  if(key==='compass'){
    disk(c,0,0,16,'#1b2122','#bd9254');
    for(let i=0;i<8;i++){
      const length=i%2?34:17, size=i%2?5:3;
      for(const side of [1,-1]){
        c.beginPath();c.moveTo(0,-length);c.lineTo(side*size,-size);c.lineTo(0,0);c.closePath();
        c.fillStyle=side>0?'#976036':'#ffdf95';c.fill();c.strokeStyle='#5e351b';c.lineWidth=.6;c.stroke();
      }
      c.rotate(Math.PI/4);
    }
    disk(c,0,0,5,'#67201a','#edbd73',1.8); disk(c,-1.2,-1.4,1.8,'#ffb773');
  }else icon(c,key,0,0,33,'#ffda8c');
  c.restore();
}
export function knob(c,x,y,d,back,over) {
  const r=d*.36;
  disk(c,x,y+1,r+1,'#0e0b0b','#261407');
  disk(c,x,y,r,gradient(c,x,y-r,0,2*r,over?'#a95c32':'#563628','#231611'),metal(c,y-r,2*r),1.8);
  c.save(); c.translate(x,y); c.scale(d/42,d/42); c.beginPath();
  if(back){c.moveTo(3,-7); c.lineTo(-4,0);c.lineTo(3,7)}
  else{c.moveTo(-5,-5);c.lineTo(5,5);c.moveTo(-5,5);c.lineTo(5,-5)}
  c.lineWidth=2.2;c.lineCap='round';c.lineJoin='round';c.strokeStyle=over?'white':cream;c.stroke();c.restore();
}
// Nine-slice the original card table's braided brass rim. The centre wood is
// sampled separately to avoid stretching its planks into the row separators.
export function casework(u,x,y,w,h,head,symbol,badge) {
  const {c,rect}=u, wood=image('table42'), sky=image('menu43dawn');
  c.save(); c.shadowColor='#080509df'; c.shadowBlur=22; c.shadowOffsetY=8;
  rect(x,y,w,h,'#201711'); c.restore();
  if(wood){
    c.drawImage(wood,65,56,1532,820,x+4,y+4,w-8,h-8);
    rect(x+4,y+4,w-8,h-8,gradient(c,x,y,0,h,'#110d0bce','#150f0cc8','#0c0b0ad4'));
  }
  rect(x+6,y+5,w-12,h-10,gradient(c,x,y,w,0,'#10080785','#3c261108','#130f0a20','#130c09ba'));
  if(sky)c.drawImage(sky,x+5,y+5,w-10,head-5);
  rect(x+5,y+5,w-10,head-5,gradient(c,x,y,w,0,'#07060844','#120c0d61','#20140403','#00000018'));
  rect(x+6,y+head-1,w-12,4,'#0c0807');
  rect(x+6,y+head-1,w-12,2,gradient(c,x,y,w,0,'#734120','#f7cf80','#a97234','#ffe197','#744626'));
  if(wood){
    const r=26;
    for(const [sx,sw,dx,dw] of [[0,96,x,r],[96,1480,x+r,w-2*r],[1576,96,x+w-r,r]]){
      for(const [sy,sh,dy,dh] of [[0,96,y,r],[96,749,y+r,h-2*r],[845,96,y+h-r,r]]){
        // Draw only the band, never the light, unshaded central planks.
        if(sw>96 && sh>96)continue;
        c.save(); c.beginPath(); c.rect(x,y,w,h);c.rect(x+6,y+6,w-12,h-12); c.clip('evenodd');
        c.drawImage(wood,sx,sy,sw,sh,dx,dy,dw,dh); c.restore();
      }
    }
  }
  c.save();c.lineWidth=1;c.strokeStyle=metal(c,y,h);c.strokeRect(x+.5,y+.5,w-1,h-1);
  c.strokeStyle='#120b08';c.strokeRect(x+6.5,y+6.5,w-13,h-13);
  // Bracket and turned rivet at each corner.
  for(const X of [x,x+w])for(const Y of [y,y+h]){
    c.save();c.translate(X,Y);c.scale(X===x?1:-1,Y===y?1:-1);
    c.beginPath(); c.moveTo(2,27);c.quadraticCurveTo(8,24,8,17);c.quadraticCurveTo(10,9,17,8);
    c.quadraticCurveTo(24,8,27,2);c.lineTo(2,2);c.closePath();
    c.fillStyle='#77502d';c.fill();c.strokeStyle='#deb16c';c.stroke();
    disk(c,6,6,4,metal(c,2,8),'#442008');disk(c,5.2,4.7,1.1,'#fff1c2');c.restore();
  }
  c.restore();
  if(badge)medallion(c,symbol,x+16+badge/2,y+head/2+2,badge);
}
export function pin(c,x,y,color) {
  c.save(); c.translate(x,y); c.beginPath(); c.moveTo(0,7); c.bezierCurveTo(-2,4,-5,1,-5,-2);
  c.arc(0,-2,5,Math.PI,2*Math.PI); c.bezierCurveTo(5,1,2,4,0,7);c.closePath();
  c.fillStyle=color;c.fill();disk(c,0,-2,2,'#241612');c.restore();
}
const locations={town:'land9',shrine:'land11',chest:'land13',wreck:'land14',well:'land15',
  cave:'map39Cave',ore:'map39Ore',shards:'map39Shards'};
const landscape={Putouslaakso:0,Lehtihaltiat:1,Vuorikansa:2,Hiilivuori:3,Aamu:4,Päivä:5,Ilta:6,Yö:7};
const buildings=Object.fromEntries(Object.entries(plans).map(([id,[label]])=>[label,id]));
const materials=Object.fromEntries(Object.entries(items).map(([k,v])=>[v,k]));
const hints=[[/[Pp]akka|[Kk]ort|Valat|Unique/,'cards'],[/[Mm]uuri|[Pp]uolust|[Tt]orjunta|[Vv]artij/,'shield'],
  [/Sankari|[Kk]oment|[Vv]ärv|[Rr]eservi/,'hero'],[/[Kk]ausi|[Hh]oito|[Aa]ika|[Vv]uorokaus/,'time'],
  [/[Tt]uotanto|[Kk]aivos|[Tt]yömaa/,'mine'],[/[Ll]inna|[Kk]oti/,'castle'],[/[Tt]ori|[Mm]yy|[Oo]sta|[Kk]auppa|[Hh]uuto/,'scale'],
  [/Koulut|[Tt]aistelu/,'sword'],[/[Aa]setu|[Ll]iikettä/,'gear'],[/[Rr]iimu|[Pp]aja/,'forge'],[/Opas|[Tt]ehtävä|[Pp]äiväkirja/,'log']];
export function motif(s,r,symbol) {
  if(r.art!=null)return {art:r.art};
  if(r.site)return {site:r.site};
  if(r.home)return {icon:'castle'};
  const key=r.title.split(/[ ·]/)[0],tab=s.m.tab;
  if((tab==='realm'||tab==='cycle41')&&landscape[r.title]!=null)return {scene:landscape[r.title]};
  if(buildings[r.title])return {building:buildings[r.title]};
  const material=materials[key] || (tab==='item'?s.m.key:null);
  if(material)return {material};
  if(tab==='supplyDesk42'){
    if(/Ruok|Ruoki|ruokittu/.test(r.title))return {material:'food'};
    if(/^Ho/.test(r.title))return {material:'potion'};
    if(/^Ver/.test(r.title))return {material:'gold'};
  }
  if(r.title==='Pakkakammio'||r.title==='Avaa pakkakammio')return {art:'pack42Beast'};
  if(tab==='report'||!r.fn)return {};
  return {icon:hints.find(([re])=>re.test(r.title))?.[1]||symbol};
}
export function illustrate(s,u,m,x,y,w,h) {
  const {c,sprite}=u, d=Math.min(h-3,w-5),cx=x+w/2,cy=y+h/2;
  if(m.site||m.scene!=null){
    const a=image('menu43hills'),p=m.site,k=m.scene??({ore:2,cave:2,shards:2,well:1,shrine:1,chest:1}[p.kind]??0);
    c.save(); c.globalAlpha=p ? .59 : 1;
    if(a)c.drawImage(a,k%2*300,Math.floor(k/2)*160,300,160,x,y,w*1.25,h);
    c.restore();
    if(!p)return;
    if(p.kind==='fort'||p.kind==='castle'){
      const {people,level}=fort39(s.g,p),im=image('map36Keeps'),row=people==='vale'?0:people==='elf'?1:2;
      if(im)c.drawImage(im,(level-1)*320,row*356,320,356,cx-d*.5,cy-d*.52,d,d*1.07);
    }else{
      const t=p.kind==='chest'?d*.79:d;
      sprite(locations[p.kind],cx-t/2,cy-t/2,t,t);
    }
  }else if(m.art!=null){
    if(String(m.art).startsWith('sigil52-'))return sigil52(c,cx,cy,d,m.art.slice(8));
    if(m.art==='engine49'||String(m.art).startsWith('wall49-'))return armsArt49(c,cx,cy,d,m.art);
    if(String(m.art).startsWith('pack42'))sprite(m.art,cx-d*.32,cy-d*.48,d*.64,d*.96);
    else{
      c.save();c.beginPath();c.arc(cx,cy,d*.44,0,Math.PI*2);c.clip();sprite(m.art,cx-d*.45,cy-d*.45,d*.9,d*.9,true);c.restore();
      c.save();disk(c,cx,cy,d*.44,'transparent',metal(c,cy-d*.44,d*.88),1.3);c.restore();
    }
  }else if(m.material)resource(c,m.material,cx,cy,d*.77);
  else if(m.building)houseArt36(c,s.g.people||'vale',m.building,lvl(s.g,m.building),cx-d/2,cy-d/2,d,d);
  else if(m.icon)icon(c,m.icon,cx,cy,Math.min(28,d*.68),brass);
}