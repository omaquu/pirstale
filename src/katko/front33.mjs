import {hash} from './land.mjs';
export const names={clear:'Pouta',rain:'Vesisade',snow:'Lumisade',sleet:'Räntä',dust:'Hiekkamyrsky'};
// Day-based front is independent of the camera and of the card RNG.
export function localWeather(choice,zone,seed,day,hour){
 if(choice!=='auto'&&choice!=='rain')return choice;
 const front=choice==='rain'||hash(seed,day,938)<.38;
 if(zone==='snow')return front&&hour>=10&&hour<17?'sleet':'snow';
 if(!front)return 'clear';
 return zone==='desert'?'dust':'rain';
}
export function storm(c,w,h,now,kind){
 if(kind==='clear')return;
 const sand=kind==='dust',sleet=kind==='sleet',t=now*.001;
 c.save();
 if(sand){
  for(let i=0;i<7;i++){
   const x=(hash(i,6,2)*w*2+t*(65+13*i))%(2*w)-w*.5,y=h*(.12+i*.14)+Math.sin(t+i)*h*.06;
   c.save();c.translate(x,y);c.scale(1,.22);let g=c.createRadialGradient(0,0,0,0,0,w*.5);g.addColorStop(0,'#ffb45155');g.addColorStop(1,'#e5ac5300');c.fillStyle=g;c.fillRect(-w*.5,-w*.5,w,w);c.restore();
  }
 }
 const flakes=new Path2D();
 c.strokeStyle=sand?'#ffdf965e':'#c6e5ff5a';c.lineWidth=sand?1:.86;c.fillStyle='#edffffbb';c.beginPath();
 for(let i=0;i<w*h/(kind==='rain'?1540:1250);i++){
  const flake=kind==='snow'||sleet&&i%2===0,z=hash(i,1,15)+.4;
  const x=(hash(i,2,57)*w+t*z*(sand?450:79))%w,y=(hash(i,2,7)*h+t*z*(sand?24:flake?sleet?207:73:522))%h;
  if(flake){const u=x+6*Math.sin(i+t);flakes.moveTo(u+z,y);flakes.arc(u,y,z,0,Math.PI*2)}
  else {c.moveTo(x,y);c.lineTo(x+(sand?17:2)*z,y+(sand?1+Math.sin(t*3+i):11)*z)}
 }c.stroke();c.fill(flakes);c.restore();
}