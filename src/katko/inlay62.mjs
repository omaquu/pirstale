// Kätkö commands use the same walnut as the recruiting table. The texture
// never supplies a hit box, a caption or state: those stay with the control.
import {image,light} from './ink35.mjs';
import {metal,gradient,over,bind} from './table42.mjs';
import {icon} from './ornament36.mjs';

const stains={wood:'#3011074a',wine:'#71142388',pine:'#10454191',dim:'#110c11ba'};
export function inlay62(c,{x,y,w,h},hot=false,tone='wood'){
  if(w<6||h<6)return;
  const oak=typeof ART!=='undefined' && image('fort42walnut');
  c.save();c.translate(x,y);
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='low';
  c.fillStyle='#160b09';c.fillRect(0,0,w,h);
  c.fillStyle='#673617';c.fillRect(1,1,w-2,h-2);
  if(oak){
    const sw=Math.min(oak.width,oak.height*w/h),sh=sw*h/w;
    c.drawImage(oak,(oak.width-sw)*.5,(oak.height-sh)*.47,sw,sh,1,1,w-2,h-2);
  }
  c.fillStyle=stains[tone];c.fillRect(1,1,w-2,h-2);
  c.fillStyle=gradient(c,0,h,'#120808cc','#ffc97028','#1e080516','#1307075e','#0f0404da');
  c.fillRect(1,1,w-2,h-2);
  if(hot){c.fillStyle='#ffae3936';c.fillRect(1,1,w-2,h-2)}
  const trim=metal(c,0,h);
  c.lineWidth=1;c.strokeStyle=hot?'#ffde87':trim;
  c.strokeRect(1.5,1.5,w-3,h-3);
  c.strokeStyle='#160904ab';c.strokeRect(2.5,2.5,w-5,h-5);
  if(w>=64&&h>=25){
    // Recessed gold fillets and small wedge-shaped corner clasps.
    c.fillStyle=trim;
    for(const i of [0,1])for(const j of [0,1]){
      c.save();c.translate(i?w-2:2,j?h-2:2);c.scale(i?-1:1,j?-1:1);
      c.beginPath();c.moveTo(0,0);c.lineTo(9,0);c.lineTo(4,2);c.lineTo(0,6);c.fill();
      c.fillStyle='#fff0b5';c.fillRect(1,1,1.4,1.4);c.restore();
    }
  }
  c.restore();
}

export function seal62(c,symbol,x,y,d,color){
  c.save();c.translate(x,y);c.scale(d/24,d/24);
  const disk=(r,fill)=>{c.fillStyle=fill;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill()};
  disk(12,'#150c0b');disk(11,metal(c,-11,22));
  disk(9.7,gradient(c,-10,20,'#38241b','#17121a','#48331d'));
  if(symbol==='compass'){
    for(let i=0;i<8;i++){
      const n=i%2?5:8;
      for(const side of [-1,1]){
        c.beginPath();c.moveTo(0,0);c.lineTo(0,-n);c.lineTo(side*2,-2);c.closePath();
        c.fillStyle=side>0?'#b47a3e':'#ffe6a1';c.fill();
      }
      c.rotate(Math.PI/4);
    }
    c.rotate(.52);c.fillStyle='#f95a39';c.beginPath();c.moveTo(0,-9);c.lineTo(2,1);c.lineTo(-2,1);c.fill();disk(1.8,color);
  }else icon(c,symbol,0,0,17,color);
  c.restore();
}
export function woodenAction62(s,u,r,title,fn){
  inlay62(u.c,r,over(s,r));
  u.txt(title,r.x+r.w/2,r.y+r.h/2,Math.min(15,r.h*.45),light,'center',r.w-15,true);
  bind(u,r,title,fn);
}
