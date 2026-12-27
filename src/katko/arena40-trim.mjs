// Cache the costly metalwork at the current backing resolution. Never cache
// hit closures, moving previews, tooltips or a whole previous game state.
import {ink,surface} from './ink35.mjs';
const stores=new WeakMap();
export function trim40(u,s){
  const {c}=u,{a,d}=c.getTransform();
  let memo=stores.get(c);
  if(!memo||memo.w!==u.W||memo.h!==u.H||memo.a!==a||memo.d!==d){
    memo={w:u.W,h:u.H,a,d,slots:new Map()};stores.set(c,memo);
  }
  let n=0;
  function cache(key,x,y,w,h,draw){
    const index=n++,left=Math.floor(x*a)-2,top=Math.floor(y*d)-2;
    const width=Math.ceil((x+w)*a)-left+2,height=Math.ceil((y+h)*d)-top+2;
    const stamp=[key,x,y,w,h].join(':');
    let item=memo.slots.get(index);
    if(!item||item.stamp!==stamp){
      const cv=item?.cv??surface(width,height);
      if(cv.width!==width||cv.height!==height){cv.width=width;cv.height=height}
      const part=ink(cv,{g:s.g,reduce:s.reduce});
      part.c.setTransform(a,0,0,d,-left,-top);
      part.c.clearRect(x-4,y-4,w+8,h+8);
      draw(part);memo.slots.set(index,item={cv,stamp});
    }
    // Tiles are already at backing resolution; retain the HUD translation.
    const {e,f}=c.getTransform();
    c.save();c.resetTransform();c.drawImage(item.cv,left+e,top+f);c.restore();
  }
  function plate(x,y,w,h,tone=0){
    cache('plate'+tone,x,y,w,h,v=>v.plate(x,y,w,h,tone));
  }
  function button(x,y,w,h,title,fn,on=false,sz=14){
    const hot=s.mx>=x&&s.mx<x+w&&s.my>=y&&s.my<y+h;
    plate(x,y,w,h,!fn?3:on?1:hot?2:0);
    u.txt(title,x+w/2,y+h/2,sz,!fn?'#9895a1':on?'#ffd894':'#fff5de','center',Math.max(1,w-18));
    u.hit(x,y,w,h,title,fn);
  }
  return {...u,cache,plate,button};
}