import {heroTag47} from './city47.mjs';
import {fallen51,revivalLocks51} from './revival51-state.mjs';
import {gold,mint,light,mute,image} from './ink35.mjs';
import {rule} from './ornament36.mjs';
import {leaders,cards} from './combat.mjs';
import {role} from './idle.mjs';
import {remaining} from './depot.mjs';
import {budget} from './travel35.mjs';
import {terms,packKey42} from './economy42.mjs';

// One canvas panel. It never mutates the roster; all decisions use server commands.
export function sheet(s,u,title,subtitle){
 const {W,H,c,rect,plate,button,txt}=u;
 const w=Math.min(W-12,940),h=Math.min(662,H-12),x=(W-w)/2,y=(H-h)/2;
 rect(0,0,W,H,'#050611ba');plate(x,y,w,h);
 const glow=c.createRadialGradient(W/2,y+5,0,W/2,y+5,w*.62);
 glow.addColorStop(0,'#ba814640');glow.addColorStop(1,'#21182100');rect(x+5,y+5,w-10,h-10,glow);
 txt(title,x+w/2,y+26,Math.min(27,w*.052),gold,'center',w-106,true);
 txt(subtitle,x+w/2,y+53,14,light,'center',w-25);
 button(x+w-49,y+7,42,37,'×',s.back,false,22);
 rule(c,x+12,y+68,w-24);
 return {x:x+12,y:y+75,w:w-24,h:h-87};
}
function tabs(u,geom,actions){
 const {x,y,w,h}=geom;
 const step=(w+6)/actions.length;
 actions.forEach(([label,fn,on],i)=>u.button(x+step*i,y+h-42,step-6,42,label,fn,on));
}
const hot=(s,x,y,w,h)=>s.mx>=x&&s.mx<x+w&&s.my>=y&&s.my<y+h;
export function packShelf42(s,u){
 const {g}=s,{c,rect,txt,plate,button,hit}=u;
 const rewards=s.m.tab==='picks',q=g.terms42;
 const d=sheet(s,u,rewards?'Kortit lisättiin kokoelmaan':'Pakkakammio',rewards?(g.strategy46?'Yksi kortti avaa lajin. Kehitä tähtiä lisäkorteilla Pirstalepöydässä.':'Kaikki kortit säilyvät. Lisäkortit kasvattavat joukkojen enimmäismäärää.'):`Pakkasaalis: Beast ${Math.round(100*terms.beastShare)} %   ·   Soldier ${Math.round(100*(1-terms.beastShare))} %   ·   3 korttia / pakka`);
 const {x,y,w,h}=d;
 if(rewards){
  const step=w/s.m.key.length, cw=Math.min(step*.93,Math.max(46,(h-102)*.69)),ch=cw*720/512;
  s.m.key.forEach((id,j)=>{
   const mx=x+step*(j+.5),cy=y+(h-95-ch)/2,ax=mx-cw/2;
   const hover=hot(s,ax,cy,cw,ch);
   u.face(id,false,ax,cy-(hover?5:0),cw,hover?undefined:null);
   txt(cards[id].name,mx,cy+ch+14,17,gold,'center',step-4,true);
   txt(`Omia ${g.bag[id]} · lisäkortteja ${g.bag[id]-1}`,mx,cy+ch+34,13,mint,'center',step-7);
   hit(ax,cy,cw,ch+35,cards[id].name,()=>s.open(g.strategy46?'train41':'card',id));
  });
  tabs(u,d,[['Takaisin',s.back],['Värvää',()=>s.open('train41'),true],['Sulje',s.close]]);return;
 }
 const chest=q.chest-g.last;
 const cell=w/2,compact=h<330;
 for(const [j,kind] of ['Beast','Soldier'].entries()){
  const left=x+j*cell+3,width=cell-6,mid=left+width/2;
  const count=g[packKey42(kind)],name=kind==='Beast'?'Pedot':'Kaarti';
  const bottom=y+h-52;
  plate(left,y,width,h-52);txt(`${name}  ·  ${kind} × ${count}`,mid,y+21,19,gold,'center',width-15,true);
  const ih=Math.max(26,h-198),iy=y+38;
  const img=image('pack42'+kind);
  if(img){const k=Math.min(ih/img.height,(width-16)/img.width);c.save();c.translate(mid,iy+ih/2);c.rotate((j?1:-1)*.045);c.shadowBlur=15;c.shadowColor='#08040c';c.drawImage(img,-img.width*k/2,-img.height*k/2,img.width*k,img.height*k);c.restore()}
  hit(left+4,iy,width-8,ih,kind+' · sisältö',()=>s.open('odds42',kind));
  const bh=compact?33:42;
  button(left+8,bottom-bh*2-15,width-16,bh,count?`Avaa ${kind} · ${terms.pulls} korttia`:'Ei pakkoja',count?()=>s.send('open42',kind):null,true);
  if(s.account43)button(left+8,bottom-bh-9,width-16,bh,'Mirellan kauppa',()=>s.route43('shop'));
  else if(g.heroIds42)button(left+8,bottom-bh-9,width-16,bh,s.packOffer42?.left?'Mirella · päivän pakka':'Mirella · ostettu',()=>s.send('market42',null,null,()=>s.open('mirella42')));
  else button(left+8,bottom-bh-9,width-16,bh,'Mistä saan pakkoja?',()=>s.open('season42'));
 }
 tabs(u,d,[[chest>0?'Arkku · '+remaining(chest):'Lunasta arkku',chest>0?null:()=>s.send('supply42'),chest<=0],['Sisältö ja lähteet',()=>s.open('odds42','Beast')],['Värvää',()=>s.open('train41')]]);
}
export function heroes42(s,u){
 const {g,seats42:seats}=s,{txt,button,plate,hit}=u;
 const idx=Math.max(0,seats.findIndex(t=>t.id===s.m.key)),seat=seats[idx];
 if(!seat)return s.close();
 const d=sheet(s,u,'Linnan sankarit','Yksi jää puolustamaan. Toinen johtaa omaa retkijoukkoaan.');
 const {x,y,w,h}=d,cell=w/2,mid=x+w/2,deep=h>=330;
 const switchTo=n=>{s.m.key=seats[(idx+n+seats.length)%seats.length].id};
 if(seats.length>1){button(x,y,44,37,'‹',()=>switchTo(-1));button(x+w-44,y,44,37,'›',()=>switchTo(1))}
 txt(`${seat.name}   ·   ${idx+1} / ${seats.length}`,mid,y+17,19,gold,'center',w-98,true);
 const bottom=y+h-53,boxY=y+42,height=bottom-boxY;
 for(const [j,key] of ['guard','scout'].entries()){
  const id=seat[key],hero=leaders[id],mx=x+(j+.5)*cell,ax=x+j*cell+3,width=cell-6;
  plate(ax,boxY,width,height);
  const fallen=fallen51(g,id);
  txt((j?'Retki':'Puolustaja')+(fallen?' · Kaatunut':''),mx,boxY+19,17,j?mint:gold,'center',width-14,true);
  const hCard=Math.max(48,height-(deep?124:85)),cw=Math.min(width*.78,hCard*512/720),ch=cw*720/512;
  const cy=boxY+34+(hCard-ch)/2;
  if(hero){
   const over=hot(s,mx-cw/2,cy,cw,ch);
   u.face(id,true,mx-cw/2,cy-(over?4:0),cw,over?undefined:null);
   hit(mx-cw/2,cy,cw,ch,hero.name,()=>s.open('heroSeat43',key,seat.id));
   if(deep)txt(hero.name+(g.strategy46?' '+heroTag47(g,id):'')+' · '+(j?`${budget(g,id)} LP / päivä`:`Kilpi ${hero.stats.shield}`),mx,bottom-66,15,light,'center',width-8);
  }else txt('Valitse sankari',mx,cy+ch/2,15,mute,'center',width-12);
  if(fallen)button(ax+7,bottom-45,width-14,38,'Majatalo',()=>s.open('revive51'),true);
  else button(ax+7,bottom-45,width-14,38,hero?'Vaihda':'Nimeä',()=>s.open('assign42',key,seat.id),!hero);
 }
 const travel=()=>{s.close();if(!s.map)s.swap();s.center()};
 tabs(u,d,[['Kaikki sankarit',()=>s.open('duties42')],['Ylläpito',()=>s.open('season42')],['Retkelle',seat.scout==null||fallen51(g,seat.scout)?null:seat.scout===g.leader?travel:()=>s.send('hero',seat.scout,null,travel),true]]);
}
export function duty42(s,j){
 if(fallen51(s.g,j))return 'Kaatunut · Majatalo';
 if(revivalLocks51(s.g).includes(j))return 'Majatalo · Värväys kesken';
 const seat=s.seats42?.find(t=>t.guard===j||t.scout===j);
 return seat?(seat.guard===j?'Puolustaja':'Retkellä')+' · '+seat.name:role(s.g,j);
}