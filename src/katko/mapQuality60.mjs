// World-only budget. Keep hit tests and the independent interface in CSS pixels.
// Avoid resizing on every pan start or transient shader compilation stall.
export function mapQuality60(){
  let tier=0,slow=0,fast=0,lastWidth,lastHeight;
  return (width,height,dpr,delta,active)=>{
    if(lastWidth!==width||lastHeight!==height){
      lastWidth=width;lastHeight=height;tier=slow=fast=0;
    }else if(active&&delta>0&&delta<125){
      slow=delta>23?slow+1:Math.max(0,slow-2);
      fast=delta<17.5?fast+1:0;
      if(slow>=24){tier=Math.min(2,tier+1);slow=fast=0}
      if(fast>=180){tier=Math.max(0,tier-1);slow=fast=0}
    }else slow=fast=0;
    const base=Math.min(Math.max(1,dpr||1),Math.sqrt(3_900_000/(width*height)));
    return Math.max(Math.min(base,.5),base*[1,.84,.7][tier]);
  };
}
