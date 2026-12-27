import {leaders} from './combat.mjs';
import {image} from './ink35.mjs';
import {drawBanner39} from './banner39.mjs';
import {icon} from './ornament36.mjs';

// Focal x, crop top and square span in fractions of the original painting.
// March profiles own their paintings; never look them up in the player's deck.
const captains = [
  ['soldier42_24',.62,.055,.69], ['soldier42_25',.39,0,.62],
  ['soldier42_26',.58,0,.64], ['soldier42_27',.585,0,.62],
  ['soldier42_28',.36,0,.64], ['soldier42_29',.52,0,.56],
];
const focus = {
  halla:[.42,0,.60], kaiku:[.47,0,.66], kajo:[.35,0,.64], luoto:[.36,0,.65],
  naava:[.52,0,.85], otava:[.46,.035,.82], pihka:[.47,.025,.78], rauta:[.40,0,.62],
  sara:[.54,0,.74], sointu:[.42,0,.60], sumu:[.50,0,.66], vaski:[.45,0,.68],
};
function gradient(c,x,y,dx,dy,...colors){
  const g=c.createLinearGradient(x,y,dx,dy);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}
function disk(c,r,fill){
  c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fillStyle=fill;c.fill();
}
function portrait(c,[key,x=.5,top=0,span=.76],enemy,t){
  const art=image(key);
  disk(c,29,'#180f1c');
  if(!art){icon(c,'hero',0,0,35);return;}
  c.save();c.clip();
  if(enemy)c.scale(-1,1);
  const h=art.naturalHeight, w=art.naturalWidth;
  const side=Math.min(w,h*(1-top),h*span*(1+.013*Math.sin(t*2.15)));
  const sx=Math.max(0,Math.min(w-side,w*x-side/2));
  c.drawImage(art,sx,h*top,side,side,-29,-29,58,58);
  const shade=c.createRadialGradient(0,-5,13,0,0,29);
  shade.addColorStop(0,'#1b080900');shade.addColorStop(.8,'#1b080926');shade.addColorStop(1,'#130818b0');
  disk(c,29,shade);c.restore();
}

// A pair of cast leaves holds the roundel over a bevelled name plinth.
let leaf,crest,base;
function setting(c,brass,accent,lit){
  leaf??=new Path2D('M11 30 Q31 22 38 -6 Q40 4 35 11 L39 8 Q37 18 29 22 L34 21 Q28 30 11 30Z');
  crest??=new Path2D('M-16 -28 L-20 -37 L-8 -32 L0 -44 L8 -32 L20 -37 L16 -28 Q0 -35 -16 -28Z');
  c.lineWidth=1.6;c.strokeStyle='#27121a';c.fillStyle=brass;
  for(const sign of [-1,1]){
    c.save();c.scale(sign,1);c.stroke(leaf);c.fill(leaf);c.restore();
  }
  c.stroke(crest);c.fill(crest);
  c.beginPath();c.moveTo(0,-41);c.lineTo(4,-35);c.lineTo(0,-31);c.lineTo(-4,-35);c.closePath();
  c.stroke();c.fillStyle=lit?'#fffbd9':accent;c.fill();
}
function nameplate(c,name,d,brass,accent){
  base??=new Path2D('M-47 36 L-41 26 H41 L47 36 L41 46 H-41Z');
  c.strokeStyle='#170f19';c.lineWidth=3;c.stroke(base);
  c.fillStyle=gradient(c,0,26,0,46,'#694137','#2a1820','#170f19','#513425');c.fill(base);
  c.lineWidth=1.4;c.strokeStyle=brass;c.stroke(base);
  c.fillStyle=accent;c.fillRect(-28,46,56,1.3);
  const fs=Math.min(16,Math.max(10,d*.134),d*.18)*100/d;
  c.font=d<80?`bold ${fs}px 'Segoe UI',sans-serif`:`bold ${fs}px Georgia,serif`;
  c.textAlign='center';c.textBaseline='middle';
  let label=d<75?name.replace(/(vaeltajat|vartio)$/,'')||name:name;
  if(c.measureText(label).width>110){
    let n=Math.min(15,label.length);
    while(n>1&&c.measureText(label.slice(0,n)+'…').width>100)n--;
    label=label.slice(0,n)+'…';
  }
  c.fillStyle='#fff4d8';c.fillText(label,0,36.8,80);
}
function paint(c,{x,y,d},name,crop,enemy,lit,people,t,wind,flag){
  if(!(d>0))return;
  const dir=enemy?-1:1,accent=enemy?'#ff8760':'#70ffdd';
  c.save();c.translate(x,y);c.scale(d/100,d/100);
  c.beginPath();c.rect(-50,-50,100,100);c.clip();
  c.lineJoin='round';c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  const brass=gradient(c,-12,-36,10,46,'#fff6bb','#c38943','#ffe3a2','#74412a','#ffc977','#784126','#ffe7a2');
  c.save();c.translate(0,42);c.scale(1,.17);
  const shadow=c.createRadialGradient(0,0,14,0,0,49);
  shadow.addColorStop(0,'#0e0716d9');shadow.addColorStop(1,'#0e071600');disk(c,49,shadow);c.restore();
  c.save();c.translate(-13*dir,30);c.scale(-.52*dir,1);
  drawBanner39(c,0,0,77,t,wind,enemy?'rival:'+crop[0]:'player',people,flag);c.restore();
  c.save();c.translate(6*dir,-1);
  if(lit){
    const glow=c.createRadialGradient(0,0,31,0,0,44);
    glow.addColorStop(0,accent);glow.addColorStop(1,accent+'00');
    c.save();c.globalAlpha*=.78+.18*Math.sin(t*3);disk(c,44,glow);c.restore();
  }
  disk(c,34,lit?'#fffacb':'#23101b');disk(c,32.8,brass);disk(c,30.9,'#23141e');disk(c,30,lit?accent:'#d59f60');
  portrait(c,crop,enemy,t);
  setting(c,brass,accent,lit);
  if(lit){
    c.save();c.translate(0,-35);c.scale(1,1+.12*Math.sin(3*t));
    c.fillStyle='#fffddd';c.beginPath();c.moveTo(0,-12);c.lineTo(2,-2);c.lineTo(10,0);c.lineTo(2,2);
    c.lineTo(0,8);c.lineTo(-2,2);c.lineTo(-10,0);c.lineTo(-2,-2);c.fill();c.restore();
  }
  c.restore();
  if(d<60){c.translate(0,46);c.scale(1,Math.min(1.38,70/d));c.translate(0,-46);}
  nameplate(c,name,d,brass,accent);c.restore();
}

export function champions50(s,u,l,b,t){
  if(!b.field50||!l.commanders50)return;
  const [own,far]=l.commanders50,hero=leaders[b.leader],rival=b.rival50;
  const turn=s.anim?.old??b,wind=s.reduce?0:s.g?.wind??1;
  if(s.reduce)t=0;
  if(own&&hero?.name){
    const key=hero.art42??hero.id;
    paint(u.c,own,hero.name,[key,...(focus[key]??[])],false,!b.result&&turn.command,s.g?.people,t,wind,s.g?.strategy46?.flag51);
  }
  if(far&&rival?.name&&Number.isInteger(rival.profile)&&captains[rival.profile]){
    const leading=!b.result&&!turn.command&&turn.units?.[turn.turn]?.side===1;
    paint(u.c,far,rival.name,captains[rival.profile],true,leading,'vale',s.reduce?0:t+.72,wind);
  }
}