// Original chestnut and engraved brass plate: gpt-image-2-medium, encoded
// as 1672×941 WebP (quality 94). The corner stones never stretch.
import {image,light,gold} from './ink35.mjs';
import {resource} from './ornament36.mjs';
import {items} from './data.mjs';
import {uses40} from './chronicle40.mjs';
export const center=r=>r.x+r.w/2, mid=r=>r.y+r.h/2;
export const over=(s,r)=>!s.drag40&&!s.m&&s.mx>=r.x&&s.mx<r.x+r.w&&s.my>=r.y&&s.my<r.y+r.h;
export const bind=(u,r,title,fn)=>u.hit(r.x,r.y,r.w,r.h,title,fn);
export function plate(c,r,fill,stroke,rad=5){
 c.beginPath();c.roundRect(r.x,r.y,r.w,r.h,rad);
 if(fill){c.fillStyle=fill;c.fill()}
 if(stroke){c.lineWidth=1;c.strokeStyle=stroke;c.stroke()}
}
export function gradient(c,y,h,...colors){
 const g=c.createLinearGradient(0,y,0,y+h);
 colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
}
export const metal=(c,y,h)=>gradient(c,y,h,'#fff5ba','#b8834d','#71412b','#f4bd6d','#88532a');
export function emboss(c,r,hot,main=false){
 const {x,y,w,h}=r;
 const tones=main?['#e78a35','#b34018','#862615','#5e180e']:hot?['#976554','#583041','#321b28']:['#584044','#321f2a','#1d111a'];
 plate(c,{x:x-1,y:y+2,w:w+2,h:h+1},'#17080ac4');
 plate(c,r,gradient(c,y,h,...tones),main||hot?'#ffde87':metal(c,y,h));
 plate(c,{x:x+2.5,y:y+2.5,w:w-5,h:h-5},hot?'#ffe9b219':null,main?'#ffd478':'#f1bc7655',3);
}
function chestnut(c,{W,H,y,h,pad}){
 const im=image('table42');
 c.fillStyle='#653319'; c.fillRect(0,y,W,h);
 if(!im)return;
 const d=Math.min(Math.round(pad*3.4),Math.floor(h*.38)),src=116;
 // A continuous grain field under the four pieces of the rim. Repeat only
 // the braid on long edges so its interlace keeps its aspect on ultrawide.
 c.drawImage(im,36,62,1600,805,0,y,W,h);
 c.fillStyle=gradient(c,y,h,'#1c080833','#4e160319','#1a070836','#12040982');c.fillRect(0,y,W,h);
 for(const a of [0,1]){
   const n=Math.max(1,Math.round((W-2*d)/(1440*d/src)));
   for(let j=0;j<n;j++){
     const x=d+Math.round((W-2*d)*j/n),end=d+Math.round((W-2*d)*(j+1)/n);
     c.drawImage(im,src,a?909:0,1440,32,x,a?H-Math.ceil(d*.28):y,end-x,Math.ceil(d*.28));
   }
   c.drawImage(im,a?1640:0,src,32,941-2*src,a?W-Math.ceil(d*.28):0,y+d,Math.ceil(d*.28),h-2*d);
   for(const b of [0,1]){
     c.save(); c.translate(a?W:0,b?H:y); c.scale(a?-1:1,b?-1:1);
     c.beginPath();c.moveTo(0,0);c.lineTo(d,0);c.lineTo(d,d*.27);c.quadraticCurveTo(d*.35,d*.33,d*.27,d);c.lineTo(0,d);c.clip();
     c.drawImage(im,0,0,src,src,0,0,d,d);c.restore();
   }
 }
}
const goods=Object.entries(items);
const staples=['gold','ore','crystal','food'];
function stores46(s,u,v){
 const {c,txt}=u,{W,y,h,pad,shelf:r}=v;
 c.fillStyle=gradient(c,y,h,'#4e0016a3','#3207128a','#53091baf','#120309cc');
 c.fillRect(3,y+3,W-6,h-6);
 const top=r.y+(v.folded?4:0), height=r.h-(v.folded?7:pad);
 const step=(r.w-2*pad)/5,cy=top+height/2;
 c.fillStyle=metal(c,top,2);c.fillRect(r.x+pad,top,r.w-2*pad,2);
 for(let i=0;i<5;i++){
   const a={x:r.x+pad+i*step,y:r.y,w:step,h:r.h};
   const cx=center(a),hot=over(s,a),small=step<116;
   if(hot){c.fillStyle='#ffcf7028';c.fillRect(a.x,top,step,height)}
   if(i){c.fillStyle=metal(c,top,height);c.fillRect(a.x,top+5,1,height-10)}
   if(i===4){
     const week=1+Math.floor((s.g.last-s.g.strategy46.started)/604800000);
     txt('Viikko '+week,cx,cy-height*.18,Math.min(18,height*.43),gold,'center',step-5,true);
     txt('Päivä '+s.g.day+(step>128?'  ·  '+s.g.xp+' XP':''),cx,cy+height*.24,Math.min(14,height*.35),light,'center',step-5);
     bind(u,a,'Päiväkirja',()=>{s.exchange40=null;s.open('report')});
     continue;
   }
   const k=staples[i], d=Math.min(48,height*.95,step*.41), label=items[k];
   if(hot)s.tip=label+' · '+uses40[k][1];
   const left=a.x+(step-d-Math.min(step-d-6,small?53:140))/2;
   resource(c,k,left+d/2,cy,d);
   const right=a.x+step-(left-a.x);
   if(!small)txt(label,left+d+5,cy,Math.min(16,height*.43),gold,'left',(right-left-d)*.56,true);
   txt(s.g.stock[k],right,cy,Math.min(small?16:21,height*.54),light,'right',(right-left-d)*(small?1:.4),true);
   bind(u,a,'Tietoa · '+label,()=>{s.exchange40=null;s.open('resources42',k)});
 }
}
export function surface42(s,u,v){
 const {c,txt}=u,{shelf:r,pad,folded}=v;
 chestnut(c,v);
 if(v.city46)return stores46(s,u,v);
 const padX=Math.min(pad*1.6,r.w*.023), step=(r.w-2*padX)/goods.length;
 const bottom=folded?3:Math.min(8,pad*.8);
 const top=r.y+(folded?4:0),h=r.h-bottom-(top-r.y);
 // Resources sit on the uninterrupted wood grain, with no row or cell plates.
 for(const [i,[key,label]] of goods.entries()){
   const a={x:padX+i*step,y:r.y,w:step,h:r.h};
   const hot=over(s,a),small=step<65,large=step>=102&&h>=32;
   if(hot)s.tip=label+' · '+uses40[key][1];
   const size=Math.min(small?h*.55:h*.88,step*.44,49);
   const x=small?center(a):a.x+step*.09+size/2;
   const tx=small?x:a.x+step*.51+size*.45,limit=small?step-3:step-size-step*.14;
   const cy=top+h*(small?.32:.5);
   if(hot){
     const radius=size*.87,glow=c.createRadialGradient(x,cy,0,x,cy,radius);
     glow.addColorStop(0,'#ffde8cac');glow.addColorStop(1,'#ffb64300');
     c.fillStyle=glow;c.fillRect(x-radius,cy-radius,radius*2,radius*2);
   }
   resource(c,key,x,cy,hot?size*1.08:size);
   if(large)txt(label,tx,top+h*.28,Math.max(11,Math.min(15,h*.29)),hot?gold:'#ffe5ba','center',limit);
   txt(s.g.stock[key],tx,top+h*(small?.75:large?.7:.51),small?13:Math.min(21,h*.44),key==='gold'?gold:light,'center',limit,true);
   bind(u,a,'Tietoa · '+label,()=>{s.exchange40=null;s.open('resources42',key)});
 }
}