// On the ridge a flat stair under a curved curtain wall leaves daylight
// under both wings. Fit the culture's own painted rock and steps to the
// lower silhouette instead. Only the building itself remains pickable.
import {surface} from './relief.mjs';
import {scree42} from './town41Verge.mjs';

export function ridgeFoot42(sheet,race,frame,mask,castle){
 const [,,w,h,,,door,sill]=frame,cut=Math.floor(h*.69),pad=16;
 const row=race==='vale'?0:race==='elf'?1:2;
 const width=w+pad*2,height=h-cut+pad*2;
 const rock=surface(width,height).getContext('2d');
 const shadow=surface(width,height).getContext('2d');
 const rim=new Path2D(),seam=new Path2D();
 const gate=w*(castle?.072:.11),depth=h*(castle?.023:.033);
 for(let u=0;u<w;u++){
  let v=h-1;
  while(v>cut&&mask[v*w+u]<130)v--;
  if(v<=cut)continue;
  // Recede gently around each corner; never put the step under a wing
  // just because a tower's door is offset from the middle of the plate.
  const d=u-door,span=d<0?door:w-door;
  const lip=depth*(.83+.08*Math.sin(u*.27)+.05*Math.cos(u*.65));
  const toe=Math.min(sill+lip,Math.max(v+lip*.62,sill+lip-(sill-v)*.38));
  const a=Math.abs(d),f=(a-gate)/(span-gate);
  const src=a<gate?116+32*d/gate:d<0?84-67*f:148+67*f;
  const x=pad+u,y=v-cut,bottom=toe-cut;
  rock.drawImage(sheet,928+src,232*row+177,1,50,x,y-6,1,bottom-y+6);
  if(a>gate*.8)rim.rect(x,bottom-10,1,12);
  seam.rect(x,y-5,1,7);
 }
 // Break up the plinth edge where the two wings climb the hillside.
 // Vary the width and depth; leave the central approach completely open.
 rock.imageSmoothingQuality='high';
 const rubble=castle?[[.07,.20,1],[.18,.13,0],[.29,.17,1],[.37,.08,0],
                       [.65,.11,0],[.79,.19,1],[.93,.18,0]]:
                      [[.08,.24,0],[.22,.16,1],[.82,.20,0],[.93,.17,1]];
 for(const [f,size,brush] of rubble){
  const d=Math.abs(f*w-door);
  if(d<gate+size*w*.5)continue;
  const y=sill-cut+depth*(.95-(castle?1.58:.54)*(d/w*2)**2);
  scree42(rock,race,pad+f*w,y,size*w,size*h*(castle?.42:.31),brush);
 }
 // Bake the narrow wall seam onto the rock, and the softer ambient
 // shadow under the stone. No canvas reads or blur on subsequent frames.
 rock.globalCompositeOperation='source-atop';
 rock.fillStyle='#24191a42';rock.fillRect(0,0,width,height);
 rock.filter='blur(2px)';rock.fillStyle='#120e17de';rock.fill(seam);
 shadow.fillStyle='#150e18';shadow.filter='blur(5px)';shadow.fill(rim);
 shadow.filter='blur(1.6px)';shadow.fillStyle='#160f1966';shadow.fill(rim);
 shadow.filter='none';shadow.drawImage(rock.canvas,0,0);
 return (c,x,y,W,H)=>c.drawImage(shadow.canvas,x-pad*W/w,y+cut*H/h,width*W/w,height*H/h);
}
