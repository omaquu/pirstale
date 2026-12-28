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
function seated(dir,look){
  const [view,width,x,y]=views[angles[dir]],c=surface(width);
  c.scale(mirror(dir),1);
  seatLegs(c,view);
  const rear=dir>=5;
  if(rear){
    // Dye the back of the cloak only; keep the painting's woven highlights.
    c.save();c.beginPath();c.moveTo(x-15,y-35);c.lineTo(x+13,y-35);c.lineTo(x+17,y+14);
    c.quadraticCurveTo(x,y+21,x-20,y+14);c.closePath();c.clip();
    c.fillStyle=look.palette[2];c.fillRect(x-21,y-36,42,60);c.restore();
  }
  sprite(c,look,rear,x,y-1,view===0?49:52,58);
  if(rear){
    c.globalCompositeOperation='source-atop';c.fillStyle=look.palette[2]+'78';c.fillRect(x-31,y-32,62,50);
    c.fillStyle=look.palette[0]+'59';c.fillRect(x-28,y-64,56,32);
  }
  return c.canvas;
}
export function dress63(legacy,dir,look){
  if(!sheets64.scouts64||!sheets64.saddles64||!sheets64.stirrups65)return legacy;
  const key=`${dir}/${look.id}/${look.mode}`;
  if(cache.has(key))return cache.get(key);
  const [view,w,x]=views[angles[dir]],c=surface(w),tile=c.canvas;
  tile.steed64=steed(dir);tile.rider64=seated(dir,look);
  tile.staff64=[mirror(dir)*(x-22),46];
  const paint=img=>c.drawImage(img,-w/2,0,w,192);
  paint(tile.steed64);paint(tile.rider64);
  // In the forward views the horse's ears and mane pass in front of the hands.
  if(view===1||view===2){
    c.save();c.scale(mirror(dir),1);c.clip(new Path2D(view===2?
      'M-10 67H12L10 102L16 116H-15L-9 97Z':'M26 68H54V120H5L9 99Z'));
    c.scale(mirror(dir),1);paint(tile.steed64);c.restore();
  }
  if(cache.size>=24)cache.delete(cache.keys().next().value);
  cache.set(key,tile);return tile;
}
