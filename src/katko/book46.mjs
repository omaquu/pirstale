import {cards} from './combat.mjs';
import {weekly46,promotion46,rank46} from './weekly46.mjs';
import {starOffer46,stars46} from './stars46.mjs';
import {bookLayout46,price46} from './bookLayout46.mjs';
import {command,walnut,silk,now42,clock42} from './fort42trim.mjs';
import {bevel,resource} from './ornament36.mjs';
import {gold,mint,light,mute} from './ink35.mjs';
import {remaining} from './depot.mjs';

const star=n=>'★'.repeat(n||0)||'–';
const peoples={vale:'Putouslaakso',elf:'Lehtihaltiat',iron:'Vuorikansa',ember:'Hiilivuori'};
const sides=[['reserve','Reservi'],['guard','Linna'],['scout','Retki']];
const inside=(s,x,y,w,h)=>s.mx>=x&&s.mx<x+w&&s.my>=y&&s.my<y+h;
function frame(s,u,d,caption){
 const {c,txt,rect,hit,W,H}=u,{x,y,width,height,left,w,head,pad,foot,tail}=d;
 s.areas.length=0;s.hover37=s.overCard41=s.raisedHit41=s.menuHint=null;s.pages=1;
 hit(0,0,W,H,'Sulje',s.close);rect(0,0,W,H,'#0c090dd4');hit(x,y,width,height,'',()=>{});
 walnut(u,x,y,width,height,'#210c10b0');bevel(c,x,y,width,height,true);
 const t=y+pad,sz=head-4;
 command(s,u,left,t,sz,sz,'Takaisin',s.back,{label:'‹',size:24});
 command(s,u,left+w-sz,t,sz,sz,'Sulje kirja',s.close,{label:'×',size:21});
 txt(caption,left+w/2,t+sz/2,d.compact?17:24,gold,'center',w-2*sz-12,true);
 const step=w/4;
 ['gold','ore','crystal','food'].forEach((key,i)=>{
  const a=left+step*(i+.5),b=foot+tail*.54,r=Math.min(tail*.7,step*.32);
  resource(c,key,a-step*.26,b,r);
  txt(String(s.g.stock[key]),a+step*.055,b,d.compact?14:18,light,'center',step*.51,true);
 });
}
function portrait(u,id,x,y,w,h){
 const cw=Math.min(w,h*512/720),ch=cw*720/512;
 u.face(id,false,x+(w-cw)/2,y+(h-ch)/2,cw,null);
}
function townSheet(s,u,d,book,now){
 const {g}=s,{c,txt,hit}=u;
 frame(s,u,d,`Värvää  ·  Viikko ${book.week}`);
 book.lines.forEach((v,j)=>{
  const {x,y,w,h}=d.cells[j],hot=inside(s,x,y,w,h),a=Math.min(h*.7,w*.30),tiny=w<235||h<80;
  const blocked=!v.level&&v.build.reason&&!v.build.end;
  silk(u,x,y,w,h,hot||(!blocked&&v.stars)?2:1);
  if(blocked)u.rect(x,y,w,h,'#120b09a1');
  bevel(c,x,y,w,h,hot);
  c.save();if(!v.stars&&!hot)c.globalAlpha=.68;
  portrait(u,v.id,x+4,y+4,a,h-8);
  c.restore();
  const l=x+a+9,room=w-a-14,mid=l+room/2;
  const label=(t,f,size,color=light)=>txt(t,mid,y+h*f,Math.min(size,h*.235),color,'center',room,true);
  const busy=v.build.end>g.last;
  label(`${v.name}${v.level?'  T'+v.level:''}`,tiny?.20:.16,tiny?13:18,gold);
  label(cards[v.id].name+(v.rank?'  '+star(v.rank):''),tiny?.50:.405,tiny?12:17);
  const status=busy?clock42(v.build.end-now):blocked?v.build.reason.replace('Vaatii kaupungin tason ','Keskus T').replace('.',''):!v.level?'Rakenna · '+remaining(v.build.ms):!v.stars?'Kortti puuttuu':`${v.available} tarjolla · +${v.weekly}/vk`;
  label(status,tiny?.80:.66,tiny?12:16,blocked?mute:v.available&&v.rank?mint:gold);
  if(!tiny)label(!v.stars?'Kortti puuttuu · katso vaihtoehdot':!v.level?price46(v.build.price):price46(v.price),.86,14,mute);
  if(busy){const p=Math.min(1,Math.max(0,1-(v.build.end-now)/v.build.ms));u.rect(x+3,y+h-5,(w-6)*p,3,'#e6bb68')}
  hit(x,y,w,h,'Avaa · '+cards[v.id].name,()=>s.open('train41',v.id));
 });
 const {x,y,w,h}=d.cells[7],tiny=w<250||h<75;
 const link=(i,title,note,fn)=>command(s,u,x,y+i*(h+3)/2,w,(h-3)/2,title,fn,{active:i===0,size:tiny?12:17,note:tiny?null:note});
 link(0,'Pirstalepöytä','Kaikki kortit · kehitä tähtiä',()=>s.open('album46'));
 link(1,g.strategy46.founded?'Avaa reservi':'Valitse kansa',g.strategy46.founded?'Jaa ryhmät linnaan ja retkelle':peoples[g.strategy46.people],()=>{
  if(!g.strategy46.founded)return s.open('people46');
  if(s.map)s.swap();else s.close();s.fold40=false;s.reserveOpen43=true;s.exchange40=null;s.reserve40=0;
 });
 const cx=d.left+d.w/2;
 if(!d.compact)txt('Seuraava erä  '+remaining(Math.max(0,book.next-now)),cx,d.y+d.pad+d.head*.8,12,mute,'center',d.w*.52);
}
function album(s,u,d){
 const {m,g}=s,{txt,hit,c}=u;
 frame(s,u,d,'Pirstalepöytä');
 const cols=Math.max(2,Math.min(6,Math.floor(d.w/135))),rows=d.h>345?2:1;
 const count=rows*cols; s.pages=Math.ceil(cards.length/count);
 m.page=Math.max(0,Math.min(m.page,s.pages-1));
 const bh=d.compact?34:44,dx=d.w/cols,dy=(d.h-bh-4)/rows;
 for(let j=0;j<count;j++){
  const id=m.page*count+j;if(!cards[id])break;
  const x=d.left+(j%cols)*dx,y=d.top+Math.floor(j/cols)*dy,own=stars46(g,id);
  const hot=inside(s,x,y,dx,dy);
  silk(u,x,y,dx-2,dy-2,hot?2:1);bevel(c,x,y,dx-2,dy-2,hot);
  c.save();if(!own)c.globalAlpha=.55;
  portrait(u,id,x+4,y+5,dx-10,dy-49);c.restore();
  txt(cards[id].name,x+dx/2,y+dy-33,15,light,'center',dx-10,true);
  txt(own?`${star(own)}  ·  ${starOffer46(g,id).extra} vapaata`:'Ei löydetty',x+dx/2,y+dy-15,13,own?gold:mute,'center',dx-10);
  hit(x,y,dx-2,dy-2,'Tutki · '+cards[id].name,()=>s.open('train41',id));
 }
 const w=d.w*.31,y=d.foot-bh;
 command(s,u,d.left,y,w,bh,'‹ Edellinen',m.page?()=>m.page--:null);
 txt(`${m.page+1} / ${s.pages}`,d.left+d.w*.5,y+bh/2,16,gold,'center',d.w*.33);
 command(s,u,d.left+d.w-w,y,w,bh,'Seuraava ›',m.page+1<s.pages?()=>m.page++:null);
}
function detail(s,u,d,book,now,id){
 const {g,m}=s,{txt,c}=u,card=cards[id],v=book.lines.find(v=>v.ids.includes(id)),own=starOffer46(g,id);
 const active=v?.id===id,portraitMode=d.w<515&&d.h>d.w,short=d.h<360;
 frame(s,u,d,`${card.name}  ${star(own.stars)}`);
 const artW=portraitMode?d.w:d.w*.35,artH=portraitMode?Math.min(d.h*.32,244):d.h;
 const l=d.left+(portraitMode?0:artW+6),w=d.w-(l-d.left),top=d.top+(portraitMode?artH+4:0),h=d.h-(top-d.top);
 const aw=portraitMode?artW*.38:artW,ah=portraitMode?artH:artH*.76;
 silk(u,d.left,d.top,artW,artH,1);bevel(c,d.left,d.top,artW,artH,true);
 portrait(u,id,d.left+5,d.top+5,aw-10,ah-10);
 const a=portraitMode?d.left+aw:d.left, b=portraitMode?d.top:d.top+ah;
 const tag=(i,text,color=light)=>txt(text,a+(artW-a+d.left)/2,b+(d.top+artH-b)*(i+.5)/3,short?12:16,color,'center',artW-a+d.left-10,i===0);
 tag(0,card.skill,gold);tag(1,`Isku ${card.atk}  ·  HP ${card.hp}  ·  Kantama ${card.range}`);tag(2,'Kortti ei kulu taistelussa',mint);
 u.hit(d.left,d.top,artW,artH,'Kortin tiedot',()=>s.open('card',id));
 const row=h/9,bh=Math.min(55,row-3),font=Math.min(18,row*.57),mid=l+w/2;
 const line=(i,t,color=light)=>txt(t,mid,top+row*(i+.5),font,color,'center',w-8,true);
 const button=(i,x,width,title,fn,active=false,label=title)=>command(s,u,x,top+(row-bh)/2+row*i,width,bh,title,fn&&!s.busy?fn:null,{size:font,active,label});
 const order=(k,a,b)=>()=>s.send(k,a,b,()=>{m.qty=1;m.confirm=false});
 if(v){
  const busy=v.build.end>g.last;
  line(0,`${v.name}${v.level?'  T'+v.level:''}   ·   ${v.available}/${v.cap}   ·   +${v.weekly} / viikko`,gold);
  const step=(w+4)/v.ids.length;
  v.ids.forEach((unit,j)=>button(1,l+j*step,step-4,cards[unit].name,()=>{m.key=unit;m.qty=1;m.confirm=false},unit===id));
  const target=v.level+1;
  const title=busy?`Valmistuu · ${clock42(v.build.end-now)}`:v.level>=3?'Rakennus valmis · T3':`Rakenna ${v.name} T${target}`;
  button(2,l,w,title,busy||v.build.reason||v.level>=3?null:order('build46',v.index,target),!v.level,
   busy||v.level>=3?title:v.build.reason||`${title} · ${price46(v.build.price)} · ${remaining(v.build.ms)}`);
  if(!active){
   button(3,l,w,'Vaihda värvättäväksi',own.stars?order('line46',v.index,id):null,true);
   line(4,own.stars?'Lajin vaihto ei täytä viikon kiintiötä.':'Hanki lajikortti pakasta.');
  }else{
   const max=Math.min(v.available,...Object.entries(v.price).filter(([,n])=>n>0).map(([k,n])=>Math.floor(g.stock[k]/n)));
   m.qty=Math.max(1,Math.min(max,m.qty??1));
   const uw=w*.135;
   button(3,l,uw,'−',m.qty>1?()=>m.qty--:null);
   button(3,l+uw+2,uw,'+',m.qty<max?()=>m.qty++:null);
   button(3,l+2*uw+4,uw,'Max',max>0?()=>m.qty=max:null);
   button(3,l+3*uw+6,w-3*uw-6,`Värvää × ${m.qty}`,v.reason||max<1||!v.rank?null:order('hire46',id,m.qty),true,`Värvää × ${m.qty}  ${star(v.rank)}`);
   line(4,v.reason||`${price46(v.price,m.qty)}  ·  Uusi erä ${remaining(Math.max(0,book.next-now))}`,v.reason?gold:mint);
  }
  const offers=sides.map(([side,label])=>({side,label,...promotion46(g,id,side)})).filter(p=>p.n>0);
  if(offers.length&&active){
   const unit=(w+4)/offers.length;
   offers.forEach((p,j)=>button(5,l+j*unit,unit-4,`Korota · ${p.label}`,()=>{m.side=p.side},(m.side??offers[0].side)===p.side,`${p.label} ×${p.n} ${star(rank46(g,id,p.side))}`));
   const p=offers.find(p=>p.side===m.side)??offers[0];
   button(6,l,w,'Korota ryhmä',p.reason?null:order('promote46',id,p.side),false,p.reason||`Korota ${p.label} → ${star(p.target)} · ${price46(p.price)}`);
  }else{
   line(5,`Keskus T${g.level.castle}  ·  ${v.name} ${v.level?'T'+v.level:busy?'rakenteilla':'puuttuu'}  ·  Kortti ${star(own.stars)}`,mute);
   line(6,!g.strategy46.founded?`Ensimmäinen rakennus lukitsee kansan: ${peoples[g.strategy46.people]}`:'Alin taso määrää värvättävän joukon tähdet.');
  }
 }else{
  line(1,'Tämän kansan värväyslinjoissa ei ole tätä lajia.',gold);
  line(2,'Kortin voi silti kehittää tulevia kausia varten.');
  button(4,l,w,'Avaa pakkakammio',()=>s.open('packs42'));
 }
 line(7,`Pirstalepöytä   ·   ${own.extra} vapaata lisäkorttia`,gold);
 const ok=own.stars>0&&own.stars<3&&!own.reason;
 button(8,l,w,'Kehitä korttia',ok?(m.confirm?order('star46',id,own.stars+1):()=>m.confirm=true):null,true,
  own.reason||(ok?`${m.confirm?'Vahvista':'Kehitä korttia'} → ${star(own.stars+1)} · Sido ${own.cost} lisäkorttia`:own.stars?'Täysin kehitetty':'Kortti puuttuu'));
}
export function book46(s,u){
 const d=bookLayout46(u.W,u.H),now=now42(s),{m,g}=s;
 u.c.save();
 if(m.tab==='album46')album(s,u,d);
 else {
  const book=weekly46(g,g.last);
  if(Number.isInteger(m.key)&&cards[m.key])detail(s,u,d,book,now,m.key);
  else townSheet(s,u,d,book,now);
 }
 u.c.restore();
}
