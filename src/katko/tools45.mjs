import {image} from './ink35.mjs';
import {fan42} from './deck41.mjs';
import {bind,gradient,metal,over} from './table42.mjs';

// tools45.webp: original GPT Image 2 still lifes, matted and packed 3 × 3,
// 192 px per cell. The last two cells are the village and its upgraded keep.
const tools=[
  ['Rakenna','build'],['Muurit','walls'],['Kidepaja','craft'],['Tuotanto','production'],
  ['Värvää','train41'],['Kasarmi','cards'],['Puolustus','defense'],['Kylä','keep'],['Päälinna','keep'],
];

// One recessed shelf per row. The grain and brass moulding run past the
// individual tools; only the names sit on a raised lip.
function shelf(c,x,y,w,h,lip){
  const wood=image('table42');
  c.fillStyle='#160907';c.fillRect(x,y+1,w,h-1);
  if(wood)c.drawImage(wood,180,302,1260,152,x+1,y+1,w-2,h-3);
  c.fillStyle=gradient(c,y,h,'#160806e8','#260f09ac','#100708e6');
  c.fillRect(x,y+1,w,h-2);
  c.fillStyle=gradient(c,y+h-lip,lip,'#3b1a10e0','#1b0c0af7','#2d140de8');
  c.fillRect(x,y+h-lip,w,lip-1);
  c.fillStyle='#b17b42';c.fillRect(x,y+h-lip,w,1);
  c.strokeStyle=metal(c,y,h);c.lineWidth=1;c.strokeRect(x+.5,y+.5,w-1,h-2);
  if(h>=50){
    c.fillStyle=gradient(c,y,3,'#fff4bf','#a26a34','#573113');c.fillRect(x,y,w,3);
    c.fillStyle=gradient(c,y+h-3,3,'#ba8542','#83471e','#2f170d');c.fillRect(x,y+h-3,w,3);
  }
}

function tool(u,hit,index,hot,inline,font,lip){
  const {c,txt}=u,{x,y,w,h}=hit,name=tools[index][0];
  const main=index===4,active=hot||main;
  const d=inline?Math.min(h-2,w*.31):Math.min(h-lip-(h>=50?3:1),w*.88);
  const cx=x+(inline?d/2+1:w/2),cy=y+(inline?h:h-lip)/2;
  if(active){
    c.fillStyle=main?gradient(c,y,h,'#671710','#ad3418','#5a0d0e'):'#ffb53b38';
    c.fillRect(x+1,y+1,w-2,h-3);
  }
  // Paired fine cuts in the timber, with a bright edge on the light side.
  c.fillStyle='#110605df';c.fillRect(x,y+2,1,h-5);
  c.fillStyle='#dda15d66';c.fillRect(x+1,y+2,1,h-5);
  if(!inline){
    const r=d*.55,glow=c.createRadialGradient(cx,cy,0,cx,cy,r);
    glow.addColorStop(0,active?'#ffcd68c0':'#edb97469');glow.addColorStop(1,'#ffb94700');
    c.fillStyle=glow;c.fillRect(x+1,y+1,w-2,h-lip-1);
    if(active){
      c.fillStyle=hot?'#974218':'#74160c';c.fillRect(x+1,y+h-lip,w-2,lip-1);
      c.fillStyle='#ffd680';c.fillRect(x,y+h-lip,w,1);
    }
    if(d>=27){
      // Open brass brackets with a faceted pin on each side of the print.
      const rim=metal(c,cy-d/2,d),pin=Math.min(3,d*.048);
      c.strokeStyle=rim;c.lineWidth=1;c.fillStyle=rim;
      for(const sign of [-1,1]){
        const a=sign<0?Math.PI:0,dx=cx+sign*d*.51;
        c.beginPath();c.arc(cx,cy,d*.51,a-1.03,a+1.03);c.stroke();
        c.beginPath();c.moveTo(dx,cy-pin*2);c.lineTo(dx+pin,cy);
        c.lineTo(dx,cy+pin*2);c.lineTo(dx-pin,cy);c.closePath();c.fill();
      }
    }
  }
  const art=image('tools45');
  if(art){
    const size=hot?Math.min(d*1.08,w-2,h-2):d;
    c.drawImage(art,index%3*192,Math.floor(index/3)*192,192,192,
      cx-size/2,Math.max(y,cy-size/2),size,size);
  }
  if(active){
    c.lineWidth=hot?1.7:1;c.strokeStyle=hot?'#fff5b4':'#ffce67';
    c.strokeRect(x+1,y+1,w-2,h-3);
  }
  const left=inline?d+1:0,gap=inline?1:Math.min(9,w*.1);
  txt(name,x+(w+left)/2,y+h-lip/2,font,active?'#fff4bf':'#fff4de','center',w-left-gap,w-left>=69);
}

// On short landscape screens the first/last tilted print can extend beyond
// its lane. Keep names clear without moving the card or its input bounds.
function clearance(v,group,area){
  if(v.phone)return area;
  const f=fan42(v,group,group?6:0,0),edge=f.h*Math.abs(Math.sin(f.angle))/2+2;
  const cover=Math.max(0,group?f.x+f.w+edge-area.x:area.x+area.w-f.x+edge);
  return {x:area.x+(group?cover:0),y:area.y,w:area.w-cover,h:area.h};
}

export function tools45(s,u,v){
  const {nav,tools:side,phone}=v;
  const {c}=u;
  // Bilinear sampling: avoid a full atlas resample on each tiny shelf or icon.
  c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='low';
  for(const [group,bank] of [nav,side].entries()){
    const area=v.city46?bank:clearance(v,group,bank);
    const normal=v.city46||phone||!group?4:2;
    // On a very short landscape phone, pair the print and name horizontally
    // rather than squeezing eight-letter words into 23 logical pixels.
    const narrow=phone ? v.city46 && area.w/normal<44 : area.w/normal<40;
    // Never stack four tiny lines in the short strip between drawer and fold.
    const cols=narrow && area.h*normal/8>=13 ? normal/2 : normal;
    const w=area.w/cols,h=area.h*cols/4,inline=narrow||h<23||(v.city46&&h<=39&&w>=68);
    const font=Math.max(10,Math.min(18,h*(inline?.58:.256),w*.235));
    const lip=inline?h:Math.ceil(font*1.4);
    for(let i=0;i<4;i++){
      const x=area.x+i%cols*w,y=area.y+Math.floor(i/cols)*h;
      const index=group===1&&i===3&&s.g.level.castle>1?8:group*4+i;
      const [name,tab]=tools[index],hit={x,y,w,h};
      if(i%cols===0)shelf(c,x,y,area.w,h,lip);
      const hover=over(s,hit);
      if(hover&&(w<45||h<20))s.tip=name;
      tool(u,hit,index,hover||(!s.m&&!s.drag40&&s.focus===s.areas.length),inline,font,lip);
      bind(u,hit,name,()=>{
        s.exchange40=null;s.reserveOpen43=false;
        if(tab==='build')s.build40();
        else if(tab==='keep')s.open('house','castle',s.g.plots.castle);
        else s.open(tab);
      });
    }
  }
  c.restore();
}
