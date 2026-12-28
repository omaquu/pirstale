import {routeRail52} from './routeRail52.mjs';
import {offset53,panel53} from './layout53.mjs';
import {questMark59,openQuest59} from './questGuide59.mjs';
import {chaptersFor} from './chronicle40.mjs';
import {icon,rule} from './ornament36.mjs';
import {gold,mint,light} from './ink35.mjs';
import {bind,gradient,metal,plate,over,mid} from './table42.mjs';
import {logFrame} from './chrome38.mjs';
import {directions52} from './wayfinder52.mjs';

// Draw separately adjustable controls in deck space; no extra wood behind it.
function quest(s,u,r){
  const {c,txt}=u,{x,y,w,h}=r,cy=mid(r),state=questMark59(s),ready=state==='ready';
  const color=ready?'#8ff5a9':'#ffce48',d=Math.min(h*.36,w*.135,27),cx=x+d+8;
  const name=chaptersFor(s.g)[s.g.chronicle?.next]?.name;
  const hot=over(s,r);
  plate(c,r,gradient(c,y,h,ready?'#295344':hot?'#854721':'#693416',ready?'#0c2726':'#2e1110'),metal(c,y,h),5);
  c.save();
  const pulse=(s.reduce||!state||ready) ? .5 : (1+Math.sin(performance.now()*.004))*.5;
  c.shadowBlur=6+10*pulse;c.shadowColor=color;c.fillStyle='#231419';c.strokeStyle=color;c.lineWidth=1.5;
  c.beginPath();c.arc(cx,cy,d*(.86+.10*pulse),0,2*Math.PI);c.fill();c.stroke();c.restore();
  if(ready){
    c.save();c.lineWidth=Math.max(2,d*.2);c.strokeStyle=color;c.lineCap='round';c.beginPath();
    c.moveTo(cx-d*.45,cy);c.lineTo(cx-d*.12,cy+d*.32);c.lineTo(cx+d*.5,cy-d*.36);c.stroke();c.restore();
  }else txt(state?'!':'✓',cx,cy,d*1.52,color,'center',d*1.5,true);
  const f=Math.min(19,w*.109,h*.43),wide=h>=49&&w>=152&&name;
  txt(ready?'Lunasta':'Tehtävät',cx+d+7,cy-(wide?9:0),f,ready?color:light,'left',w-2*d-22,true);
  if(wide)txt(name,cx+d+7,cy+11,Math.min(f*.82,13),gold,'left',w-2*d-21);
  bind(u,r,'Tehtäväopas',()=>openQuest59(s));
  s.guideBox40=r;
}
function links(s,u,r){
  const {c,txt}=u,{x,y,w,h}=r,actions=directions52(s);
  const n=h<144?3:4,cell=h/n;
  function link(label,symbol,run,i,half,caption=label){
    const width=half==null?w:w/2,px=x+(half||0)*width,py=y+i*cell,cy=py+cell/2;
    const b={x:px,y:py,w:width,h:cell-1},hot=over(s,b),map=label==='Retkikartta';
    const size=Math.min(cell*.56,22),cut=width>=115;
    plate(c,b,gradient(c,py,cell,hot?'#884d26':map?'#3b5f58':'#42232a',map?'#132728':'#1c1015'),hot?gold:'#987041',3);
    if(cut)icon(c,symbol,px+size*.75+3,cy,size,map?mint:gold);
    txt(caption,px+(cut?size+12:width/2),cy,Math.min(17,cell*.46,width*.17),map?mint:light,cut?'left':'center',width-(cut?size+16:6),true);
    bind(u,b,label,run);
  }
  link('Vuorokaudenaika','time',()=>s.open('cycle41'),0,null,s.sun41?.time||'Kello');
  for(const [i,index] of [1,2,3].entries()){
    const a=actions[index];if(i&&n===3)continue;
    link(a.name,a.symbol,a.run,i?2:1,i?i-1:null);
  }
  link('Kätkön toiminnot','log',()=>s.open('routes52'),n-1,0,'Valikko');
  link('Asetukset','gear',()=>s.open('settings'),n-1,1);
  s.nav38=r;
}
export function dock59(s,u){
  if(s.reserveOpen43)return;
  if(!s.deck43?.dock59){
    routeRail52(s,u,u.W,6);
  }
  const deck=s.deck43?.dock59,parent=offset53(s,'deck');
  const phone=!deck;
  const p=deck??{x:6,y:6,w:Math.min(155,u.W*.41),h:46};
  const guide={...p,h:phone?39:Math.min(82,p.h*.26),parent:phone?null:parent};
  const fold=phone&&!s.fold40&&!s.exchange40&&!s.amount59;
  panel53(s,u,'guide','Tehtävät',fold?{...guide,h:81}:guide,()=>{
    quest(s,u,guide);
    if(fold)u.button(p.x,p.y+42,p.w,39,'Piilota joukot',()=>{
      s.fold40=true;s.engine59=s.exchange40=null;s.mx=s.my=-500;
    });
  });
  if(deck){
    const nav={...p,y:p.y+guide.h+2,h:p.h-guide.h-2,parent};
    panel53(s,u,'cityNav','Kätkön valikko',nav,()=>links(s,u,nav));
  }
}
export function feed59(s,u){
  const {W,H,c,txt}=u;
  const narrow=!s.deck43?.dock59||H<490;
  const expand=s.cityLog40??!narrow;
  const events=[...new Set([...s.log,...(s.g.news??[])].filter(Boolean))].slice(0,4);
  const w=Math.min(W-18,expand?Math.max(282,Math.min(405,W*.232)):114);
  const h=expand?44+22*Math.max(1,events.length):34,x=W-w-10,y=!s.deck43?.dock59?(s.nav38?.y??6)+(s.nav38?.h??76)+5:10;
  const r={x,y,w,h};
  panel53(s,u,'cityLog','Loki',r,()=>{
    logFrame(u,x,y,w,h);icon(c,'log',x+20,y+17,17,gold);
    txt('Loki',x+36,y+17,16,gold,'left',w-66,true);
    if(expand){
      txt('Päivä '+s.g.day,x+w-42,y+17,13,light,'right',w-130);
      rule(c,x+10,y+34,w-20);
      for(const [i,text] of (events.length?events:['Ei vielä tapahtumia']).entries()){
        const line=String(text).replace(/\s+/g,' '),max=Math.floor((w-35)/7);
        txt('◆',x+15,y+48+i*22,8,i?gold:mint,'center',10);
        txt(line.length>max?line.slice(0,max-1)+'…':line,x+27,y+48+i*22,13,i?light:mint,'left',w-37);
      }
      bind(u,r,'Avaa päiväkirja',()=>s.open('report'));s.log38=r;
    }else bind(u,r,'Näytä loki',()=>{s.cityLog40=true});
    txt(expand?'−':'+',x+w-19,y+17,21,gold,'center',22);
    u.hit(x+w-37,y,37,35,expand?'Pienennä loki':'Laajenna loki',()=>{s.cityLog40=!expand});
  });
}
