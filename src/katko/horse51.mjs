import {drawBanner39} from './banner39.mjs';
import {sky41} from './cycle41.mjs';

// Shade the assembled painting (including its banner), never a rectangular
// patch of terrain. Source-atop preserves the original translucent silhouette.
function lightPose(c,hour){
  if(!Number.isFinite(hour))return 0;
  const {night,dusk,dawn}=sky41(hour), warm=dawn+dusk;
  if(night||warm){
    const light=c.createLinearGradient(0,40,0,root);
    light.addColorStop(0,`rgba(132,182,242,${night*.27})`);
    light.addColorStop(.35,`rgba(27,42,87,${night*.38})`);
    light.addColorStop(1,`rgba(10,18,53,${night*.61})`);
    c.globalCompositeOperation='source-atop';
    c.fillStyle=light;c.fillRect(0,0,size,size);
    if(warm){
      const sunset=c.createLinearGradient(dawn>dusk?60:320,50,dawn>dusk?320:60,290);
      sunset.addColorStop(0,`rgba(255,173,85,${warm*.38})`);
      sunset.addColorStop(1,'#d8523100');
      c.fillStyle=sunset;c.fillRect(0,0,size,size);
    }
    c.globalCompositeOperation='source-over';
  }
  return night;
}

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
export function mounted51(c,im,h,time,wind,dir,sun,owner,people,flag51,drawBody,hour){
  pose??=layer();mask??=layer();
  pose.clearRect(0,0,size,size);
  pose.save();pose.translate(size/2,root);
  const lift=drawBody(pose,unit);
  const [x,y]=sockets[dir];
  const [staffX,staffY]=im.staff64??[x-96*im.width/im.height,y+2];
  pose.translate(staffX/192*unit,(staffY/192-1-lift)*unit);
  if(im.staff64){
    pose.fillStyle='#37221b';pose.fillRect(-2,0,4,unit*.277);
    pose.fillStyle='#e7b975';pose.fillRect(-1,0,1.3,unit*.277);
    if(staffX<0)pose.scale(-1,1);
  }else if(dir>=3&&dir<=6)pose.scale(-1,1);
  drawBanner39(pose,0,0,unit*.293,time,wind,owner,people,flag51);
  pose.restore();

  const night=lightPose(pose,hour);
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
  c.globalAlpha*=.48-.22*night;
  c.transform(1,0,-dx*reach,-(dy<0?-1:1)*Math.max(.09,Math.abs(dy)*reach),0,0);
  c.drawImage(mask.canvas,-size/2,-root);
  c.restore();
  c.drawImage(pose.canvas,-size/2,-root);
  c.restore();
}
