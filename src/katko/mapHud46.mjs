import {commander49} from './artillery49.mjs';
import {fallen51} from './revival51-state.mjs';
import {clock42,now42} from './fort42trim.mjs';
import {heroTag47} from './city47.mjs';
// Local to the existing right rail. Browsing a town must never change the
// army, movement allowance or portrait before the server switches leader.
import { walnut46, icon, bevel, rule } from './ornament36.mjs';
import { image, light, gold, mint } from './ink35.mjs';
import { hero43 } from './force35.mjs';
import { budget } from './travel35.mjs';
import { townPlate40, houseArt36 } from './town35.mjs';

export function chart46(w,h){
  const split=h<500 && w>h*.4;
  const width=split?Math.floor(w*.5):w;
  const size=Math.min(width*.94,h*(split?.26:.27));
  return {split,width,size,pad:Math.min(12,Math.max(5,w*.04))};
}

function district(ui,x,y,w,h,tools){
  const {s,c,hit,u,view:{seat,cities,mines}}=ui;
  const many=cities.length>1,small=w<178,font=Math.min(16,Math.max(11,w*.055),h*.15);
  const arrow=many?Math.min(38,w*.27):0,banner=w-arrow*(small?1:2),left=small?x:x+arrow;
  const height=h*.62;
  if(seat){
    const picture=banner>155?Math.min(banner*.38,height*1.48):0;
    c.save();c.beginPath();c.rect(left,y,banner,height);c.clip();
    u.rect(left,y,banner,height,'#170c0bd9');
    if(picture){
      const bg=townPlate40(seat.people);
      if(bg)c.drawImage(bg,0,0,bg.width,bg.width*height/banner,left,y,banner,height);
      houseArt36(c,seat.people,'castle',seat.level,left,y,picture,height);
      const shade=c.createLinearGradient(left,0,left+banner,0);
      shade.addColorStop(0,'#1d070700');shade.addColorStop(.24,'#1d070720');
      shade.addColorStop(.43,'#220b0eea');shade.addColorStop(1,'#130807fa');
      u.rect(left,y,banner,height,shade);
    }
    const status=tools.cityStatus(seat),mid=left+(banner+picture)/2,span=banner-picture-6;
    u.txt(seat.name,mid,y+height*.34,Math.min(font*1.42,height*.38),light,'center',span,true);
    u.txt(status || `${seat.type} T${seat.level}${small?'':'  ·  Muuri '+seat.walls+'/3'}`,
      mid,y+height*.72,font,seat.siege?'#ff8b79':gold,'center',span);
    if(seat.building)u.rect(left,y+height-3,banner*seat.progress,3,gold);
    c.restore();bevel(c,left,y,banner,height);
    hit(left,y,banner,height,seat.name,()=>tools.visit(ui));
    if(many)for(const d of small?[1]:[-1,1]){
      const a=d<0?x:x+w-arrow;
      u.txt(d<0?'‹':'›',a+arrow/2,y+height*.45,Math.min(35,height*.79),gold,'center',arrow-2,true);
      hit(a,y,arrow,height,d<0?'Edellinen kaupunki':'Seuraava kaupunki',()=>tools.stepCity(ui,d));
    }
  }else u.txt('Ei kaupunkeja',x+w/2,y+height/2,font,gold,'center',w);
  // When paging through holdings keep a separate, explicit change order.
  const change=seat && seat.scout!==s.g.leader, width=change?w*.44:w;
  const n=mines.ore+mines.shards+mines.cave,b=y+height,mid=b+(h-height)/2;
  if(width>108)icon(c,'mine',x+width*.2,mid,font*1.28);
  u.txt(width<64?'Tuotanto':`Tuotanto · ${n}  ›`,x+width*(width>108?.55:.5),mid,font,gold,'center',width*(width>108?.56:.92));
  hit(x,b,width,h-height,'Tuotantokohteet',()=>s.open('production'));
  if(change){
    const vacant=seat.scout==null,down=!vacant&&fallen51(s.g,seat.scout),title=down?'Majatalo':vacant?'Nimeä retkeläinen':'Valitse retkeläinen';
    u.rect(x+width,b+4,1,h-height-8,'#deb27099');
    u.txt(small&&!down?(vacant?'Nimeä':'Vaihda'):title,x+(w+width)/2,mid,font,mint,'center',w-width-4);
    hit(x+width,b,w-width,h-height,title,()=>{
      if(down)return s.open('revive51');
      if(vacant)s.open('assign42','scout',seat.id);
      else s.send('hero',seat.scout);
    });
  }
}

function commander(ui,x,y,w,h,font,emblem){
  const {s,u,c,hit}=ui,{leader,id,post}=ui.view.scout;
  if(!leader){
    u.txt('Ei retkeläistä',x+w/2,y+h/2,font,gold,'center',w);
    return;
  }
  const single=w<143,roomy=h>=font*7.8;
  const caption=single?Math.min(h*.32,font*(h>font*14?4:1.9)):0;
  const cardW=Math.min(single?w*.91:w*.49,(h-caption-6)*512/720);
  const cardH=cardW*720/512,span=single?w:Math.max(cardW+6,w*.44);
  const left=x+(span-cardW)/2,top=y+(h-cardH-caption)/2;
  u.face(id,true,left,top,cardW,null);
  hit(x,y,span,h-caption,leader.name,()=>{
    const g=s.g;
    if(fallen51(g,id))return s.open('revive51');
    if(g.leader===id && hero43(g,id)?.instance===leader.instance && g.owners[post]==='player' &&
      g.posts42.some(p=>p.id===post && p.scout===id))s.open('heroSeat43','scout',post);
  },{id,hero:true});
  const a=single?x:x+span,b=single?y+h-caption:y,rest=single?w:w-span,cx=a+rest/2;
  const tag=heroTag47(s.g,id),down=fallen51(s.g,id),physical=commander49(s.g,id);
  const n=s.g.strategy46.catapults?.filter(k=>k===physical).length??0;
  const status=down?'Kaatunut':n?`Katapultit ${n}/2`:'';
  hit(a,b,rest,caption||h,'Komentaja',()=>down?s.open('revive51'):s.open('hero',id));
  if(single){
    const extra=caption>font*3;
    u.txt(leader.name+' '+tag,cx,b+caption*(extra?.24:.5),font*1.2,light,'center',rest-5,true);
    if(extra)u.txt(down?'Majatalo ›':status||'Tiedot  ›',cx,b+caption*.72,font,mint,'center',rest-6);
    return;
  }
  u.txt(leader.name,cx,b+h*.15,Math.min(h*.22,font*1.55),light,'center',rest-12,true);
  u.txt(tag,cx,b+h*.32,font*.93,gold,'center',rest-6);
  if(roomy){
    rule(c,a+5,b+h*.43,rest-10);
    u.txt(status||'Retkeläinen',cx,b+h*.55,font,gold,'center',rest-6);
  }
  const speed=`Nopeus  ${leader.stats.speed}`,mark=roomy&&rest>font*8;
  if(mark)emblem(c,'speed',cx-font*2.35,b+h*.71,gold);
  u.txt(!roomy&&status?status:speed,cx+(mark?font*.64:0),b+h*(roomy?.71:.56),font,light,'center',rest-6);
  u.txt(down?'Majatalo  ›':'Tiedot  ›',cx,b+h*(roomy?.89:.82),font,mint,'center',rest-6,true);
}

function company(ui,x,y,w,h,font,troop){
  const {s,u,c,hit,view:{scout:{units,slots}}}=ui;
  const total=units.reduce((sum,v)=>sum+v.n,0);
  const head=Math.min(h*.22,font*2.2);
  const title=w<143?`Retki · ${total}`:`Retkijoukko · ${total}`;
  u.txt(title,x+w/2,y+head/2,Math.min(head*.65,font*1.12),gold,'center',w*.74,true);
  for(const side of [.08,.92]){
    u.rect(x+w*(side-.06),y+head/2,w*.12,1,'#daac6599');
    u.rect(x+w*side-1.5,y+head/2-1,3,3,gold);
  }
  hit(x,y,w,head,'Sotajoukko',()=>s.open('cards'));
  y+=head;h-=head;
  // Seven stable sockets plus the always accessible recruiting seal.
  const columns=h>w*1.45?2:4,rows=8/columns;
  const dx=w/columns,dy=Math.min(h/rows,dx*1.48),gap=Math.min(3,dx*.04,dy*.05);
  const width=dx-2*gap,height=dy-2*gap;
  y+=(h-rows*dy)/2;
  [...slots,'hire'].forEach((unit,i)=>{
    const a=x+(i%columns)*dx+gap,b=y+Math.floor(i/columns)*dy+gap;
    const cx=a+width/2,cy=b+height/2;
    if(unit==='hire'){
      u.rect(a,b,width,height,'#66341d');bevel(c,a,b,width,height,true);
      const symbol=height>37;
      if(symbol)icon(c,'sword',cx,b+height*.37,Math.min(width*.52,height*.44),gold);
      u.txt('Värvää',cx,symbol?b+height*.73:cy,font*.94,light,'center',width-9);
      hit(a,b,width,height,'Värvää',()=>s.open('train41'));
    }else if(unit)troop(ui,unit,{title:'Retki',color:gold},a,b,width,height,font);
    else{
      c.save();c.beginPath();c.roundRect(a,b,width,height,5);
      c.fillStyle='#160b10cf';c.fill();c.strokeStyle='#986842';c.lineWidth=1.2;c.stroke();c.restore();
      icon(c,'shield',cx,cy,Math.min(width,height)*.5,'#936d4a');
      hit(a,b,width,height,'Vapaa paikka '+(i+1),()=>s.open('cards'));
    }
  });
}

// Only the lettering uses the live clock. The frame and the hit rectangles
// stay on the cached print, and expiry never dispatches a client command.
export function paintDay51(s,u,{x,y,w,h,font}){
  const next=s.g.strategy46.daily47?.next;
  const time=Number.isFinite(next)?clock42(next-now42(s)):'–:–:–';
  const wide=w>158, tall=h>=39;
  const size=Math.min(font*1.35,h*(tall?.41:.55),w*.19);
  u.txt(time,x+w*(wide?.713:.5),y+h*(wide||!tall?.51:.66),size,light,'center',wide?w*.49:w-10);
}
function watch(ui,x,y,w,h,font,alert){
  const {s,c,u,hit}=ui;
  const stack=alert && w<168;
  const span=!alert||stack?w:Math.floor(w*.53);
  const wide=span>158;
  const night=c.createLinearGradient(0,y,0,y+h);
  night.addColorStop(0,'#403348');night.addColorStop(.24,'#1b1627');night.addColorStop(1,'#0e0d1a');
  u.rect(x,y,span,h,night);bevel(c,x,y,span,h);
  if(wide){
    icon(c,'time',x+span*.096,y+h/2,Math.min(font*1.65,h*.58),gold);
    u.txt('Päivänvaihto',x+span*.302,y+h*.51,font,gold,'center',span*.30);
  }else if(h>=39)u.txt('Päivänvaihto',x+span/2,y+h*.29,font*.92,gold,'center',span-12);
  ui.watch={x,y,w:span,h,font};
  hit(x,y,span,h,'Päivänvaihto',()=>s.open('day47'));
  if(!alert)return;
  const a=stack?x:x+span+3,b=stack?y+h+3:y,d=w-(a-x);
  u.rect(a,b,d,h,'#902923');bevel(c,a,b,d,h,true);
  if(d>105)icon(c,'shield',a+d*.18,b+h/2,font*1.32,light);
  u.txt('Puolusta',a+d*(d>105?.59:.5),b+h/2,font*1.2,light,'center',d*(d>105?.62:.83),true);
  hit(a,b,d,h,'Puolusta',()=>s.open('defend'));
}

export function mapHud46(ui,w,h,tools){
  const {s,u,c,hit}=ui,{g}=s;
  const {size,width,split,pad}=chart46(w,h),inner=w-2*pad;
  const font=Math.min(18,Math.max(11,w*.051),h*.032),thin=inner<143;
  const top=size+pad*2;
  const cityH=split?top-pad*2:Math.min(h*.125,inner*.42+30);
  const start=top+(split?0:cityH),moveH=Math.min(58,Math.max(h*.064,font*2.6));
  const endH=Math.min(64,Math.max(h*.069,font*2.65)),foot=Math.min(50,Math.max(h*.05,font*2.2));
  const alert=g.pending?.length>0;
  const end=h-foot-endH-(alert && inner<168?endH+3:0),body=end-start-moveH;
  const hand=body*(thin?.41:split?.40:.45),move=start+hand;
  walnut46(c,0,0,w,h);
  // Fit the existing Pirstale filigree to the live circular chart, never
  // stretch its face or shrink the selectable map to make room for trim.
  const frame=image('sidebar36-frame'),scale=size/328;
  if(frame && width>=432*scale+8 && pad>=13*scale){
    c.drawImage(frame,0,0,432,342,(width-432*scale)/2,pad-13*scale,432*scale,342*scale);
  }
  if(split)district(ui,width,pad,w-width-pad,cityH,tools);
  else district(ui,pad,top,inner,cityH,tools);
  u.rect(pad,start,inner,hand,'#16070ba6');
  u.rect(pad,start,inner,1,'#ca93596e');
  u.rect(pad,start+hand-1,inner,1,'#ca93596e');
  commander(ui,pad,start,inner,hand,font,tools.emblem);
  if(fallen51(g,g.leader)){
    u.txt('Kaatunut · Majatalo ›',w/2,move+moveH/2,font,'#ffc794','center',inner-4,true);
    hit(pad,move,inner,moveH,'Majatalo',()=>s.open('revive51'));
  }else if(ui.view.scout.leader){
    ui.meter={active:true,max:budget(g),ap:g.ap,move,info:moveH,font,pad:pad*1.4,inner:w-pad*2.8};
    hit(pad,move,inner,moveH,'Keskitä retkeläiseen',()=>s.center());
  }
  company(ui,pad,move+moveH,inner,end-move-moveH-4,font,tools.troop);
  watch(ui,pad,end,inner,endH,font,alert);
  const {week}=ui.view;
  u.txt(`Viikko ${week}  ·  Päivä ${g.day}`,w/2,h-foot*.54,font,gold,'center',inner-8,true);
  hit(pad,h-foot,inner,foot,'Päiväkirja',()=>s.open('report'));
}