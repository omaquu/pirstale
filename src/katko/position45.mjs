// Both the numbered hand and this editor submit the same four-integer order.
// This projection never adds a troop to the game or sorts the replay actors.
import {allyCells,cards,leaders,speedOf,runes} from './combat.mjs';
import {gate39,siegeCell39} from './siege39.mjs';
import {fort39} from './fort39.mjs';
import {coords,site} from './land.mjs';
import {W as columns} from './rules.mjs';
import {slots45} from './slots45.mjs';
import {casework,knob,brass,cream,sage} from './menu43-art.mjs';
import {plate,emboss,gradient} from './table42.mjs';

const inside=(s,x,y,w,h)=>s.mx>=x&&s.mx<x+w&&s.my>=y&&s.my<y+h;
function portrait(u,id,x,y,d){
  const {c}=u;
  c.save();c.beginPath();c.arc(x,y,d/2,0,Math.PI*2);c.clip();
  u.sprite(id,x-d/2,y-d/2,d,d,true);c.restore();
  c.strokeStyle=brass;c.lineWidth=1;c.stroke();
}
function hex(c,x,y,d,fill,edge){
  c.beginPath();
  for(let i=0;i<6;i++)c.lineTo(x+Math.sin(i*Math.PI/3)*d*.55,y+Math.cos(i*Math.PI/3)*d*.55);
  c.closePath();c.fillStyle=fill;c.fill();c.strokeStyle=edge;c.lineWidth=1.5;c.stroke();
}
function field(u,box,entries,walls){
  const {x,y,w,h}=box,{c,txt}=u;
  const d=Math.min(w/5.65,h/6.45),cx=x+w/2,cy=y+h/2;
  u.sprite('arena39-ground',x,y,w,h,true);
  u.rect(x,y,w,h,gradient(c,y,h,'#090905bc','#1b241b88','#0c0b09ca'));
  const gate=gate39(0),column=gate%columns;
  for(let j=0;j<7;j++)for(let i=0;i<5;i++){
    const cell=j*columns+i,a=cx+(i-2.25+.5*(j&1))*d,b=cy+(j-3)*d*.865;
    const wall=walls && i===column;
    hex(c,a,b,d,wall&&cell!==gate?'#593829d9':'#0a111640',wall?'#cea666':'#f1dea332');
    if(wall)txt(cell===gate?'Portti':'▥',a,b,d*.23,brass,'center',d*.82);
    const entry=entries.find(e=>e.cell===cell);
    if(entry)Object.assign(entry,{a,b,d});
  }
  c.strokeStyle='#c5975e';c.lineWidth=1;c.strokeRect(x,y,w,h);
}
export function position45(s,u){
  const {g,m}=s,{W,H,c,txt,hit}=u;
  const post=g.posts42?.find(p=>p.scout===g.leader);
  if(!post||g.battle||g.lost)return s.back();
  const side=m.key===1?1:0,force=side?g:post;
  const ids=slots45(force,side?post.scoutSlots45:post.slots45);
  const walls=!side&&fort39(g,site(...coords(post.id),g.seed)).walls;
  const entries=ids.map((id,i)=>({id,i,cell:walls?siegeCell39(0,allyCells[i]):allyCells[i]}));
  if(m.pick && (m.pick.castle!==post.id||ids[m.pick.i]!==m.pick.id))m.pick=null;
  const pick=m.pick;
  const choose=({id,i})=>{
    if(s.busy)return;
    if(!pick){if(id!=null)m.pick={id,i,castle:post.id};return}
    m.pick=null;
    if(pick.i!==i)s.send('transfer43',[side,side,pick.id,i],post.id);
  };
  const w=Math.min(W-10,966),h=Math.min(H-10,734),x=(W-w)/2,y=(H-h)/2;
  const narrow=w<575&&h>w,short=h<485,pad=w<580?12:21;
  const head=short?46:narrow?65:80,badge=w<430?0:head*.65;
  const gap=short?6:11,tabH=short?32:44,tabY=y+head+gap;
  const start=tabY+tabH+gap,end=y+h-(short?36:55),inner=w-pad*2;
  const body=end-start, labelH=short?20:28;
  const mapW=narrow?inner:inner*.49,mapH=narrow?Math.min(body*.48,inner*.94):body;
  const listX=narrow?x+pad:x+pad+mapW+gap,listY=narrow?start+mapH+gap:start;
  const listW=x+w-pad-listX,step=(end-listY-labelH)/entries.length;
  const left=x+(badge?26+badge:pad+4);
  s.pages=1;
  u.rect(0,0,W,H,'#0e0912a6');
  casework(u,x,y,w,h,head,'shield',badge);
  const nav=s.stack.length?2:1,btn=Math.min(head-5,45);
  txt('Lähtöpaikat',left,y+head*(short?.53:.36),short?21:Math.min(31,w*.066),brass,'left',x+w-nav*btn-left-15,true);
  if(!short)txt(narrow?'Nopeus määrää vuorot.':'Vuorojärjestys määräytyy nopeudesta.',left,y+head*.74,Math.min(16,w*.04),cream,'left',x+w-nav*btn-left-15);
  for(let i=0;i<nav;i++){
    const a=x+w-8-btn*(i+1),b=y+(head-btn)/2;
    knob(c,a+btn/2,b+btn/2,btn,i,inside(s,a,b,btn,btn));
    hit(a,b,btn,btn,i?'Takaisin':'Sulje',i?s.back:s.close);
  }
  for(const [j,label] of ['Linna','Retki'].entries()){
    const tw=(inner-gap)/2,a=x+pad+j*(tw+gap),name=leaders[j?post.scout:post.guard]?.name;
    emboss(c,{x:a,y:tabY,w:tw,h:tabH},inside(s,a,tabY,tw,tabH),side===j);
    txt(label+(name?' · '+name:''),a+tw/2,tabY+tabH/2,short?15:19,side===j?cream:brass,'center',tw-12,true);
    hit(a,tabY,tw,tabH,label,()=>{m.key=j;m.pick=null;s.focus=-1});
  }
  txt(walls?'Linnan portti   ·   Vihollinen →':'Etulinja oikealla   ·   Vihollinen →',x+pad+mapW/2,start+labelH/2,short?12:15,brass,'center',mapW-6);
  field(u,{x:x+pad,y:start+labelH,w:mapW,h:mapH-labelH},entries,walls);
  const f=Math.min(19,step*.46,listW*.052),small=Math.min(15,step*.42,listW*.047);
  txt('Paikka  ·  Ryhmä',listX+4,listY+labelH/2,small,brass,'left',listW*.58);
  txt(short?'Nopeus = aloite':'Nopeus',listX+listW-6,listY+labelH/2,small,brass,'right',listW*.4);
  for(const entry of entries){
    const {id,i,a,b,d}=entry,filled=id!=null,selected=pick?.i===i;
    const top=listY+labelH+i*step,mid=top+step/2;
    const active=filled||!!pick,hover=active&&(inside(s,listX,top,listW,step)||inside(s,a-d*.48,b-d*.42,d*.96,d*.84));
    const lit=hover||selected,ink=selected?sage:filled?cream:brass;
    hex(c,a,b,d,selected?'#207263':hover?'#815433':filled?'#321e16':'#150f0cc9',lit?sage:brass);
    if(filled)portrait(u,id,a,b,d*.83);
    const nx=a-(filled?d*.27:0),ny=b-(filled?d*.25:0),r=Math.max(7,d*(filled?.177:.23));
    if(filled)plate(c,{x:nx-r,y:ny-r,w:r*2,h:r*2},selected?'#123f30':'#23130b',ink,r);
    txt(i+1,nx,ny,Math.max(11,r*1.52),ink,'center',2*r,true);
    if(lit)plate(c,{x:listX,y:top+1,w:listW,h:step-2},selected?'#153d31':'#593723',selected?sage:brass);
    else u.rect(listX,top+step-1,listW,1,'#e1ba733b');
    const icon=Math.min(step*.78,listW*.134),offset=icon+f*2.35;
    txt(i+1,listX+f*.9,mid,f,ink,'center',f*1.5,true);
    if(filled)portrait(u,id,listX+f*1.8+icon/2,mid,icon);
    const name=filled?cards[id].name+' × '+force.troops42[id]:'Vapaa paikka';
    const rune=force.runes[id],detail=runes[rune]&&step>48;
    txt(name,listX+offset,mid-(detail?9:0),f,filled?ink:'#cab699','left',listW-offset-f*2.7,true);
    if(detail)txt(runes[rune].name,listX+offset,mid+11,13,sage,'left',listW-offset-f*2.7);
    if(filled)txt(speedOf({type:id,rune}),listX+listW-f*1.25,mid,f,sage,'center');
    if(active){
      hit(a-d*.48,b-d*.42,d*.96,d*.84,'Heksa '+(i+1),()=>choose(entry));
      hit(listX,top,listW,step,'Paikka '+(i+1)+' · '+name,()=>choose(entry));
    }
  }
  const prompt=pick?cards[pick.id].name+(narrow?' · Valitse paikka.':' · Valitse uusi paikka tai peru valitsemalla sama.')
    :!force.army.length?'Lisää ensin ryhmä reservistä.':narrow?'Valitse ryhmä ja uusi paikka.'
    :'Valitse ryhmä ja sitten uusi paikka. Varatulla paikalla ryhmät vaihtavat keskenään.';
  txt(prompt,W/2,(end+y+h)/2-2,short?13:16,pick?sage:cream,'center',inner-4);
}