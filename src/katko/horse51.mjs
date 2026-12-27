import {drawBanner39} from './banner39.mjs';

// Hoist centre and first helmet row in each 192 px ride painting. Cut once,
// before mip generation, so neither the enemy pick mask nor the shadow carries
// a second pennant. The lower staff remains in the rider's hand.
const sockets=[[96,40],[60,38],[44.5,36],[60,38],[66,40],[54,36],[56,36],[58,37]];
export function unflag51(image,dir){
  const body=document.createElement('canvas');
  body.width=image.width;body.height=image.height;
  const y=sockets[dir][1];
  body.getContext('2d').drawImage(image,0,y,body.width,body.height-y,0,y,body.width,body.height-y);
  return body;
}

// One staging pair shared by all mounts, no pixel readbacks. Compose the cloth
// with this exact gait frame, then project its alpha from the hoof line.
const size=384, unit=300, root=342;
function layer(){
  const cv=document.createElement('canvas');cv.width=cv.height=size;
  return cv.getContext('2d');
}
let pose,mask;
export function mounted51(c,im,h,time,wind,dir,sun,owner,people,flag51,drawBody){
  pose??=layer();mask??=layer();
  pose.clearRect(0,0,size,size);
  pose.save();pose.translate(size/2,root);
  const lift=drawBody(pose,unit);
  const [x,y]=sockets[dir];
  pose.translate((x-im.width/2)*unit/im.height,((y+2)/im.height-1-lift)*unit);
  if(dir>=3&&dir<=6)pose.scale(-1,1);
  drawBanner39(pose,0,0,unit*.293,time,wind,owner,people,flag51);
  pose.restore();

  mask.globalCompositeOperation='copy';
  mask.drawImage(pose.canvas,0,0);
  mask.globalCompositeOperation='source-in';
  mask.fillStyle='#100d20';mask.fillRect(0,0,size,size);
  const scale=h/unit,dx=sun?.x??.27,dy=sun?.y??-.13;
  // The terrain uniform is scaled for distant props. Let a mounted figure
  // cast closer to its standing height, bounded at low solar angles.
  const reach=Math.min(2.85,1.05/Math.max(.01,Math.hypot(dx,dy)));
  c.save();c.scale(scale,scale);
  c.save();
  c.imageSmoothingQuality='high';
  c.globalAlpha*=.48;
  c.transform(1,0,-dx*reach,-(dy<0?-1:1)*Math.max(.09,Math.abs(dy)*reach),0,0);
  c.drawImage(mask.canvas,-size/2,-root);
  c.restore();
  c.drawImage(pose.canvas,-size/2,-root);
  c.restore();
}
