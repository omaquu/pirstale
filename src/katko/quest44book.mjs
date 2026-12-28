import { houseArt36 } from './town35.mjs';
import { image, gold, mint } from './ink35.mjs';
import { icon, resource, bevel } from './ornament36.mjs';
import { clock42, command, walnut } from './fort42trim.mjs';
import { leaders } from './combat.mjs';
import { SPEAR43 } from './recruit43.mjs';

// Draw on the game's logical canvas, never across the map's reserved rail.
const ink = '#392318', wine = '#762c20', green = '#17523a';
function font(c, px, style) {
  c.font = style === 'story' ? `italic ${px}px Georgia,serif` : style === 'title'
    ? `bold ${px}px Georgia,serif` : `600 ${px}px "Segoe UI",sans-serif`;
}
function print(c, text, x, y, w, px, color = ink, style, align = 'center') {
  font(c, px, style);
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillText(text, x, y, Math.max(1,w));
}
// The game redraws each frame. Retain only the current two text layouts;
// don't remeasure hundreds of words while a clock ticks.
const lastLayout = new Map();
function typeset(c, sections, w, h, story) {
  const prev = lastLayout.get(story);
  if (prev && prev.w===w && prev.h===h && sections.every((t,i)=>t===prev.sections[i])) return prev;
  const style = story ? 'story' : 'body', inset = story ? 0 : w > 370 ? 35 : 23;
  const width = w - inset;
  let px = story ? 21 : 18, rows, count;
  // Fit the whole paragraph before painting; no partial advice or ellipses.
  for (; px >= 12; px--) {
    font(c, px, style);
    rows = sections.map(section => {
      const a = [];
      for (const word of section.split(' ')) {
        const line = a.length ? `${a.at(-1)} ${word}` : word;
        if (!a.length || c.measureText(line).width > width) a.push(word);
        else a[a.length-1] = line;
      }
      return a;
    });
    count = rows.reduce((n,a) => n + a.length, 0);
    if (count * px * 1.24 + (story ? 0 : 14) <= h || px === 12) break;
  }
  const result = { sections, w, h, rows, px, count, style, inset, width };
  lastLayout.set(story,result);
  return result;
}
function prose(c, sections, x, y, w, h, story) {
  const { rows, px, count, style, inset, width } = typeset(c, sections, w, h, story);
  const leading = Math.min(px * 1.37, (h - (story ? 0 : 4)) / count);
  const gap = (h - leading * count) / rows.length;
  rows.forEach((a,i) => {
    const cy = y + gap/2 + leading/2;
    if (!story) {
      if (i) { c.fillStyle = '#85532b59'; c.fillRect(x+inset, y, width, 1); }
      c.fillStyle = wine; c.beginPath(); c.arc(x+inset*.42,cy,Math.min(inset*.39,px*.72),0,Math.PI*2); c.fill();
      print(c, i+1, x+inset*.42, cy, inset*.68, px-1, '#fff0c4','title');
    }
    a.forEach((line,j) => print(c,line,story ? x+w/2 : x+inset,cy+j*leading,width,
      Math.min(px,leading*.95),ink,style,story ? 'center' : 'left'));
    y += a.length*leading + gap;
  });
}
function paper(u, x,y,w,h, split) {
  const {c,rect} = u;
  const paper = c.createLinearGradient(x,0,x+w,0);
  const colors = [[0,'#a16a38'],[.025,'#e0bb80'],[.18,'#f3dbac'],[.9,'#efd29a'],[.98,'#dfba80'],[1,'#975d30']];
  if (split) colors.splice(3,0,[split-.08,'#ebc98e'],[split-.014,'#c6975b'],[split,'#67381d'],
    [split+.014,'#be9059'],[split+.065,'#f5ddb1']);
  for (const [stop,color] of colors) paper.addColorStop(stop,color);
  rect(x,y,w,h,paper);
  const grain = image('fort42walnut');
  if (grain) {
    c.save(); c.globalCompositeOperation='multiply'; c.globalAlpha=.085;
    c.drawImage(grain,x,y,w,h); c.restore();
  }
  for (const [l,d] of split ? [[x,w*split],[x+w*split,w*(1-split)]] : [[x,w]]) {
    c.strokeStyle='#76411888'; c.lineWidth=1; c.strokeRect(l+5,y+5,d-10,h-10);
    rect(l,y+h,d,3,'#997041'); rect(l+1,y+h+1,d-2,1,'#eacc93');
  }
  if (split) for (const r of [.13,.18,.82,.87]) {
    const X=x+w*split, Y=y+h*r;
    rect(X-8,Y-2,16,5,'#5d351b'); rect(X-7,Y-1,14,2,'#e9c78e');
  }
}
// Compose chapter plates from the same painted buildings, cards and site art
// as the town. Heroes are the active instances, not fixed sample portraits.
function scene(s,u,id,p,x,y,w,h) {
  const {c,rect,sprite} = u, g=s.g, cx=x+w/2, cy=y+h/2;
  const post=g.posts42.find(a=>a.scout===g.leader) ?? g.posts42[0];
  c.save(); c.beginPath(); c.rect(x,y,w,h); c.clip();
  rect(x,y,w,h,'#524233');
  const backdrop = ['recruit','reserve','smelt','freight'].includes(id) ? 'camp'
    : id==='frontier' ? 'menu43dawn' : g.people==='iron' ? 'ironCourt' : 'court';
  sprite(backdrop,x,y,w,h,true);
  const d=Math.min(w*.8,h*.93), f=c.createLinearGradient(0,y,0,y+h);
  f.addColorStop(0,'#25151c12'); f.addColorStop(.6,'#2613233a'); f.addColorStop(1,'#180d14c9');
  rect(x,y,w,h,f);
  const shadow=()=>{c.shadowColor='#170c09d9';c.shadowBlur=8;c.shadowOffsetY=4};
  function building(k,level=1) {
    c.save(); shadow(); houseArt36(c,g.people||'vale',k,level,cx-w*.46,y+h*.055,w*.92,h*.91); c.restore();
  }
  function card(i,hero,offset,angle) {
    if (!Number.isInteger(i) || (hero && (!leaders[i] || leaders[i].id==='vacant'))) return;
    const a=Math.min(d*.64,w*.38);
    c.save(); c.translate(cx+offset*a,cy); c.rotate(angle); shadow();
    u.face(i,hero,-a/2,-a*360/512,a,null); c.restore();
  }
  function object(k,offset,size) {
    c.save();shadow();sprite(k,cx+d*offset-size/2,cy-size/2,size,size);c.restore();
  }
  switch(id) {
    case 'castle': building('castle'); break;
    case 'keep': building('castle',2); break;
    case 'dock': building('dock'); break;
    case 'smelt': building('smelt'); break;
    case 'freight':
      for(const [j,key] of ['ore','ingots'].entries()) resource(c,key,cx+(j-.5)*d*.75,cy,d*.7);
      icon(c,'forge',cx,cy,d*.21); break;
    case 'recruit': card(p.art[0].unit ?? p.art[1].unit ?? SPEAR43,false,0,0); break;
    case 'reserve': card(p.art[0].unit,false,-.46,-.11); card(post?.guard,true,.46,.11); break;
    case 'rows': card(post?.guard,true,-.48,-.1); card(g.leader,true,.48,.1); break;
    case 'ride': card(g.leader,true,0,-.055); break;
    case 'pack':
      object('land13',-.3,d*.7); sprite('pack42Beast',cx,cy-d*.46,d*.61,d*.92); break;
    case 'mine': object('map39Cave',.28,d*.81); object('map39Ore',-.26,d*.96); break;
    case 'care': building('brew'); resource(c,'potion',cx+d*.37,cy+d*.26,d*.42); break;
    case 'frontier': building('castle',4); break;
  }
  c.restore(); bevel(c,x,y,w,h,true);
}
function rewards(u,p,x,y,w,h) {
  const {c}=u, list=p.prizes, small=w<330 || h<44;
  const px=small?12:15;
  font(c,px);
  const widths=list.map(r=>c.measureText(r.label).width+ (r.key==='xp'?10:small?27:42));
  const total=widths.reduce((a,b)=>a+b), ratio=Math.min(1,w/total);
  let l=x+(w-total*ratio)/2;
  list.forEach(({key,label},j)=>{
    const span=widths[j]*ratio, d=key==='xp'?0:Math.min((small?20:30)*ratio,h-3);
    if(key==='spear') icon(c,'cards',l+d/2,y+h/2,d*.83,wine);
    else if(d) resource(c,key,l+d/2,y+h/2,d);
    print(c,label,l+d+(span-d)/2,y+h/2,span-d-3,px,key==='xp'?wine:ink);
    l+=span;
  });
}

export function questBook44(s,u,chapters,i,p,now,visit) {
  const {W,H,c,rect,hit,txt}=u, {g,m}=s, {next,done}=g.chronicle;
  const q=chapters[i], n=chapters.length, past=i<next, locked=i>next, ready=done[q.id];
  const short=H<480, spread=W>=650 || (short && W>=490), compact=W<420;
  const w=Math.min(W-10,spread?1040:570), h=Math.min(H-10,spread?670:820);
  const x=(W-w)/2, y=(H-h)/2, pad=short?6:compact?8:13, left=x+pad, width=w-2*pad;
  const bh=short?32:42, top=y+pad, foot=y+h-pad-bh;
  const pager=width>=n*32 && !short, bar=top+bh+(short?5:8), start=bar+(pager?44:0), room=foot-start-(short?7:12);
  const split=spread ? (w<760 ? .38 : .44) : 0, inset=short||compact?12:Math.min(28,w*.028);
  const switchTo = key => { m.key=key; s.focus=-1; };
  s.pages=1;
  hit(0,0,W,H,'Sulje',s.close);
  rect(0,0,W,H,'#0c090dd4');
  hit(x,y,w,h,'',()=>{});
  c.save(); walnut(u,x,y,w,h,'#210c10a6'); bevel(c,x,y,w,h,true);
  const btn=(x,y,w,label,fn,active=false,size=14)=>command(s,u,x,y,w,bh,label,fn,{active,size});
  const guide=g.strategy46 && next<n;
  const tab=Math.min(155,guide?(width-bh-15)/3:(width-bh-10)/2);
  btn(left,top,tab,'Tehtävät',()=>switchTo(null),true);
  btn(left+tab+5,top,tab,'Resurssit',()=>{
    if (['resources42','goods40'].includes(s.stack?.at(-1)?.tab)) s.back();
    else s.open('resources42','ore');
  });
  if (guide) {
    const hide=!s.hintsOff59, title=hide?'Piilota opastus':'Näytä opastus';
    command(s,u,left+2*(tab+5),top,tab,bh,title,()=>{s.hintsOff59=hide;s.focus=-1},
      {label:tab<125?(hide?'Opastus ✓':'Opastus –'):title,active:hide,size:14});
  }
  btn(left+width-bh,top,bh,'×',s.close,false,22);
  const roomForCount=width-(guide?3*tab+5:2*tab)-bh-32;
  if (roomForCount>80) txt(`Rajakello   ·   ${next}/${n} lunastettu`,left+width-bh-17,top+bh/2,16,gold,'right',roomForCount,true);
  if (pager) chapters.forEach((entry,j)=>{
    const span=width/n, l=left+j*span, over=s.mx>=l&&s.mx<l+span&&s.my>=bar&&s.my<bar+39;
    if (i===j||over) rect(l+2,bar,span-4,38,i===j?'#8a3928':'#ffe6a228');
    txt(j<next?'✓':j+1,l+span/2,bar+18,17,j<next?mint:i===j||next===j?gold:'#ead9bd','center',span-4,true);
    if (j===next) rect(l+5,bar+35,span-10,2,gold);
    hit(l,bar,span,39,`Luku ${j+1} · ${entry.name}`,()=>switchTo(j));
  });
  paper(u,left,start,width,room,split);
  const lx=left+inset, lw=width*(split||1)-2*inset;
  const header=Math.min(spread?92:65,room*(spread ? .19 : .115));
  print(c,`RAJAKELLO    •    LUKU ${i+1} / ${n}`,lx+lw/2,start+header*.32,lw,short?11:13,wine);
  print(c,q.name,lx+lw/2,start+header*.72,lw,Math.min(31,header*.43),ink,'title');
  const contentH=spread?room:room*.44;
  const storyH=(contentH-header)*(spread ? .4 : .45), artH=contentH-header-storyH;
  scene(s,u,q.id,p,lx,start+header,lw,artH);
  prose(c,[p.story],lx,start+header+artH+3,lw,storyH-(spread?14:6),true);
  const rx=left+width*split+inset, rw=width*(1-split)-2*inset;
  const ry=spread?start:start+contentH, rh=room-(ry-start), cx=rx+rw/2;
  const goalH=Math.min(spread?85:55,rh*.15), endH=Math.min(121,rh*.245), bottom=start+room-endH;
  print(c,p.goal,cx,ry+goalH*.53,rw,Math.min(23,goalH*.47),wine,'title');
  rect(rx,ry+goalH,rw,1,'#99623888');
  prose(c,p.steps,rx,ry+goalH+3,rw,rh-goalH-endH-6,false);
  rect(rx,bottom,rw,1,'#99623888');
  const status=past?'Palkinto lunastettu':locked?(ready?'Valmis · lunasta ensin edelliset':'Lunasta ensin edelliset tehtävät'):
    ready?'Tehtävä valmis':p.due>now?`${p.note}  ·  ${rw>330?'jäljellä ':''}${clock42(p.due-now)}`:p.note;
  print(c,status,cx,bottom+endH*.21,rw,Math.min(17,endH*.25),ready||past?green:wine);
  if(endH>=76) print(c,'PALKINTO',cx,bottom+endH*.49,rw,12,wine);
  const rewardY=bottom+(endH>=76?endH*.57:endH*.4);
  rewards(u,p,rx,rewardY,rw,start+room-rewardY-7);
  btn(left,foot,bh,'‹',i?()=>switchTo(i-1):null,false,24);
  btn(left+width-bh,foot,bh,'›',i+1<n?()=>switchTo(i+1):null,false,24);
  const x0=left+bh+5, span=width-2*bh-10;
  const main=(label,fn)=>btn(x0,foot,span,label,fn,true,compact?14:17);
  const primary=s.areas.length;
  if (past || locked) {
    if (next<n) main('Nykyinen tehtävä',()=>switchTo(null));
    else main('Valmis',s.close);
  } else if (ready) {
    main('Lunasta palkinto',()=>s.send('claim40',q.id,null,()=>switchTo(null)));
  } else if (p.alternative) {
    const half=(span-5)/2;
    [p,p.alternative].forEach(({cta,page,target},j)=>btn(x0+j*(half+5),foot,half,cta,()=>visit(s,page,target),!j,compact?12:16));
  } else main(p.cta,()=>visit(s,p.page,p.target));
  // Tag the primary action itself, including a claim or a prerequisite link.
  // The layout pass carries the tag along with its transformed hit rectangle.
  if (guide && i===next && s.areas[primary]) s.areas[primary].quest59=q.id;
  c.restore();
}
