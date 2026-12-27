// The common canvas menu. Keep the model's callbacks, even when two rows
// share the same translated name. Only charted sites participate in grouping.
import { around, coords } from './land.mjs';
import { known } from './vision.mjs';
// Last painted leaf per menu object, never part of a save or a command.
const navigation=new WeakMap();
import { brass, cream, sage, gradient, casework, knob, pin, illustrate, motif } from './menu43-art.mjs';

const symbols={routes52:'compass',rune52:'forge',ward52:'shield',day47:'time',end47:'time',recall47:'castle',places:'compass', realm:'castle', settings:'gear', cycle41:'time', production:'mine',
  market:'scale', item:'scale', mirella42:'scale', auction42:'scale', confirmTrade42:'scale',
  cards:'cards', card:'cards', odds42:'cards', picks:'cards', purchase42:'cards', oath:'cards',
  districts43:'castle', district43:'shield', season42:'time', walls:'shield', engine49:'sword', defense:'shield', defend:'shield', retreat:'sword', craft:'forge',
  heroes:'hero', duties42:'hero', hero:'hero', sellHero42:'hero', supplyDesk42:'crate', reserve:'crate'};
const siteType={town:'Kylä',chest:'Arkku',shrine:'Pyhäkkö',well:'Kaivo',wreck:'Hylky'};
function atlas(g,rows) {
  // The legacy rows expose no ID for owned sites. Join by their original
  // distance order, checking the label before associating any illustration.
  const [x,y]=coords(g.at), distance=p=>Math.hypot(x-p.x,y-p.y);
  const visible=around(x,y,18,18,g.seed).filter(p=>known(g,p.x,p.y)).sort((a,b)=>distance(a)-distance(b));
  const own=[],others=[],extra=[];
  rows.forEach((r,i)=>{
    const p=visible[i],owned=p&&g.owners?.[p.id]==='player';
    if(p&&r.title===p.name&&r.desc.startsWith((owned?'Oma':p.id)+' ')){
      const label=r.desc.slice(r.desc.indexOf('·')+1).trim();
      const detail=siteType[p.kind]?siteType[p.kind]+' · '+label:label;
      (owned?own:others).push({...r,site:p,detail,owned});
    }else extra.push({...r,home:r.title==='Palaa kotiin'});
  });
  for(const a of [own,others])for(const r of a)r.group=(r.owned?'Omat kohteet':'Muut kohteet')+'   ·   '+a.length;
  return [...own,...others,...extra];
}
function font(c,size,serif) {
  c.font=serif?`bold ${size}px Georgia,sans-serif`:`600 ${size}px Segoe UI,sans-serif`;
}
// Prefer complete words to condensed lettering. Cap at two lines only for
// extreme lengths; ink.txt's maxWidth retains the entire last line.
function wrap(c,value,width,size,serif=false) {
  if(!value)return [];
  const text=String(value).trim();font(c,size,serif);
  if(c.measureText(text).width<=width*1.04)return [text];
  let best,score=Infinity;
  for(const sep of text.matchAll(/\s+/g)){
    const i=sep.index,a=text.slice(0,i),b=text.slice(i+sep[0].length);
    const len=Math.max(c.measureText(a).width,c.measureText(b).width)+(b.startsWith('·')?24:0);
    if(len<score){best=[a,b];score=len}
  }
  return best||[text];
}
function paginate(entries,height,groupH) {
  const pages=[];let page;
  for(const r of entries){
    let band=r.group && page?.last!==r.group?groupH:0;
    if(!page || page.used+r.h+band>height){
      page={rows:[],used:0};pages.push(page);band=r.group?groupH:0;
    }
    page.rows.push({...r,band});page.used+=r.h+band;page.last=r.group;
  }
  return pages.length?pages:[{rows:[],used:0}];
}
function arrow(c,x,y,selected,lit) {
  c.save(); c.translate(x,y); c.lineWidth=lit?2.45:1.75;c.lineJoin='round'; c.lineCap='round';
  c.beginPath();
  if(selected){c.moveTo(-6,0);c.lineTo(-2,4);c.lineTo(6,-5)}
  else{c.moveTo(-2,-5);c.lineTo(3,0);c.lineTo(-2,5)}
  c.strokeStyle=selected?sage:lit?'#fff5bf':'#dab076';c.stroke(); c.restore();
}
function over(s,x,y,w,h){return s.mx>=x&&s.mx<x+w&&s.my>=y&&s.my<y+h}
function divider(u,x,y,w){
  u.rect(x,y-1,w,1,'#0a0807bd');
  u.rect(x,y,w,1,gradient(u.c,x,y,w,0,'#e3ac5b18','#e3ac5b60','#e3ac5b17'));
}
function section(u,r,x,y,w) {
  const {c,txt,rect}=u,color=r.owned?sage:brass;
  rect(x,y,w,r.band,gradient(c,x,y,w,0,r.owned?'#18352efa':'#462b17fa','#1a150ed9','#110c0ada'));
  const mid=y+r.band/2;
  pin(c,x+17,mid,color);
  const name=r.group.toUpperCase();font(c,12);
  const end=35+c.measureText(name).width;
  txt(name,x+31,mid,12,color,'left',w-38);
  if(end<w-10)rect(x+end+6,Math.floor(mid),w-end-9,1,gradient(c,x+end,y,w-end,0,color+'85',color+'09'));
}
function rowView(s,u,r,x,y,w) {
  const {c,rect,txt,hit}=u,{h,tw,fs,ds}=r;
  const lit=!!r.fn&&(over(s,x,y,w,h)||s.focus===s.areas.length), mid=y+h/2;
  const chosen=r.on&&['cycle41','realm','oath','cards'].includes(s.m.tab)&&!(s.m.tab==='realm'&&r.visual.scene==null)&&!(s.m.tab==='cards'&&r.art==null);
  const emphasized=r.on&&r.fn;
  if(lit||emphasized||r.home){
    const glow=lit?'#df983851':chosen?'#54885240':'#c574282f';
    rect(x,y,w,h,gradient(c,x,y,w,0,glow,glow,'#ad621116'));
    rect(x,y+3,3,h-6,lit?'#ffe098':chosen?sage:brass);
  }else if(!r.fn)rect(x,y,w,h,'#10100f56');
  if(r.artW)illustrate(s,u,r.visual,x,y+1,r.artW,h-2);
  const X=x+(r.artW?r.artW+7:12), sunny=lit?'#fff6d8':emphasized||r.home?'#ffda90':cream;
  if(r.valueWidth){
    // Quantities, quotes and short settings form one aligned value column.
    txt(r.title,X,mid,r.fs,sunny,'left',tw-r.valueWidth-8,r.serif);
    txt(r.desc,X+tw,mid,r.ds,r.fn?brass:cream,'right',r.valueWidth);
    arrow(c,x+w-15,mid,chosen,lit);
    hit(x,y,w,h,r.title,r.fn);divider(u,x,y+h,w);
    return;
  }
  const base=mid-r.linesH/2;
  let Y=base;
  for(const line of r.names){
    txt(line,X,Y+(fs+3)/2,fs,r.fn?sunny:'#e4cfae','left',tw,r.serif);Y+=fs+3;
  }
  Y+=2;
  for(const line of r.details){
    txt(line,X,Y+(ds+3)/2,ds,lit?'#fff0d3':r.fn?'#decfbb':'#d7c7ae','left',tw);Y+=ds+3;
  }
  if(r.coordW){
    const start=x+w-r.coordW-30,col=r.owned?sage:brass;
    pin(c,start+6,mid,col);txt(r.site.id,start+18,mid,14,col,'left',r.coordW-19);
  }
  if(r.fn){
    arrow(c,x+w-15,mid,chosen,lit);
    hit(x,y,w,h,r.title,r.fn);
  }
  divider(u,x,y+h,w);
}
export function list43(s,u,{title,sub,rows,hero,card,anchor,compact,close}) {
  const {c,H,W,hit,rect,txt,face}=u,{m}=s,tab=m.tab,map=tab==='places',symbol=symbols[tab]||'log';
  const short=H<520,edge=H<420||W<380?4:10,gap=12;
  const cw=card!=null&&W>=650?Math.floor(Math.min(306,W*.36,(H-2*edge)/1.407)):0;
  const limit=compact?393:map?502:rows.length<=3?428:482;
  const w=Math.min(W-2*edge-(cw?cw+gap:0),limit),inner=w-14,narrow=w<340;
  const btn=narrow?38:44,nav=btn*(s.stack.length?2:1),
    badge=w>=358&&H>=380?(short?42:w<415?45:59):0,
    left=badge?badge+27:15, titleW=w-left-nav-12;
  let titleSize=narrow?19:short?21:map?30:25;
  font(c,titleSize,true);
  titleSize=Math.max(narrow?16:18,Math.min(titleSize,Math.floor(titleSize*titleW/Math.max(1,c.measureText(title).width))));
  const headings=wrap(c,title,titleW,titleSize,true),subSize=narrow?12:short?13:14;
  const fullSub=['craft','rune52','ward52','oath','cycle41'].includes(tab)&&s.g.strategy46;
  const subW=w-left-15-(!fullSub&&headings.length===1&&(!narrow||short)?nav:0);
  const subtitles=wrap(c,sub,subW,subSize);
  const extra=fullSub?Math.max(0,btn-6-headings.length*(titleSize+3)):0;
  const linesH=headings.length*(titleSize+3)+subtitles.length*(subSize+3)+4+extra;
  const head=Math.max(short?59:narrow?72:map?98:87,linesH+(short?14:22));
  const groupH=short?23:28,foot=short?40:46;
  const list=map?atlas(s.g,rows):rows;
  // Fit a discovered neighbourhood on one leaf when a few pixels of
  // spacing are all that separate it from a second page. Never shrink type.
  const sites=list.filter(r=>r.site),groups=new Set(sites.map(r=>r.group)).size;
  const available=H-2*edge-head-12;
  const siteH=Math.floor((available-groups*groupH-56)/Math.max(1,sites.length));
  const lineHeight=short?51:siteH>=54?Math.min(70,siteH):H<684?55:64;
  const entries=list.map(r=>{
    const visual=motif(s,r,symbol),serif=!!r.fn&&w>288;
    const artW=visual.site||visual.scene!=null?(narrow?48:short?62:w<420?71:89):
      Object.keys(visual).length && (!narrow||visual.art!=null||visual.material||visual.building)?(narrow?36:short?45:56):0;
    const coordW=r.site&&w>=383?Math.max(64,r.site.id.length*8+23):0;
    const tw=inner-(artW?artW+7:12)-(r.fn?29:12)-coordW;
    const fs=narrow?14:short?15:r.site?18:r.fn?16:15,ds=narrow?12:short?13:14;
    const detail=r.site?(coordW?'':r.site.id+' · ')+r.detail:r.desc;
    if(r.fn&&detail&&['market','item','reserve','cycle41','settings'].includes(tab)){
      font(c,ds);const valueWidth=Math.ceil(c.measureText(detail).width)+2;
      font(c,fs,serif);
      if(c.measureText(r.title).width+valueWidth+24<=tw)
        return {...r,visual,serif,artW,tw,fs,ds,h:short?44:49,valueWidth};
    }
    const names=wrap(c,r.title,tw,fs,serif),details=wrap(c,detail,tw,ds);
    const linesH=names.length*(fs+3)+details.length*(ds+3)+(details.length?2:0);
    const h=Math.max(r.site?lineHeight:r.fn?(short?45:narrow?49:56):32,
      linesH+(short?7:r.fn?12:9));
    return {...r,visual,serif,artW,coordW,tw,fs,ds,names,details,h,linesH};
  });
  let pages=paginate(entries,available,groupH);
  if(pages.length>1)pages=paginate(entries,available-foot,groupH);
  m.page=Math.min(Math.max(0,m.page||0),pages.length-1);s.pages=pages.length;
  const page=pages[m.page],pager=pages.length>1;
  // Keep the footer stationary when the last leaf has fewer entries.
  const body=Math.max(...pages.map(q=>q.used)),h=head+body+12+(pager?foot:0);
  const point=anchor==null?null:s.plots?.find(q=>q.plot===anchor);
  let x=Math.max(edge,W-w-24),y=Math.floor((H-h)/2);
  if(point){x=point.x>W/2?edge:W-w-edge;y=point.y>H*.57?edge:H-h-edge}
  else if(cw)x=Math.floor((W+cw+gap-w)/2);
  else if(w>W*.75||rows.length<=3||card!=null)x=Math.floor((W-w)/2);
  c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  if(!point)rect(0,0,W,H,'#0a090952');
  if(cw)face(card,hero,x-cw-gap,(H-cw*1.40625)/2,cw);
  else if(card!=null&&H-h>170){
    const width=Math.min(260,W*.79,(H-h-24)/1.40625);
    y=H-h-8;face(card,hero,(W-width)/2,(y-width*1.40625)/2,width);
  }
  const last=navigation.get(m);
  // Wheel/resize can replace the focused command at the same numeric index.
  // Never send a different command on Enter. The backdrop and × are a
  // single keyboard destination; only the pointer needs both hit shapes.
  if(last&&(last.page!==m.page||last.w!==w||last.H!==H))s.focus=-1;
  if(s.focus===0)s.focus=last?.focus===1?last.count-1:1;
  // A hole in the dismiss target keeps inert information from closing the
  // menu, without adding a blank full-panel stop to the keyboard order.
  hit(0,0,W,H,'Sulje',close,(a,b)=>a<x||b<y||a>x+w||b>y+h);
  if(s.layout53){
    const offset=cw?cw+gap:0;
    s.layout53.dialog=card!=null?{x:x-offset,y:0,w:w+offset,h:H}:{x,y,w,h};
  }
  casework(u,x,y,w,h,head,symbol,badge);
  font(c,titleSize,true);
  const extent=Math.max(...headings.map(line=>c.measureText(line).width));
  if(left+extent>w*.51){
    const shade=gradient(c,x+left,y,Math.min(w-left-7,extent+55),0,'#120d0b00','#110c0a99','#110c0a99','#110c0a00');
    rect(x+left,y+7,Math.min(w-left-7,extent+55),head-8,shade);
  }
  c.save();c.shadowColor='#080400';c.shadowBlur=5;
  let baseline=y+Math.round((head-linesH)/2)+3;
  const gilt=gradient(c,x,baseline,0,titleSize,'#fff7cd','#ffdf9a','#d8914f');
  for(const line of headings){txt(line,x+left,baseline+(titleSize+3)/2,titleSize,gilt,'left',titleW,true);baseline+=titleSize+3}
  baseline+=extra;
  for(const line of subtitles){txt(line,x+left,baseline+4+(subSize+3)/2,subSize,cream,'left',subW);baseline+=subSize+3}
  c.restore();
  for(let i=0;i<(s.stack.length?2:1);i++){
    const a=x+w-8-btn*(i+1),b=y+7;
    knob(c,a+btn/2,b+btn/2,btn,i,over(s,a,b,btn,btn)||s.focus===s.areas.length||(!i&&s.focus===0));
    hit(a,b,btn,btn,i?'‹':'×',i?s.back:close);
  }
  let top=y+head+2;
  for(const r of page.rows){
    if(r.band)section(u,r,x+7,top,inner);
    top+=r.band;rowView(s,u,r,x+7,top,inner);top+=r.h;
  }
  if(pager){
    const a=y+h-foot-9,width=Math.min(120,(inner-44)/2);
    rect(x+7,a,inner,foot,'#130f0dac');divider(u,x+7,a,inner);
    for(const dir of [-1,1]){
      const enabled=pages[m.page+dir]!=null,start=dir<0?x+7:x+w-7-width,label=dir<0?'‹ Edellinen':'Lisää ›';
      const lit=enabled&&(over(s,start,a,width,foot)||s.focus===s.areas.length);
      if(lit)rect(start,a,width,foot,'#e69b382a');
      txt(label,start+width/2,a+foot/2,narrow?12:14,enabled?lit?cream:brass:'#a6957f','center',width-5);
      if(enabled)hit(start,a,width,foot,label,()=>{m.page+=dir;s.focus=-1});
    }
    txt(`${m.page+1} / ${pages.length}`,x+w/2,a+foot/2,13,cream,'center',inner-2*width);
  }
  if(s.focus>=s.areas.length)s.focus=-1;
  navigation.set(m,{page:m.page,w,H,focus:s.focus,count:s.areas.length});
  c.restore();
}