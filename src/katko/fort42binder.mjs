import { cards } from './combat.mjs';
import { free, trained, waiting } from './recruit.mjs';
import { gradient, plate, metal } from './table42.mjs';
import { gold, light } from './ink35.mjs';

// Keep the centre fold clear even when there are two rows of pockets.
export function pockets44(w,h){
  if(w>=760 && w>h*1.35)return {cols:4,rows:1};
  return {cols:2,rows:h>=410 && h>w*.85?2:1};
}

function caption(g,i){
  const open=free(g,i),queued=waiting(g,i);
  if(open)return `Vapaana ${open} · Omia ${g.bag[i]}`;
  if(queued)return `Jonossa ${queued} · Omia ${g.bag[i]}`;
  if(trained(g,i))return `Koulutettu ${trained(g,i)} · Omia ${g.bag[i]}`;
  return g.bag[i]?'Tarvitset lisäkortin':'Kortti puuttuu';
}

export function binder44(s,u,ids,{cols,rows},x,y,w,h,select){
  const {c}=u;
  if(ids.length<=2){cols=2;rows=1;}
  const margin=Math.min(26,w*.037),gap=Math.min(17,w*.017);
  const cellW=(w-4*margin)/cols,cellH=(h-30)/rows;
  const band=Math.min(39,Math.max(22,cellH*.092));
  const cw=Math.max(1,Math.min(cellW-gap,(cellH-band-12)*512/720)),ch=cw*720/512;
  // Each half has its own double rule, like the boards of a mounted album.
  for(const left of [x,x+w/2]){
    for(const d of [0,3]){
      const inset=margin*.48+d;
      plate(c,{x:left+inset,y:y+15+d,w:w/2-2*inset,h:h-33-2*d},null,d?'#96572c55':'#8b4e2d99',4);
    }
  }
  ids.forEach((i,j)=>{
    const col=j%cols,side=col>=cols/2?1:0;
    const mid=x+margin*(1+2*side)+(col+.5)*cellW;
    const top=y+14+(Math.floor(j/cols)+.5)*cellH-(ch+band)/2;
    const left=mid-cw/2, bottom=top+ch, width=Math.max(cw,Math.min(cellW-gap,band*6));
    const over=s.mx>=mid-width/2 && s.mx<mid+width/2 && s.my>=top && s.my<bottom+band;
    const ready=free(s.g,i)>0;
    const hot=over || s.focus===s.areas.length;
    const lift=hot&&!s.reduce?Math.min(5,gap*.45):0;
    c.save();c.shadowColor='#3b160ebd';c.shadowBlur=hot?14:7;c.shadowOffsetY=3+lift;
    plate(c,{x:left-2,y:top-2-lift,w:cw+4,h:ch+4},'#301416',hot?'#fff5b4':metal(c,top,ch),cw*.06);
    c.restore();
    u.face(i,false,left,top-lift,cw,null);
    // Gold-edged cloth tabs carry live slot information outside the print.
    const tone=hot?['#a14b2d','#612018']:ready?['#315749','#132a26']:['#623637','#321c26'];
    plate(c,{x:mid-width/2,y:bottom+2,w:width,h:band-1},gradient(c,bottom,band,...tone),metal(c,bottom,band),4);
    u.txt(caption(s.g,i)+'  ›',mid,bottom+band*.54,Math.min(17,band*.52),ready||hot?gold:light,'center',width-9,true);
    u.hit(mid-width/2,top-5,width,ch+band+6,'Avaa · '+cards[i].name,()=>select(i));
  });
}
