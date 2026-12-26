import { binder44, pockets44 } from './fort42binder.mjs';
import { cards, runes } from './combat.mjs';
import { reserve42 } from './roster42.mjs';
import { built } from './plant.mjs';
import { duration, free, trained, waiting } from './recruit.mjs';
import { remaining } from './depot.mjs';
import { gold, light, image } from './ink35.mjs';
import { gradient, plate, metal } from './table42.mjs';
import { clock42, command, now42, walnut } from './fort42trim.mjs';

// Freeze order for the lifetime of the menu. Finishing an order cannot move
// a new species underneath a player's next click or change their page.
function order(g) {
  const rank = i => free(g, i) ? 0 : waiting(g, i) ? 1 : g.bag[i] ? 2 : 3;
  return [...cards.keys()].sort((a, b) => rank(a) - rank(b) ||
    Number(cards[b].kind === 'Soldier') - Number(cards[a].kind === 'Soldier') || a - b);
}
const roles=['Kaikki','Lähitaistelu','Kaukoisku','Parantajat'];
// A healer with a ranged attack is searchable by either ability.
export function matchesRole43(card,role){
  if(!role)return true;
  if(role===3)return card.ops.some(([op])=>op==='heal');
  return card.target!=='ally' && (role===1 ? card.range<=1 : card.range>1);
}
function parchment(c,x,y,w,h,flip){
  c.save();c.translate(x+(flip?w:0),y);if(flip)c.scale(-1,1);
  for(let n=4;n>=0;n--){
    const paper=c.createLinearGradient(0,0,w,0);
    ['#946437','#eed09b','#f4e1b5','#e7c68e','#cb9f63','#734425'].forEach((v,i)=>paper.addColorStop([0,.045,.36,.83,.94,1][i],v));
    c.beginPath();c.moveTo(0,7+n);c.quadraticCurveTo(w*.68,-10+n,w,11+n);c.lineTo(w,h-3+n);c.quadraticCurveTo(w*.7,h-21+n*2,0,h-8+n);c.closePath();
    c.fillStyle=n?'#ba945f':paper;c.fill();c.strokeStyle='#72412d';c.lineWidth=1;c.stroke();
  }
  c.clip();const grain=image('fort42walnut');
  if(grain){c.globalAlpha=.12;c.globalCompositeOperation='multiply';c.drawImage(grain,0,0,w,h)}
  c.restore();
}
function folio(u,x,y,w,h,single){
  const {c}=u;
  plate(c,{x:x-6,y:y-6,w:w+12,h:h+12},'#45211b',metal(c,y,h),9);
  walnut(u,x-3,y-3,w+6,h+6,'#38111d6c');
  parchment(c,x,y,single?w:w/2,h,false);
  if(!single)parchment(c,x+w/2,y,w/2,h,true);
  if(single)return;
  for(const a of [.13,.21,.79,.87]){
    const z=y+h*a;
    plate(c,{x:x+w/2-9,y:z-3,w:18,h:6},metal(c,z-3,6),'#593218',3);
  }
}
function labels(c,text,x,y,w,size,align='center',bold=false,color='#42231a'){
  c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';
  c.font=`${bold?'bold':'600'} ${size}px ${bold?'Georgia':'Segoe UI'},serif`;
  c.fillText(text,x,y,Math.max(1,w));
}
function leaf(s,u,i,x,y,w,h,portrait){
  const {c}=u,g=s.g,card=cards[i],own=g.bag[i]||0,extra=free(g,i),trainedCount=trained(g,i);
  const a=portrait?w:w/2, artH=portrait?Math.min(h*.51,Math.max(h*.4,h-205)):h, cw=Math.min(a*.80,(artH-26)*512/720),ch=cw*720/512;
  const left=x+(a-cw)/2,top=y+(artH-ch)/2;
  c.save();c.shadowBlur=14;c.shadowColor='#43231394';c.shadowOffsetY=5;
  plate(c,{x:left-1,y:top-1,w:cw+2,h:ch+2},'#291b1c','#825324',cw*.06);c.restore();
  u.face(i,false,left,top,cw,null);
  if(own)u.hit(left,top,cw,ch,'Tiedot · '+card.name,()=>s.open('card',i));
  const l=x+(portrait?0:a)+a*.09,r=x+w-a*.09,mid=(l+r)/2,b=y+(portrait?artH:0),space=(portrait?h-artH:h)-22;
  const line=space/10.7,f=Math.min(19,line*.86,a*.052),wide=r-l;
  const at=n=>b+9+line*n;
  const titleSize=Math.min(37,line*.99,a*.08);
  labels(c,card.name,mid,at(.93),wide,titleSize,'center',true);
  labels(c,`${card.kind}   ·   ${card.class}   ·   ${card.tier}`,mid,at(1.95),wide,f,'center',false,'#814126');
  const shield=runes[g.runes[i]]?.shield||0, reserve=reserve42(g,i),deployed=trainedCount-reserve;
  const stats=[['Hyökkäys',card.atk,'HP',card.hp+(shield?' + '+shield:'')],['Nopeus',card.step,'Kantama',card.range],
    ['Omistat',own,'Paikkoja',Math.max(0,own-1)],['Rivit / reservi',`${deployed} / ${reserve}`,'Jonossa',waiting(g,i)],['Vapaana',extra,'Koulutus',remaining(duration(i))]];
  for(const [j,row] of stats.entries()){
    const cy=at(3.13+j);
    c.fillStyle='#88533050';c.fillRect(l,cy-line*.49,wide,1);
    for(let k=0;k<2;k++){
      const p=l+k*wide*.53;
      labels(c,row[k*2],p,cy,wide*.28,f,'left');
      labels(c,String(row[k*2+1]),p+wide*.47,cy,wide*.187,f*1.1,'right',true,'#743120');
    }
  }
  labels(c,card.skill,mid,at(8.42),wide,f*1.19,'center',true,'#853819');
  const words=(card.brief||card.text||'').split(' '),rows=[''];
  for(const word of words){if((rows.at(-1)+word).length>wide/(f*.52)&&rows.length<2)rows.push('');rows[rows.length-1]+=word+' '}
  rows.forEach((v,j)=>labels(c,v.trim(),mid,at(9.43+j*.82),wide,f*.94));
}
function turnPage(s,u,m,i,x,y,w,h,portrait){
  const now=performance.now();
  if(m.lastCard43!==i){
    m.flip43=m.lastCard43!=null&&!s.reduce?{start:now,direction:m.page<m.prior43?-1:1}:null;
    m.lastCard43=i;m.prior43=m.page;
  }
  const turn=m.flip43;if(!turn)return;
  const p=(now-turn.start)/265;
  if(p>=1||s.reduce){m.flip43=null;return}
  const {c}=u,side=turn.direction*(p<.5?1:-1),span=(portrait?w:w/2)*Math.abs(Math.cos(Math.PI*p));
  c.save();c.translate(x+(portrait?(side>0?0:w):w/2),y);c.scale(side,1);
  c.globalAlpha=Math.sin(Math.PI*p)*.95;
  c.shadowBlur=18;c.shadowColor='#291309bd';
  c.fillStyle=gradient(c,0,h,'#b58a54','#f4dfb9','#d3ac74');
  c.beginPath();c.moveTo(0,11);c.quadraticCurveTo(span*.6,-11,span,7);c.lineTo(span,h-8);c.quadraticCurveTo(span*.72,h-26,0,h-3);c.closePath();c.fill();c.restore();
}
export function fort42(s,u){
  const {W,H,c,txt,rect,hit}=u,{g,m}=s,now=now42(s);
  s.areas.length=0;s.hover37=s.overCard41=s.raisedHit41=s.menuHint=null;
  m.order42??=order(g);m.quantity42??={};m.role43??=0;
  const role=m.role43,list=m.order42.filter(i=>matchesRole43(cards[i],role));
  const detail=Number.isInteger(m.key) && !!cards[m.key];
  const short=H<510,phone=W<560&&H>W,small=W<785,pad=short||small?4:18;
  const inline=short&&W>=510,head=inline?39:short?81:phone?89:106;
  const foot=detail?(phone?(short?113:142):short?88:126):(short&&!phone?76:small?111:115);
  const w=Math.min(W-pad*2,detail?1100:1640),x=(W-w)/2,mid=W/2;
  const h=Math.min(H-pad*2,!detail&&w>=785?Math.min(916,head+foot+w*.4):916),y=(H-h)/2;
  const bx=x+11,by=y+head+5,bh=h-head-foot-10,bw=w-22;
  const layout=pockets44(bw,bh),count=detail?1:layout.cols*layout.rows;
  // play35 sends the physical species index from Varasto (zero is valid).
  if(detail&&!m.direct43){m.page=Math.max(0,list.indexOf(m.key));m.direct43=true}
  s.pages=Math.ceil(list.length/count);
  // Five prints make a 3+2 spread, not a full spread and a lone card.
  const starts=Array.from({length:s.pages},(_,j)=>j*count);
  if(count===4 && s.pages>1 && list.length%count===1)starts[s.pages-1]--;
  if(m.return44 || (!detail && m.count44 && m.count44!==count)){
    const anchor=m.return44?list.indexOf(m.return44.id):m.start44;
    m.page=starts.findLastIndex(index=>index<=anchor);
  }
  m.page=Math.max(0,Math.min(m.page,s.pages-1));
  const pageIndex=m.page,start=starts[pageIndex],i=list[start];
  m.count44=count;m.start44=start;
  const prev=s.stack.at(-1),barracks=prev?.tab==='cards'?s.back:()=>s.open('cards');
  function select(id){
    if(s.m!==m || m.role43!==role || m.page!==pageIndex)return;
    m.return44={id,keyboard:s.focus>=0};
    // Use the ordinary menu stack so Escape and the visible back button agree.
    s.open('train41',id);
    Object.assign(s.m,{role43:m.role43,order42:m.order42,quantity42:m.quantity42});
  }
  function toBinder(){
    if(prev?.tab==='train41' && prev.return44)return s.back();
    m.key=null;m.return44={id:i};m.flip43=null;m.lastCard43=null;s.focus=-1;
  }
  rect(0,0,W,H,'#0b0611c9');hit(0,0,W,H,'Sulje',s.close);hit(x,y,w,h,'',()=>{});
  plate(c,{x,y,w,h},gradient(c,y,h,'#4e2721','#211419','#341919'),metal(c,y,h),10);
  const vaultW=s.account43?(inline?Math.min(96,w*.15):small?72:120):0;
  const backW=inline&&detail?Math.min(99,w*.17):0;
  const span=inline?w-50-backW-vaultW:Math.min(w-14,810),dx=span/4;
  if(!inline){
    const left=detail?(small?88:140):(prev?35:0)+(small?68:121);
    if(detail)command(s,u,x+7,y+6,left,34,'‹ Kansioon',toBinder,{size:small?14:17});
    else{
      if(prev)command(s,u,x+7,y+6,32,34,'‹',s.back,{size:22});
      command(s,u,x+(prev?42:7),y+6,small?68:121,34,'Kasarmi',barracks,{size:small?12:16});
    }
    if(!small)command(s,u,x+w-151-vaultW,y+6,100,34,'Pakat',()=>s.open('packs42'));
    const l=x+left+10,r=x+w-vaultW-(small?50:156);
    txt('Värvää',small?(l+r)/2:mid,y+23,small?19:31,gold,'center',Math.max(1,r-l),true);
  }else if(detail)command(s,u,x+5,y+3,backW-3,32,'‹ Kansioon',toBinder,{size:13});
  if(vaultW)command(s,u,x+w-46-vaultW,y+(inline?3:6),vaultW-1,inline?32:34,'Varasto',()=>s.route43('inventory'),{size:small?13:16});
  command(s,u,x+w-42,y+(inline?3:6),35,inline?32:34,'×',s.close,{size:21});
  const fx=inline?x+5+backW:mid-span/2,fy=y+(inline?3:phone||short?45:53),fh=short?32:phone?37:43;
  roles.forEach((label,j)=>command(s,u,fx+j*dx,fy,dx-3,fh,label,()=>{
    m.role43=j;m.page=0;s.focus=-1;
  },{active:role===j,size:small?13:17}));
  rect(fx+(role+.24)*dx,fy+fh-5,dx*.52-3,2,gold);
  folio(u,bx,by,bw,bh,detail&&phone);
  if(detail)leaf(s,u,i,bx,by,bw,bh,phone);
  else{
    const ids=list.slice(start,starts[pageIndex+1]);
    if(m.return44?.keyboard)s.focus=s.areas.length+ids.indexOf(m.return44.id);
    m.return44=null;
    binder44(s,u,ids,layout,bx,by,bw,bh,select);
  }
  turnPage(s,u,m,i,bx,by,bw,bh,detail&&phone);
  const row=y+h-foot,ctrl=short?34:43,side=phone?Math.min(95,w*.30):Math.min(144,w*.23);
  const navY=y+h-ctrl-6;
  const change=d=>{m.page=(m.page+d+s.pages)%s.pages;s.focus=-1};
  command(s,u,x+7,navY,side,ctrl,'‹ Edellinen',s.pages>1?()=>change(-1):null,{size:small?13:16});
  command(s,u,x+w-side-7,navY,side,ctrl,'Seuraava ›',s.pages>1?()=>change(1):null,{size:small?13:16});
  const page=`${m.page+1} / ${s.pages}`;
  const cue=!small&&!short;
  txt(!detail&&!phone?`Aukeama ${page}   ·   ${list.length} lajia`:page,mid,navY+ctrl*(cue?.29:.5),short?14:19,gold,'center',w-2*side-18,true);
  if(cue)txt(detail?'Kortit säilyvät. Kouluta vain kaatuneet uudelleen.':'Valitse kortti nähdäksesi tiedot ja koulutuksen',mid,navY+ctrl*.81,13,light,'center',w-2*side-18);
  if(!detail){
    const lines=phone?[
      'Ensimmäinen kortti avaa lajin.',
      'Lisäkortti = yksi joukko koulutuksessa tai valmiina.',
      'Kortit eivät kulu. Kouluta vain kaatuneet uudelleen.',
    ]:[
      'Ensimmäinen kortti avaa lajin. Jokainen lisäkortti antaa yhden paikan koulutusjonossa tai joukoissa.',
      'Kortit eivät kulu eivätkä katoa taistelussa. Kouluta vain kaatuneet uudelleen.',
    ];
    lines.forEach((text,j)=>txt(text,mid,row+(navY-row)*(j+.5)/lines.length,short?12:small?13:16,j?light:gold,'center',w-20));
    return;
  }
  const card=cards[i],own=g.bag[i]||0,open=free(g,i),qty=Math.max(1,Math.min(m.quantity42[i]||1,open));
  const job=g.drills.find(d=>d.type===i),queue=g.drills.reduce((n,d)=>n+d.n,0);
  const hint=job?`Jonossa ${waiting(g,i)} · Seuraava ${clock42(job.next-now)}`:queue?`Jonossa ${queue} · ${clock42(g.drills.at(-1).end-now)}`:'Kortit säilyvät myös taistelussa';
  const sy=phone?row+36:row+6,boxW=phone?w-16:Math.min(w*.51,432),at=x+w-boxW-8;
  const labelX=phone?mid:(x+at)/2, labelY=phone?row+17:sy+ctrl/2;
  const label=(t)=>txt(t,labelX,labelY,small?12:16,light,'center',phone?w-16:at-x-18);
  if(open&&built(g,'castle')&&!g.battle){
    const step=Math.min(ctrl,boxW*.17);
    label(job||queue?hint:`Erä ${remaining(duration(i)*qty)}  ·  Kortit eivät kulu`);
    for(const dir of [-1,1]){
      const n=qty+dir;
      command(s,u,at+(dir>0?step*2:0),sy,step,ctrl,(dir<0?'Vähennä · ':'Lisää · ')+card.name,
        n>=1&&n<=open?()=>{m.quantity42[i]=n}:null,{label:dir===1?'+':'−',size:22});
    }
    txt(qty,at+step*1.5,sy+ctrl/2,18,gold,'center',step*.95);
    command(s,u,at+step*3+5,sy,boxW-step*3-5,ctrl,`Kouluta · ${card.name} × ${qty}`,()=>{
      if(s.busy||s.m!==m||m.role43!==role||list[m.page]!==i||s.g.battle||!built(s.g,'castle')||free(s.g,i)<qty)return;
      s.send('recruit',i,qty,()=>{m.quantity42[i]=1});
    },{label:'Kouluta',active:true,size:small?14:19});
  }else{
    label(g.battle?'Taistelu kesken':!built(g,'castle')?'Usvalinna puuttuu':job?hint:!own?'Tarvitset lajikortin ja lisäkortin':own===1?'Laji avattu · hanki lisäkortti':'Kaikki paikat käytössä');
    command(s,u,at,sy,boxW,ctrl,'Pakat · '+card.name,()=>s.open('packs42',card.kind),{label:card.kind+'-pakka',active:true});
  }

}