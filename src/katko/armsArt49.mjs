import {image} from './ink35.mjs';

// Brass cartouches for the fortification handbook, in logical 64-pixel space.
export function armsArt49(c,cx,cy,d,key){
  // Original GPT Image 2 catapult, matted and padded to a 384 px WebP.
  // Retain the engraved symbol during decode and for legacy offline packs.
  const print=key==='engine49' && typeof ART!=='undefined' && image('catapult62');
  if(print){
    c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='low';
    c.drawImage(print,cx-d/2,cy-d/2,d,d);c.restore();return;
  }
  c.save();c.translate(cx,cy);c.scale(d/64,d/64);c.translate(-32,-32);
  const outline='#22141c',brass='#edc072';
  const polygon=(points,fill,edge=outline,w=1.6)=>{
    c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
    c.closePath();c.fillStyle=fill;c.fill();c.strokeStyle=edge;c.lineWidth=w;c.stroke();
  };
  const disc=(x,y,r,fill,edge=outline,w=2)=>{
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();c.strokeStyle=edge;c.lineWidth=w;c.stroke();
  };
  const shade=c.createLinearGradient(0,6,0,58);
  shade.addColorStop(0,'#42606b');shade.addColorStop(.58,'#997459');shade.addColorStop(1,'#362124');
  disc(32,32,29,shade,brass);c.lineJoin='round';
  c.clip();
  if(key==='engine49'){
    polygon([[6,40],[52,37],[59,43],[10,48]],'#bf7734');
    polygon([[11,39],[25,19],[43,39],[36,39],[25,27],[19,40]],'#dc9850');
    polygon([[11,12],[51,37],[48,41],[8,17]],'#ab642e');
    disc(26,24,4,brass);disc(13,13,7,'#5b6470');disc(11,11,2,'#ced4da','#ced4da',0.5);
    polygon([[4,13],[15,19],[19,17],[16,23],[6,21]],brass);
    for(const x of [17,47]){disc(x,46,9,'#74401d',outline,3);disc(x,46,7,'#38241e',brass,2);disc(x,46,3,brass);}
  }else{
    const level=Number(key.at(-1));
    if(level===1){
      for(let j=0;j<7;j++){
        const x=5+j*8, y=12+j%2*4;
        polygon([[x,55],[x,y+8],[x+4,y],[x+8,y+8],[x+8,55]],j%2?'#b87738':'#e0a45f');
      }
      for(const y of [26,42])polygon([[3,y],[61,y],[61,y+5],[3,y+5]],'#7a462e');
    }else{
      for(let j=0;j<5;j++)for(let i=0;i<6;i++){
        const x=i*13-6*(j%2),y=24+j*8;c.fillStyle='#382f36';c.fillRect(x,y,13,8);
        c.fillStyle=['#b5aea2','#827c7d','#d5c9ad'][(i+j*2)%3];c.fillRect(x,y,12,7);
        if(!j&&i%2===0)c.fillRect(x,y-7,11,7);
      }
      if(level===3)for(const x of [15,49]){
        polygon([[x-8,43],[x-8,18],[x+8,18],[x+8,43]],'#dccba9');
        polygon([[x-11,19],[x,4],[x+11,19]],'#a92b38');
        c.fillStyle=outline;c.fillRect(x-2,24,4,10);
      }
      disc(32,42,8,outline,brass);c.fillStyle=outline;c.fillRect(25,41,14,20);
    }
  }
  c.restore();
}
