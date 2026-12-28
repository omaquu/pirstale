import {panel53} from './layout53.mjs';
import {directions52,railLayout52,lightInfo52} from './wayfinder52.mjs';
import {inlay62,seal62} from './inlay62.mjs';
import {walnut46,icon} from './ornament36.mjs';
import {gold,mint,light} from './ink35.mjs';

// A single rail for the two locations. On short screens keep the travel links
// in view; opening the remainder uses the normal scrollable canvas menu.
export function routeRail52(s,u,width,top){
 const {c,txt,rect,hit}=u;
 const limit=(s.map?u.H-84:s.city40.h-38),links=directions52(s);
 const roomy=(s.map||width>=1050) && width>=735 && limit-top>=links.length*34+44;
 const minimal=(!s.map&&width<1050)||limit-top<122 || (!s.map&&width<480) || (roomy&&s.foldRail52);
 const expanded=roomy && !s.foldRail52;
 const v=railLayout52(width,limit,top,links.length,expanded);
 if(width<480){v.w=116;v.x=width-v.w-6}
 if(minimal){v.w=width<450?116:132;v.x=width-v.w-6;v.cell=36;v.h=76;v.visible=1}
 if(s.map)v.railWidth=u.W-width;
 const {x,y,w,h,cell}=v;s.nav38={x,y,w,h};
 panel53(s,u,s.map?'mapNav':'cityNav','Kätkön valikko',v,()=>{
   c.save();
   walnut46(c,x,y,w,h);
   const inside=(a,b,d,f)=>s.mx>=a&&s.mx<a+d&&s.my>=b&&s.my<b+f;
   hit(x,y,w,h,'',()=>{});
   const rows=minimal?links.filter(b=>!b.active).slice(0,1):links.slice(0,v.visible);
   for(const [j,item] of rows.entries()){
    const a=x+5,b=y+5+j*cell,d=w-10,f=cell-1,hot=inside(a,b,d,f);
    inlay62(c,{x:a,y:b,w:d,h:f},hot,item.active||item.symbol==='compass'?'pine':'wood');
    const tone=item.active?mint:hot?'#ffebad':gold;
    seal62(c,item.symbol,a+17,b+f*.49,Math.min(f*.76,26),tone);
    txt(item.name,a+34,b+f*.51,minimal?13:15,item.active?tone:light,'left',d-40,true);
    if(item.active)rect(a+1,b+3,3,f-6,mint);
    hit(a,b,d,f,item.name,item.run);
   }
   const line=y+5+rows.length*cell,clock=()=>s.open('cycle41'),sky=s.sun41;
   const menu=()=>roomy?s.foldRail52=!s.foldRail52:s.open('routes52');
   const compact=w<145,cW=compact?w-53:w-51,ht=h-(line-y)-5;
   if(sky&&inside(x+5,line,cW,ht))s.tip=width>800?lightInfo52(sky):sky.name+' · Vain valaistus muuttuu';
   inlay62(c,{x:x+4,y:line,w:cW,h:ht},inside(x+4,line,cW,ht));
   inlay62(c,{x:x+cW+6,y:line,w:w-cW-10,h:ht},inside(x+cW+6,line,w-cW-10,ht));
   if(!compact)icon(c,'time',x+18,line+ht/2,16,gold);
   txt(sky?.time||'Kello',x+(compact?5+cW/2:62),line+ht/2,14,gold,'center',cW-8);
   hit(x+4,line,cW,ht,'Vuorokaudenaika',clock);
   const a=x+cW+6;
   rect(a,line+3,1,ht-6,'#a26c47');
   txt(roomy?(expanded?'−':'+'):'☰',a+(w-cW-10)/2,line+ht/2,20,light,'center',34);
   hit(a,line,w-cW-10,ht,roomy?(expanded?'Piilota työkalut':'Näytä työkalut'):'Kätkön toiminnot',menu);
   c.restore();
 });
}
