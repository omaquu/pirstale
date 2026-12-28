import {known} from './vision.mjs';
import {coords} from './land.mjs';

// A little fog beside a road is useful. A viewport filled with fog is not.
// This limits the camera alone; it never reveals a tile or spends movement.
export function chartVisible63(g,x,y){
  const a=Math.round(x),b=Math.round(y);
  if(known(g,a,b))return true;
  for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){
    if((i-x)**2+(j-y)**2<=1.21 && known(g,i,j))return true;
  }
  return false;
}
export function pan63(g,view,x,y){
  if(g.strategy46 && g.chart && !chartVisible63(g,x,y)){
    if(!chartVisible63(g,view.x,view.y)){
      [view.x,view.y]=coords(g.at);return;
    }
    let lo=0,hi=1;
    for(let i=0;i<10;i++){
      const p=(lo+hi)*.5;
      if(chartVisible63(g,view.x+(x-view.x)*p,view.y+(y-view.y)*p))lo=p;
      else hi=p;
    }
    x=view.x+(x-view.x)*lo;y=view.y+(y-view.y)*lo;
  }
  view.x=x;view.y=y;
}
