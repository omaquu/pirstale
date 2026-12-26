import { plans } from './plant.mjs';
import { building45 } from './building45.mjs';
import { command, silk, walnut } from './fort42trim.mjs';
import { frame, bevel, icon } from './ornament36.mjs';
import { mint, light, gold, mute } from './ink35.mjs';

function entry(s,u,key,ref,landscape,x,y,w,h){
  const {c,txt,hit}=u, b=building45(s.g,key,s.m.plot);
  const over=s.mx>=x && s.mx<x+w && s.my>=y && s.my<y+h;
  const narrow=w<392, art=Math.min(w*.29,h-12,148), left=x+art+16, width=w-art-28;
  silk(u,x,y,w,h,over?2:1);
  bevel(c,x,y,w,h,over);
  landscape(u,s.g,key,1,x+6,y+6,art,h-12,over);
  if(h<126){
    const unit=h/5;
    txt(b.name,left,y+unit*.55,Math.min(17,unit*.85),gold,'left',width-56,true);
    txt(b.duration,x+w-11,y+unit*.55,13,light,'right',53);
    const detail=[b.recipe,b.benefit,'Hinta: '+b.price,b.reason || 'Katso suunnitelma  ›'];
    detail.forEach((v,i)=>txt(v,left,y+unit*(1.55+i),Math.min(14,unit*.8),
      [mint,light,mute,b.reason?'#ffbf9b':gold][i],'left',width));
    hit(x,y,w,h,ref.title,ref.fn);
    return;
  }
  const step=(h-49)/4;
  txt(b.name,left,y+16,narrow?16:19,gold,'left',width-58,true);
  txt(b.duration,x+w-11,y+16,14,light,'right',53);
  txt(b.recipe,left,y+16+step,narrow?13:15,mint,'left',width);
  const size=narrow?13:15;
  c.font=`600 ${size}px Segoe UI,sans-serif`;
  const words=b.benefit.split(' ');
  let line=words.shift();
  while(words.length && c.measureText(line+' '+words[0]).width<=width)line+=' '+words.shift();
  txt(line,left,y+16+step*(words.length?2:2.45),size,light,'left',width);
  if(words.length)txt(words.join(' '),left,y+16+step*2.88,size,light,'left',width);
  txt('Hinta: '+b.price,left,y+h-33,13,mute,'left',width);
  txt(b.reason || 'Katso suunnitelma  ›',left,y+h-14,13,b.reason?'#ffbf9b':gold,'left',width);
  hit(x,y,w,h,ref.title,ref.fn);
}

export function buildList45(s,u,rows,landscape,point){
  const {m,g}=s, {W,H,c,txt,hit}=u;
  const keys=Object.keys(plans).filter(k=>!(k in g.plots));
  const cols=W>=860 && keys.length>1 ? 2 : 1;
  const width=Math.min(W-16,cols*506+20);
  const count=Math.max(1,Math.min(5,Math.floor((H-128)/142)));
  const size=cols*count;
  s.pages=Math.max(1,Math.ceil(keys.length/size));
  m.page=Math.min(s.pages-1,Math.max(0,m.page||0));
  const tiny=H<236 && W>=430;
  const footer=s.pages>1 && !tiny ? 52 : 8;
  const lines=Math.max(1,Math.min(count,Math.ceil(keys.length/cols)));
  const dy=Math.min(172,(H-16-footer-60)/lines);
  const height=60+dy*lines+footer;
  const x=point.x>W/2 ? 8 : W-width-8, y=(H-height)/2;
  const dx=(width-16)/cols;
  s.areas.length=0;
  hit(0,0,W,H,'Sulje',s.close); hit(x,y,width,height,'',()=>{});
  frame(u,x,y,width,height);
  walnut(u,x+5,y+5,width-10,height-10,'#150b1859');
  icon(c,'mine',x+29,y+31,26);
  txt(`Tontti ${m.plot+1}  ·  Rakennukset`,x+51,y+30,21,gold,'left',width-(tiny?260:s.stack.length?160:113),true);
  if(s.stack.length)command(s,u,x+width-99,y+8,44,44,'‹',s.back,{size:23});
  command(s,u,x+width-52,y+8,44,44,'×',s.close,{size:21});
  keys.slice(m.page*size,(m.page+1)*size).forEach((key,i)=>{
    const ref=rows.find(o=>o.title===plans[key][0]);
    entry(s,u,key,ref,landscape,x+11+(i%cols)*dx,y+60+Math.floor(i/cols)*dy,dx-6,dy-6);
  });
  if(!keys.length)txt('Kaikki rakennukset ovat jo kaupungissa.',x+width/2,y+height*.56,15,light,'center',width-24);
  if(s.pages>1){
    const bottom=tiny?y+9:y+height-52;
    const mid=tiny?x+width-148:x+width/2, step=tiny?52:width/2-12;
    const w=tiny?34:104;
    command(s,u,mid-step,bottom,w,42,'‹ Edellinen',m.page?()=>m.page--:null,{size:tiny?19:14,label:tiny?'‹':'‹ Edellinen'});
    txt(`${m.page+1} / ${s.pages}`,mid,bottom+21,tiny?12:15,gold,'center');
    command(s,u,mid+step-w,bottom,w,42,'Lisää ›',m.page+1<s.pages?()=>m.page++:null,{size:tiny?19:14,label:tiny?'›':'Lisää ›'});
  }
}
