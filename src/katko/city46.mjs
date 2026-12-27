// The two embroidered standards, unit cameos and court frame use only
// Pirstale's existing paintings. No additional hit layer or formation state.
import {fallen51} from './revival51-state.mjs';
import {heroTag47} from './city47.mjs';
import {rank46} from './rank46.mjs';
import {gold,light,mint,image} from './ink35.mjs';
import {center,mid,over,gradient,metal,plate,bind} from './table42.mjs';

// A mirrored leaf knot in the brass inlay. The scale follows the embroidery,
// never the panorama aspect ratio.
function leaf(c,x,y,size,dir){
  c.save();c.translate(x,y);c.scale(dir*size,size);
  c.strokeStyle=metal(c,-6,12);c.lineWidth=1.35;
  c.beginPath();c.moveTo(0,0);c.bezierCurveTo(8,-10,16,9,23,0);
  c.bezierCurveTo(27,-6,17,-6,20,-1);c.moveTo(3,-2);
  c.bezierCurveTo(11,7,16,-7,31,0);c.lineTo(41,0);c.stroke();
  c.fillStyle='#ffe2a1';c.beginPath();c.moveTo(0,-4);c.lineTo(3,0);
  c.lineTo(0,4);c.lineTo(-3,0);c.closePath();c.fill();c.restore();
}
export function rankBar46(s,u,r,role,n,amount){
  const {c,txt}=u,{x,y,w,h}=r,cy=mid(r),cx=center(r),hot=over(s,r);
  c.fillStyle=gradient(c,y,h,hot?'#ad4734':'#76202a','#440d1d','#2d0911');
  c.fillRect(x,y,w,h);
  c.fillStyle=metal(c,y,h);c.fillRect(x,y,w,1);c.fillRect(x,y+h-1,w,1);
  const f=Math.min(19,h*.75);
  if(w<225){
    txt(role,x+(w>155?26:5),cy,f,light,'left',w*.3,true);
    txt('Lähtöpaikat  ›',x+w-5,cy,f*.84,hot?light:gold,'right',w*.52,true);
    return;
  }
  txt(role,x+27,cy,f,light,'left',w*.21,true);
  txt(`${n}/7  ·  ${amount}`+(w>=435?' yksikköä':''),x+36+f*3.1,cy,f*.84,gold,'left',w*.31);
  if(w>480)for(const d of [-1,1])leaf(c,cx,cy,Math.min(1.48,h*.062),d);
  txt('Lähtöpaikat  ›',x+w-9,cy,f*.86,hot?light:gold,'right',w*.33,true);
}
// The recessed seat and inactive rank have no hits, previews or drop lanes.
export function away47(s,u,v){
  const {c,txt}=u,{area,header}=v.rows[1];
  const title='Retkellä · Näytä kartalla',hot=over(s,header);
  c.save();
  plate(c,area,gradient(c,area.y,area.h,'#18070dba','#31091066'),'#a16e4660',3);
  for(const d of [-1,1])leaf(c,center(area),mid(area),Math.min(area.w/180,1.3),d);
  plate(c,header,gradient(c,header.y,header.h,hot?'#963a3a':'#5f1c29','#2d0911'),metal(c,header.y,header.h),3);
  txt(title+'  ›',center(header),mid(header),Math.min(18,header.h*.75),hot?light:gold,'center',header.w-8,true);
  bind(u,header,title,()=>{s.exchange40=null;s.reserveOpen43=false;s.swap()});
  c.restore();
}
// The frame never covers the name, HP, stats or serial of the actual print.
function captain46(s,u,p){
  const {c,txt}=u,{r,hot}=p,{cx,cy,printW:w,printH:h,label}=r;
  const down=!p.empty&&fallen51(s.g,p.id);
  const scout=p.role==='Retki',color=down?'#ff9b80':scout?mint:gold;
  c.save();c.translate(cx,cy);c.rotate(r.angle);
  c.shadowColor='#10050ce0';c.shadowBlur=Math.min(14,w*.1);c.shadowOffsetY=3;
  plate(c,{x:-w/2,y:-h/2,w,h},'#241523',hot?light:color,w*.07);
  c.shadowColor='transparent';
  if(p.empty)txt('+',0,0,w*.45,gold,'center');
  else {
    u.face(p.id,true,-w/2,-h/2,w,null);
    if(down){
      plate(c,{x:-w/2,y:-h/2,w,h},'#17091788',color,w*.07);
      plate(c,{x:-w/2,y:-h*.09,w,h:h*.18},'#4a111bf5',gold,3);
      txt('Majatalo ›',0,0,w*.13,light,'center',w*.93,true);
    }
  }
  c.restore();
  const tag=p.empty?'Valitse':heroTag47(s.g,p.id);
  const role=down?'Kaatunut':p.role;
  plate(c,label,gradient(c,label.y,label.h,hot?'#813039':'#481523','#1a0c14'),hot?light:'#a87945',4);
  const small=label.w<101,fs=Math.min(16,small?label.h*.45:label.h*.58);
  if(small){
    txt(role,center(label),label.y+label.h*.26,fs,color,'center',label.w-3,true);
    txt(tag,center(label),label.y+label.h*.75,fs,light,'center',label.w-3);
  }else{
    txt(role,label.x+label.w*.24,mid(label),fs,color,'center',label.w*.46,true);
    txt(tag,label.x+label.w*.74,mid(label),fs*.94,light,'center',label.w*.48);
  }
  p.raised=r;
}
export function tile46(s,u,p){
  if(p.hero)return captain46(s,u,p);
  const {c,txt}=u,{r,hot,selected,empty}=p;
  const x=r.x+2,y=r.y+2,w=r.w-4,h=r.h-4;
  const glow=hot||selected,trim=selected?mint:hot?'#fff5b4':metal(c,y,h);
  const cx=center(r),cy=mid(r);
  c.save();
  if(selected&&s.drag40)c.globalAlpha=.4;
  c.fillStyle='#120809';c.fillRect(x-1,y-1,w+2,h+2);
  if(empty){
    const wood=image('table42');
    if(wood)c.drawImage(wood,180+(p.i??0)*140,180,145,140,x,y,w,h);
    c.fillStyle=gradient(c,y,h,glow?'#8f442780':'#190610ca','#300e1688','#150512c4');
    c.fillRect(x,y,w,h);
    txt('+',cx,cy,Math.min(w*.61,h*.63,37),hot?light:'#e6b577','center');
  }else{
    c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
    u.sprite(p.id,x,y,w,h,true);
    c.fillStyle=gradient(c,y,h,'#17081633','#13020900','#14000b00','#1d06099e');
    c.fillRect(x,y,w,h);
  }
  if(p.from>=0){
    const d=Math.min(20,h*.38,w*.4);
    c.fillStyle='#1f0911d5';c.fillRect(x,y,d,d);
    txt(p.i+1,x+d/2,y+d/2,Math.min(14,d*.81),gold,'center',d-1,true);
  }
  if(!empty&&s.g.strategy46){
    const level=rank46(s.g,p.id,p.from===-1?'reserve':p.from?'scout':'guard');
    const size=Math.min(15,w*.22,h*.3),sw=Math.min(w*.67,size*level+6);
    c.fillStyle='#1f0911e0';c.fillRect(x+w-sw,y,sw,size+4);
    txt('★'.repeat(level),x+w-sw/2,y+size*.5+2,size,gold,'center',sw-3);
  }
  c.lineWidth=glow?2:1;c.strokeStyle=trim;
  c.strokeRect(x+.5,y+.5,w-1,h-1);
  if(w>55&&h>45){
    c.strokeStyle=glow?'#fff2b7':'#ecca87a0';c.lineWidth=1;
    for(const a of [-1,1]){
      c.save();c.translate(a<0?x+w:x,y);c.scale(a,1);
      c.beginPath();c.moveTo(3,15);c.quadraticCurveTo(4,4,15,3);c.stroke();c.restore();
    }
  }
  c.restore();
  // The existing pointerdown handler freezes this centre and translates the
  // original card by the pointer delta, regardless of where it was grabbed.
  if(p.drag)p.drag.print={x:cx,y:cy,w:Math.min(w,h*.95),angle:0};
  p.raised=r;
  p.info=p.badge;
}

// Draw on the viewport, not on the scrolling registration plate. This keeps
// the outer edge fixed while the painted town, workers and hits pan together.
export function rim46(c,w,h){
  c.save();
  const size=Math.min(1.2,w/840,h/410);
  // The host continues the painted sky above the city. Leave its top edge open.
  c.beginPath();c.rect(0,5,w,Math.max(0,h-5));c.clip();
  c.strokeStyle='#270b14';c.lineWidth=4;c.strokeRect(0,0,w,h);
  c.strokeStyle='#e7bd77';c.lineWidth=1;c.strokeRect(2.5,2.5,w-5,h-5);
  c.strokeStyle='#4a2316';c.strokeRect(3.5,3.5,w-7,h-7);
  if(size>.6){
    for(const dir of [-1,1]){
      c.save();c.translate(dir>0?6:w-6,h-6);c.scale(dir,-1);
      leaf(c,4,3,size,1);c.rotate(Math.PI/2);leaf(c,4,-3,size,1);c.restore();
    }
  }
  c.restore();
}