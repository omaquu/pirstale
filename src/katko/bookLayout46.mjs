import {items} from './data.mjs';
const partitive={gold:'kuparia',ore:'malmia',food:'evästä',crystal:'voimakidettä',ingots:'harkkoa',shards:'sirpaletta'};
export const price46=(cost,n=1)=>Object.entries(cost??{}).filter(([,v])=>v>0).map(([k,v])=>
 `${v*n} ${v*n===1?items[k]?.toLowerCase():partitive[k]??items[k]}`).join(' · ')||'Maksuton';
export function bookLayout46(W,H){
 const compact=H<510||W<580, margin=compact?5:18, width=Math.min(W-2*margin,1090),height=Math.min(H-2*margin,780);
 const x=(W-width)/2,y=(H-height)/2,pad=compact?6:14, gap=compact?4:9;
 const left=x+pad,w=width-2*pad,head=compact?38:54,tail=compact?36:50;
 const top=y+pad+head,foot=y+height-pad-tail,h=foot-top;
 const cw=(w-gap)/2,ch=(h-gap*3)/4;
 const cells=Array.from({length:8},(_,i)=>({x:left+(i%2)*(cw+gap),y:top+Math.floor(i/2)*(ch+gap),w:cw,h:ch}));
 return {x,y,width,height,left,w,h,top,foot,head,tail,cells,compact,gap,pad};
}
