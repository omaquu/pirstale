import {inlay62,seal62} from './inlay62.mjs';
import {directions52,lightInfo52} from './wayfinder52.mjs';
import {image,gold,light,mint} from './ink35.mjs';
import {icon,bevel,rule} from './ornament36.mjs';
import {townPlate40} from './town35.mjs';

// Carved walnut, burnished brass and a matched pair of engraved leaves. Paint
// only on a print change; the compass, daylight and refill clocks stay live.
export function writingDesk(ui,w,h,v){
  const {c,u}=ui,{width,links,pad,size,split}=v;
  const grain=image('fort42walnut');
  u.rect(0,0,w,h,'#442719');
  if(grain){
    c.save();c.translate(w,0);c.rotate(Math.PI/2);
    c.drawImage(grain,0,0,grain.width,Math.min(grain.height,grain.width*w/h),0,0,h,w);
    c.restore();
  }
  const shade=c.createLinearGradient(0,0,w,0);
  for(const [t,tone] of [[0,'#090406f0'],[.11,'#1b080aa6'],[.52,'#170a0847'],[.9,'#12080898'],[1,'#080407ee']])shade.addColorStop(t,tone);
  u.rect(0,0,w,h,shade);bevel(c,0,0,w,h);
  const cx=width/2,cy=links+pad+size/2;
  c.save();c.translate(cx,cy);
  c.shadowBlur=9;c.shadowColor='#080408';c.fillStyle='#160c0a';
  c.beginPath();c.arc(0,0,size*.5,0,Math.PI*2);c.fill();c.restore();
  if(split||size<96)return;
  const leaf=new Path2D('M0 0 Q28 1 36 17 C26 7 20 16 15 9 C21 10 19 5 0 0 M0 0 Q1 28 17 36 C7 26 16 20 9 15 C10 21 5 19 0 0 M5 5 Q23 10 22 22 Q10 23 5 5 M10 10 Q18 18 19 19 Q17 12 10 10');
  const d=Math.min(1.12,size/215);
  for(const sx of [-1,1])for(const sy of [-1,1]){
    c.save();c.translate(cx+sx*(width/2-pad-2),cy+sy*(size/2-2));c.scale(-sx*d,-sy*d);
    const gilt=c.createLinearGradient(0,0,23,19);
    gilt.addColorStop(0,'#805025');gilt.addColorStop(.4,'#e1b572');gilt.addColorStop(1,'#674527');
    c.fillStyle=gilt;c.fill(leaf,'evenodd');c.strokeStyle='#ffdc8a92';c.lineWidth=.65;c.stroke(leaf);
    c.beginPath();c.moveTo(6,5);c.bezierCurveTo(19,5,39,7,48,1);c.moveTo(5,6);c.bezierCurveTo(5,19,7,39,1,48);c.stroke();
    c.restore();
  }
}

// A miniature dusk panorama under the map title, not a second map or a
// screenshot of a player's territory. All scenery is clipped to its plaque.
function hills(c,w,h){
  c.save();c.scale(w/180,h/40);
  const sky=c.createLinearGradient(0,0,0,40);
  sky.addColorStop(0,'#657c74');sky.addColorStop(.52,'#f3d089');sky.addColorStop(1,'#bf7949');
  c.fillStyle=sky;c.fillRect(0,0,180,40);
  c.fillStyle='#ffedb3';c.beginPath();c.arc(131,16,6,0,7);c.fill();
  for(const [color,path] of [
    ['#876953','M0 13 L47 5 78 21 99 14 114 23 123 17 128 21 144 7 149 13 154 12 180 19 V40 H0Z'],
    ['#f2cd96','M117 22 L123 17 127 21 122 19Z M133 18 L144 7 150 14 144 11 144 14 141 12Z'],
    ['#46534b','M0 16 Q80 19 113 28 Q136 24 153 18 L165 17 180 8 V40 H0Z'],
    ['#192f30','M0 35 L87 20 Q105 21 132 34 Q163 28 180 16 V40 H0Z']
  ]){c.fillStyle=color;c.fill(new Path2D(path))}
  const fir=new Path2D('M0 -20 L-3 -12 -1 -13 -5 -7 -2 -8 -6 -2 6 -2 2 -8 5 -7 1 -13 3 -12Z');
  for(const [x,y,k] of [[105,31,.6],[116,33,.37],[148,36,.48],[153,35,.71],[159,35,.54],[165,33,.95],[171,31,1.3],[178,29,1.1]]){
    c.save();c.translate(x,y);c.scale(k,k);c.fill(fir);c.restore();
  }
  c.restore();
}
function plaque(ui,item,x,y,w,h){
  const {s,c,u,hit}=ui,{active,symbol,name,run}=item;
  const wide=w>=140,mark=wide?Math.min(25,h*.6):0;
  c.save();c.translate(x,y);c.beginPath();c.rect(0,0,w,h);c.clip();
  const bg=townPlate40(s.g.people);
  if(active)hills(c,w,h);
  else if(bg)c.drawImage(bg,0,0,bg.width,Math.min(bg.height,bg.width*h/w),0,0,w,h);
  const stain=c.createLinearGradient(0,0,w,0);
  stain.addColorStop(0,active?'#102b28':'#35170f');stain.addColorStop(.53,active?'#11312deb':'#321610ec');
  stain.addColorStop(1,wide?'#0c090818':'#0c0908b9');
  u.rect(0,0,w,h,stain);bevel(c,0,0,w,h,active);
  if(wide)seal62(c,symbol,mark*.88,h/2,mark*1.24,active?mint:gold);
  u.txt(name,wide?mark*1.65:w/2,h*.51,Math.min(18,h*.425,w*.143),active?mint:light,
    wide?'left':'center',wide?w*.59:w-10,true);
  if(active)u.rect(1,4,2,h-8,mint);
  c.restore();hit(x,y,w,h,name,run);
}
export function navigation60(ui,v){
  const {s,c,u,hit}=ui,{pad,inner,linkH,paired,clockH,toolH,tools,rows,columns,roomy,font}=v;
  const [town,map,...other]=directions52(s);
  const w=paired?inner/2:inner;
  plaque(ui,town,pad,pad,w-1,linkH-1);
  plaque(ui,map,pad+(paired?w:0),pad+(paired?0:linkH),w,linkH-1);
  if(rows){
    u.rect(pad,tools,inner,rows*toolH,'#160b09a6');

    const width=inner/columns;
    for(const [i,{symbol,name,run}] of other.entries()){
      const x=pad+i%columns*width,y=tools+Math.floor(i/columns)*toolH;
      const d=Math.min(toolH*.54,width*.18),cx=columns===1?x+width*.16:x+d*.8;
      inlay62(c,{x,y,w:width,h:toolH});
      seal62(c,symbol,cx,y+toolH/2,d*1.18,gold);
      const a=cx+d*.75;
      u.txt(name,a,y+toolH*.51,font*(columns===1?1.1:.91),light,'left',x+width-a-4,columns===1);
      hit(x,y,width,toolH,name,run);
    }
  }
  const y=tools+rows*toolH,mid=y+clockH/2,clockW=Math.floor(inner*.46);
  rule(c,pad,y,inner);
  ui.sky={x:pad,y,w:clockW,h:clockH,font};
  hit(pad,y,clockW,clockH,'Vuorokaudenaika',()=>s.open('cycle41'));
  const title=roomy?(rows?'Piilota työkalut':'Näytä työkalut'):'Kätkön toiminnot';
  const x=pad+clockW,width=inner-clockW;
  inlay62(c,{x:pad,y,w:clockW,h:clockH});
  inlay62(c,{x,y,w:width,h:clockH},false,'wine');
  u.txt(roomy?(rows?'Työkalut  −':'Työkalut  +'):width>=76?'Toiminnot  ›':'Lisää  ›',x+width/2,mid,font,gold,'center',width-5,true);
  hit(x,y,width,clockH,title,()=>{
    if(!roomy)return s.open('routes52');
    s.foldRail52=!s.foldRail52;s.focus=-1;
  });
}
export function paintSky60(s,u,{x,y,w,h,font}){
  const sky=s.sun41,mark=w>=70;
  if(mark)icon(u.c,'time',x+font,y+h/2,font*1.2,gold);
  u.txt(sky?.time||'Kello',x+w*(mark?.61:.5),y+h/2,font,gold,'center',w*(mark?.65:.92));
}
export function skyHint60(s,u){
  if(s.sun41)s.tip=u.W>800?lightInfo52(s.sun41):s.sun41.name+' · Vain valaistus muuttuu';
}
