import {leaders} from './combat.mjs';
import {role} from './idle.mjs';
import {gold,light,mint,mute} from './ink35.mjs';
import {icon,rule} from './ornament36.mjs';
import {surface42,plate,over,bind,center,mid,emboss,gradient,metal} from './table42.mjs';
export {hand41} from './hand41.mjs';
const actions=[['Rakenna','build'],['Muurit','walls'],['Kidepaja','craft'],['Puolustus','defense'],['Kasarmi','cards'],['Värvää','train41'],['Tuotanto','production'],['Päälinna','keep']];
// Hand-cut brass symbols, styled as a single set at a 32-unit design scale.
const signs=[
 'M1 10L16 2L31 10V12H1ZM4 14H8V25H4ZM11 14H15V25H11ZM18 14H22V25H18ZM25 14H29V25H25ZM2 27H30V30H2Z',
 'M1 5H10V11H1ZM12 5H20V11H12ZM22 5H31V11H22ZM1 13H5V19H1ZM7 13H15V19H7ZM17 13H25V19H17ZM27 13H31V19H27ZM1 21H10V27H1ZM12 21H20V27H12ZM22 21H31V27H22Z',
 'M2 27L21 8L19 6L23 2L31 10L27 14L24 11L5 30ZM1 9L9 1L13 5L10 8L15 13L12 16L7 11L5 13ZM17 20L20 17L31 28L28 31Z',
 'M16 1L30 6L28 18Q27 25 16 31Q5 25 4 18L2 6ZM16 5L6 9L8 18Q9 23 16 27L16 5ZM16 9L23 11L21 17L16 22Z',
 'M1 1L7 4L24 22L20 24L3 7ZM17 26L26 17L28 19L25 22L30 27L27 30L22 25L19 28ZM31 1L28 7L20 15L17 12L25 4ZM12 18L15 21L9 26L5 30L2 27ZM4 19L6 17L15 26L13 28Z',
 'M16 3A5 5 0 1 1 15.99 3ZM6 7A4 4 0 1 1 5.99 7ZM26 7A4 4 0 1 1 25.99 7ZM8 29V22Q8 15 16 15Q24 15 24 22V29ZM1 25V20Q1 15 8 17Q6 19 6 25ZM26 25Q26 19 24 17Q31 15 31 20V25Z',
 'M16 2L23 6L16 10L9 6ZM9 8L15 12V18L9 14ZM17 12L23 8V14L17 18ZM8 16L15 20L8 24L1 20ZM1 22L7 26V31L1 27ZM9 26L15 22V27L9 31ZM24 16L31 20L24 24L17 20ZM17 22L23 26V31L17 27ZM25 26L31 22V27L25 31Z',
 'M1 29V15H7V22H10V9H13V5L16 1L19 5V9H22V22H25V15H31V29H19V23Q16 18 13 23V29ZM1 13L4 5L7 13ZM25 13L28 5L31 13ZM15 11H17V16H15Z'];
let glyphs;
function commands(s,u,v){
 const {nav,tools,log,phone}=v,{c,txt}=u;
 const q=[...new Set([...(s.log||[]),...(s.g.news||[])])];
 if(!q.length)q.push(`Päivä ${s.g.day}   ·   ${s.g.mines.length} kaivosta`);
 const f=Math.min(18,Math.max(12,log.w*.054)),line=f*1.35;
 const n=Math.min(q.length,Math.floor((log.h-7)/line)-1);
 plate(c,log,over(s,log)?'#40232cec':'#1c0d12df',metal(c,log.y,log.h));
 const titleY=log.y+(n>0?line*.77:log.h/2);
 icon(c,'log',log.x+16,titleY,16);
 txt('Tapahtumaloki',log.x+29,titleY,f*1.19,gold,'left',log.w-51,true);
 txt('›',log.x+log.w-13,titleY-1,19,gold,'center');
 if(n>0)rule(c,log.x+8,titleY+line*.58,log.w-16);
 for(let i=0;i<n;i++){
   const max=Math.floor((log.w-24)/(f*.52)), msg=String(q[i]);
   txt('·  '+(msg.length>max?msg.slice(0,max-1)+'…':msg),log.x+9,titleY+line*(i+1.23),f,i?mute:light,'left',log.w-18);
 }
 bind(u,log,'Retkiloki',()=>{s.exchange40=null;s.reserveOpen43=false;s.cityLog40=true});
 glyphs??=signs.map(p=>new Path2D(p));
 [0,1,2,6,5,4,3,7].forEach((i,j)=>{
  const [label,tab]=actions[i],main=tab==='train41';
  const name=tab==='keep' && s.g.level.castle===1?'Kylä':label;
  const r=j<4?nav:tools,cols=j<4||phone?4:2,w=r.w/cols,h=r.h*cols/4;
  const hit={x:r.x+j%cols*w,y:r.y+Math.floor((j%4)/cols)*h,w,h},hot=over(s,hit);
  const a={x:hit.x+2,y:hit.y+2,w:w-4,h:h-4};
  if(main){c.save();c.shadowColor='#ffad39';c.shadowBlur=hot?17:9}
  emboss(c,a,hot,main);
  if(main)c.restore();
  const font=Math.max(9,Math.min(17,a.h*.253,a.w*.234)),sz=Math.min(a.w*.57,(a.h-font-3)*.84,46);
  c.save();c.translate(center(a)-sz/2,mid(a)-sz/2-font*.51);c.scale(sz/32,sz/32);
  c.fillStyle=gradient(c,0,32,'#fffada',main?'#fff0a1':'#ebc17e',main?'#ffbf43':'#a37143');
  c.strokeStyle='#120c12';c.lineWidth=2;c.stroke(glyphs[i]);c.fill(glyphs[i],'evenodd');c.restore();
  txt(name,center(a),a.y+a.h-font*.72-2,font,main?'#fff8bb':hot?gold:light,'center',a.w-4,true);
  bind(u,hit,name,()=>{
    s.exchange40=null;s.reserveOpen43=false;
    if(tab==='build')s.build40();
    else if(tab==='keep')s.open('house','castle',s.g.plots.castle);
    else s.open(tab);
  });
 });
}
function captains(s,u,v,list){
 const {c,txt}=u,{heroes,swap,fold,phone,short,reserve}=v;
 const {post,castleId,groups}=list, prints=[];
 const g=s.g,castle=s.seats42?.find(t=>t.id===castleId)?.name;
 const ids=[post?.guard??g.gate,g.leader];
 if(!post&&ids[0]==null)ids[0]=leaders.findIndex((h,i)=>h&&i!==g.leader&&role(g,i)==='Vapaa');
 for(const [j,id] of ids.entries()){
  const r=heroes[j],name=leaders[id]?.id!=='vacant'&&leaders[id]?.name,angle=phone?-.084:j?.09:-.09;
  const header=v.rows[j].header,roleName=j?'Retki':'Linna',key=j?'scout':'guard';
  const f=Math.min(24,header.h*.73),color=j?mint:gold;
  const amount=groups[j].reduce((n,p)=>n+p.n,0);
  const count=groups[j].length+'/7 · '+amount+(header.w>=215?' yksikköä':'');
  const cx=center(header),cy=mid(header);
  if(!phone){
    const x=Math.min(header.x,r.x);
    plate(c,{x:x+2,y:header.y,w:r.w+header.w-4,h:header.h-1},gradient(c,header.y,header.h,'#4e291c','#271318'),'#e8b36a',7);
  }
  txt(roleName,cx-7,cy,f,color,'right',header.w*.35,true);
  txt('◆',cx,cy,f*.43,color,'center');
  txt(count,cx+8,cy,f*.75,light,'left',header.w*.47);
  const badge={x:r.x,y:header.y,w:r.w,h:header.h};
  txt(name||'Valitse',center(badge),mid(badge),f*.89,gold,'center',r.w-6,true);
  const use=()=>{
    s.exchange40=null;s.reserveOpen43=false;
    if(post)s.open('heroSeat43',key,castleId);
    else if(name)s.open('hero',id);else s.open('heroes');
  };
  const title=name||'Valitse sankari · '+roleName;
  const hit={...r,y:badge.y,h:r.y+r.h-badge.y};
  bind(u,hit,title,use);
  prints.push({r,id,hero:true,empty:!name,angle,hot:over(s,hit),key:'hero'+j+'-'+id,title,use,role:roleName,castle,hit:s.areas.at(-1)});
 }
 const swapHot=over(s,swap);
 bind(u,swap,'Vaihda sankareita',()=>{
   if(s.busy||s.swapStart44!=null)return;
   s.exchange40=s.overCard41=null;s.reserveOpen43=false;
   if(!post||post.guard==null||post.scout==null)return s.open('heroes',castleId);
   s.send('swap43',castleId,null,()=>{if(!s.reduce)s.swapStart44=performance.now()});
 });
 if(swapHot)s.tip=(castle?castle+' · ':'')+'Vaihda sankarit joukkoineen';
 plate(c,fold,over(s,fold)?'#59384c':'#211017ec',metal(c,fold.y,fold.h),7);
 txt(phone||short?'⌄ Kutista':'⌄  Kutista kortit',center(fold),mid(fold),Math.min(16,fold.h*.57),light,'center',fold.w-7);
 bind(u,fold,'Pienennä',()=>{s.fold40=true;s.exchange40=null;s.reserveOpen43=false});
 const open=s.reserveOpen43,hot=over(s,reserve);
 emboss(c,reserve,hot||open);
 const label=(open?'▾ ':'▴ ')+'Reservi · '+list.home;
 txt(label,center(reserve),mid(reserve),Math.min(21,reserve.h*.47,reserve.w*.16),open?mint:gold,'center',reserve.w-9,true);
 bind(u,reserve,'Reservi',()=>{
   s.reserveOpen43=!s.reserveOpen43;s.overCard41=null;s.focus=-1;
   if(s.exchange40?.from===-1)s.exchange40=null;
   if(s.reserveOpen43)s.cityLog40=false;
 });
 return {prints,swapHot};
}
function drawer43(s,u,v,list,page,pages){
 const {drawer:r,dHead:h}=v,{c,txt}=u;
 const y=r.y+h/2;
 c.save();c.shadowColor='#120712d9';c.shadowBlur=14;
 plate(c,r,gradient(c,r.y,r.h,'#4c2b31','#22121d','#30171f'),metal(c,r.y,r.h),9);c.restore();
 plate(c,{x:r.x+3,y:r.y+3,w:r.w-6,h:r.h-6},null,'#e1ae6645',6);
 // The whole drawer consumes input, including spaces between the prints.
 bind(u,r,'',()=>{s.exchange40=null});
 const right=r.x+r.w-5,btn=Math.min(44,h,r.w*.1);
 const close=()=>{s.reserveOpen43=false;s.exchange40=null;s.overCard41=null;s.focus=-1};
 function control(x,title,glyph,fn){
   const a={x,y:r.y,w:btn,h};
   if(over(s,a))plate(c,a,'#ffd07229');
   txt(glyph,center(a),y,Math.min(27,h*.75),gold,'center');bind(u,a,title,fn);
 }
 control(right-btn,'Sulje reservi','×',close);
 if(pages>1){
   txt(`${page+1}/${pages}`,right-btn*2.6,y,15,light,'center',btn*1.1);
   for(const dir of [-1,1])control(right-btn*(dir<0?4.2:2),dir<0?'Edellinen reservi':'Seuraava reservi',dir<0?'‹':'›',()=>{
     s.reserve40=(page+dir+pages)%pages;s.overCard41=null;
     if(s.exchange40?.from===-1)s.exchange40=null;
   });
 }
 const text=(list.home?`Reservi · ${list.home} valmista`:'Tyhjä reservi · + Värvää')+(list.queue?` · ${list.queue} jonossa`:'');
 txt(text,r.x+13,y,Math.min(20,h*.5),gold,'left',r.w-22-btn*(pages>1?4.2:1),true);
 rule(c,r.x+12,r.y+h-2,r.w-24);
}
export function table41(s,u,v,list,page,pages){
 surface42(s,u,v);
 if(v.folded){
   const {x,y,w,h}=v.fold;
   u.button(x,y,w,h,'Avaa kokoonpano',()=>{s.fold40=false});return;
 }
 commands(s,u,v);
 const table=captains(s,u,v,list);
 if(s.reserveOpen43)drawer43(s,u,v,list,page,pages);
 return table;
}