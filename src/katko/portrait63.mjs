import {badge51} from './banner39.mjs';
// Two independent transparent paintings. Compose once, before gait deformation,
// so rider, tack, shadow and occlusion always share the very same pose.
export const sheets64 = {};
const prints = ['halla','otava','kaiku','pihka','naava','rauta','sointu','luoto','sara','kajo','vaski','sumu'];
// Atlas cell, canvas width, saddle offset from centre, height of the waist.
const views = [[0,154,0,108],[1,112,-6,105],[2,86,0,104],[3,112,5,102],[4,84,0,101]];
const angles = [0,1,2,1,0,3,4,3];
const mirror = dir => dir>=3 && dir<=5 ? -1 : 1;
const cache = new Map(), horses = new Map();
function surface(width){
  const tile=document.createElement('canvas');tile.width=2*width;tile.height=384;
  const c=tile.getContext('2d');c.scale(2,2);c.translate(width/2,0);
  return c;
}
function sprite(c,look,rear,x,y,w,h){
  const male=look.mode==='male';
  const n=rear?(male?15:14):male?12:look.mode==='female'?13:prints.indexOf(look.id);
  if(n<0||!sheets64.scouts64)return;
  c.drawImage(sheets64.scouts64,n%4*256,Math.floor(n/4)*256,256,256,x-w/2,y-h,w,h);
}
// Menu medallions use the same illustrations as the map, never a vector face.
export function portrait63(c,look){sprite(c,look,false,0,36,56,56)}
function steed(dir){
  if(horses.has(dir))return horses.get(dir);
  const [cell,width]=views[angles[dir]],c=surface(width);
  const side=cell===0,h=side?146:125;
  c.scale(mirror(dir),1);
  c.drawImage(sheets64.saddles64,cell%3*384,Math.floor(cell/3)*384,384,384,-h/2,side?57:67,h,h);
  horses.set(dir,c.canvas);return c.canvas;
}
// Hip, bent knee, heel and stirrup are one painting. These bounds are in
// saddle space (192 units high), not relative to the width of the Hero's cape.
function seatLegs(c,view){
  function leg(cell,left,top,width,height,flip=false){
    c.save();
    if(flip)c.scale(-1,1);
    c.drawImage(sheets64.stirrups65,cell%2*192,Math.floor(cell/2)*256,192,256,left,top,width,height);
    c.restore();
  }
  // The barrel hides the far leg except when looking straight along the spine.
  if(view===0)leg(0,-14,90,33,55);
  if(view===1)leg(1,-26,89,32,55);
  if(view===3)leg(3,0,89,32,54);
  if(view===2||view===4){
    for(const flip of [false,true]){
      if(view===2)leg(2,3,91,32,52,flip);
      else leg(3,1,90,28,52,flip);
    }
  }
}
// Continue the embroidered fabric from the original back painting. Keep the
// hem on its own transparent layer so its motion cannot bend legs or tack.
function mantle(dir,look){
  const [view,width,x,y]=views[angles[dir]],c=surface(width);
  const male=look.mode==='male', slant=view===3 ? -12 : 0;
  c.scale(mirror(dir),1);c.translate(x+(male?-5:-4),y-34);
  const hem=new Path2D('M-10 0 Q-13 19 -21 35 Q-18 33 -13 38 Q-8 42 -5 39 Q-1 44 5 41 Q11 43 14 37 Q17 38 20 34 Q12 19 10 0Z');
  c.transform(1,0,slant/63,1,0,0);
  // The neckline is fixed beneath the hair, with the original hem at the saddle.
  c.scale(1,1.5);
  c.save();c.clip(hem);
  // The shoulder artwork ends with a straight crop. Fan the centre panel
  // below the shoulders, avoiding the painted gauntlets on both sides.
  for(let i=0;i<88;i++){
    const t=i/88, w=23+23*t;
    c.drawImage(sheets64.scouts64,(male?768:512)+(male?42:60),768+111+t*137,93,2,-w/2,i/2,w,1);
  }
  c.globalCompositeOperation='source-atop';
  c.fillStyle=look.palette[2]+'66';c.fillRect(-24,0,48,44);
  if(look.crest!=null){
    c.save();c.translate(0,22);c.scale(mirror(dir)*.185,.127);
    const badge=badge51(look.crest);
    c.lineJoin='round';c.lineWidth=7;c.strokeStyle='#401b15';c.stroke(badge);
    c.fillStyle='#ffe195';c.fill(badge,'evenodd');c.restore();
  }
  const folds=c.createLinearGradient(-21,0,21,0);
  for(const [t,col] of [[0,'#1b091392'],[.12,'#ffc79446'],[.24,'#180b207a'],[.38,'#ffdea52c'],[.52,'#12061382'],[.71,'#ffd7a73b'],[.83,'#17091587'],[1,'#ffdea040']])folds.addColorStop(t,col);
  c.fillStyle=folds;c.fillRect(-24,0,48,44);
  c.restore();
  c.strokeStyle='#281421';c.lineWidth=1.2;c.stroke(hem);
  // Fade the join into the painted shoulders instead of outlining the seam.
  const join=c.createLinearGradient(0,0,0,5);
  join.addColorStop(0,'transparent');join.addColorStop(1,'#fff');
  c.globalCompositeOperation='destination-in';c.fillStyle=join;c.fillRect(-25,-2,50,48);
  c.globalCompositeOperation='source-over';
  c.strokeStyle=look.palette[3];c.lineWidth=.85;
  c.stroke(new Path2D('M-18 32Q-15 32 -12 35Q-8 38 -5 36Q-1 41 5 38Q10 40 14 34L18 33'));
  // Cut the moving fabric around the painted locks so the hair stays in front.
  if(!male){
    c.save();c.resetTransform();c.scale(2,2);c.translate(width/2,0);c.scale(mirror(dir),1);
    c.translate(x-26,y-59);c.scale(52/256,58/256);
    c.globalCompositeOperation='destination-out';c.fillStyle='#000';
    c.fill(new Path2D('M50 0H147L149 101L139 128L135 157L124 170L120 188L106 197L110 177L96 189L95 173L79 190L80 168L70 148L76 125L60 112Z'));
    c.restore();
  }
  return c.canvas;
}
function seated(dir,look){
  const [view,width,x,y]=views[angles[dir]],c=surface(width);
  c.scale(mirror(dir),1);
  seatLegs(c,view);
  const rear=dir>=5;
  sprite(c,look,rear,x,y-1,view===0?49:52,58);
  if(rear){
    c.globalCompositeOperation='source-atop';c.fillStyle=look.palette[2]+'66';c.fillRect(x-31,y-32,62,31);
    c.fillStyle=look.palette[0]+'59';c.fillRect(x-28,y-64,56,32);
  }
  return c.canvas;
}
export function dress63(legacy,dir,look){
  if(!sheets64.scouts64||!sheets64.saddles64||!sheets64.stirrups65)return legacy;
  const key=`${dir}/${look.id}/${look.mode}/${dir>=5?look.crest??'-':'-'}`;
  if(cache.has(key))return cache.get(key);
  const [view,w,x]=views[angles[dir]],c=surface(w),tile=c.canvas;
  tile.steed64=steed(dir);tile.rider64=seated(dir,look);
  tile.staff64=[mirror(dir)*(x-22),46];
  const paint=img=>c.drawImage(img,-w/2,0,w,192);
  paint(tile.steed64);paint(tile.rider64);
  if(dir>=5){
    tile.cape67=mantle(dir,look);
    const under=surface(w);under.drawImage(tile,-w/2,0,w,192);tile.under67=under.canvas;
    paint(tile.cape67);
    const body=tile.rider64.getContext('2d');
    body.save();body.resetTransform();body.globalCompositeOperation='source-over';
    body.drawImage(tile.cape67,0,0);body.restore();
  }
  // In the forward views the horse's ears and mane pass in front of the hands.
  if(view===1||view===2){
    c.save();c.scale(mirror(dir),1);c.clip(new Path2D(view===2?
      'M-10 67H12L10 102L16 116H-15L-9 97Z':'M26 68H54V120H5L9 99Z'));
    c.scale(mirror(dir),1);paint(tile.steed64);c.restore();
  }
  if(cache.size>=24)cache.delete(cache.keys().next().value);
  cache.set(key,tile);return tile;
}
