import {dim} from './relief.mjs';
import {fort39} from './fort39.mjs';
import {drawBanner39} from './banner39.mjs';

function shield(c,owner){
 const own=owner==='player';
 c.beginPath();c.moveTo(-11,-9);c.lineTo(0,-12);c.lineTo(11,-9);c.lineTo(10,3);c.quadraticCurveTo(9,9,0,14);c.quadraticCurveTo(-9,9,-10,3);c.closePath();
 c.strokeStyle='#251423';c.lineWidth=4;c.stroke();c.fillStyle=own?'#11634e':'#8c1931';c.fill();
 c.strokeStyle=own?'#ffe39b':'#ffa28f';c.lineWidth=1.6;c.stroke();
 c.beginPath();
 if(own){c.moveTo(-6,0);c.lineTo(-2,5);c.lineTo(6,-5)}
 else {c.moveTo(-4,-5);c.lineTo(4,5);c.moveTo(4,-5);c.lineTo(-4,5)}
 c.strokeStyle='#fff4c4';c.lineWidth=3.1;c.lineCap='round';c.stroke();
}
function plaque(c,y,width){
 c.beginPath();c.roundRect(0,y,width,21,5);c.fillStyle='#221523f5';c.fill();
 c.lineWidth=1.3;c.strokeStyle='#deb268';c.stroke();
}
function level(c,f,owner){
 plaque(c,-10,63);
 c.font='bold 14px Georgia';c.textAlign='center';c.textBaseline='middle';
 c.fillStyle='#fff0c9';c.fillText('T'+f.level,17,1);
 c.fillStyle='#e7c080';c.fillRect(31,-3,13,9);
 for(let x=31;x<=41;x+=5)c.fillRect(x,-6,3,4);
 c.fillStyle='#281926';c.fillRect(36,1,3,5);
 c.fillStyle='#fff0c9';c.fillText(String(f.walls),53,1);
 if(owner){c.save();c.translate(-8,0);shield(c,owner);c.restore()}
 f.jobs.forEach(({key,progress},i)=>{
  const y=14+24*i;
  plaque(c,y,96);c.fillStyle='#ffedc5';c.font='bold 12px Georgia';
  c.fillText((key==='castle'?(f.level===1?'Puulinna':'Linna'):'Muuri')+' '+Math.floor(progress*100)+' %',48,y+9,90);
  c.fillStyle='#936c43';c.fillRect(4,y+16,88,3);c.fillStyle='#ffd770';c.fillRect(4,y+16,88*progress,3);
 });
}
export function siteMarks(c,g,q,t,wind){
 const {im,x,y,w,h,owner}=q;
 const f=im.gate?fort39(g,q.site):null;
 if(!owner&&!f)return;
 const staff=f?dim(w*.255,31,116):dim(h*.46,28,95);
 const own=owner==='player';
 drawBanner39(c,x+w*(im.peakX??.05),y-h*(1-(im.peakY??.12)),staff,t,wind,owner,
   own?g.people:f?.people??q.people,own?g.strategy46?.flag51:undefined);
 const scale=f?dim(w/223,.8,1.32):dim(w/145,.72,1.18);
 // Keep stacked construction labels clear of the lower timber roofline.
 let left=x-w*(f?.355:.33),top=y-h*(im.timber ? .91 : f ? .74 : .8);
 if(f){
  const width=c.canvas.width/c.getTransform().a,gate=x+w*im.gate;
  if(gate>=0&&gate<=width){
   // The west wing may be out of view on a phone. Keep its ownership
   // shield and level in view as long as the bridge is still on screen.
   left=dim(left,24*scale,width-(f.jobs.length?99:66)*scale);
   top=Math.max(16*scale,top-(im.timber?f.jobs.length*24*scale:0));
  }
 }
 c.save();c.translate(left,top);
 c.scale(scale,scale);
 if(f)level(c,f,owner);else shield(c,owner);
 c.restore();
}