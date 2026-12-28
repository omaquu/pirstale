import {choices59,compare59,unavailableCard59} from './heroStatus59.mjs';
import {defaultFlag51} from './flag51.mjs';
import {flagPicker51} from './flagView51.mjs';
import {heroTag47} from './city47.mjs';
import {leaders} from './pirstale.mjs';
import {image,gold,mint,light} from './ink35.mjs';
// Save only unconfirmed physical card ids. Resolve them against the server's
// current roster every time: neither a new player nor a new season inherits them.
function remember(m){
 if(!m.storage)return;
 try{sessionStorage.setItem(m.storage,JSON.stringify({guard:leaders[m.guard]?.instance,scout:leaders[m.scout]?.instance,role:m.role}))}catch{}
}
export function prepareEnlist43(s,owner,season,vault,patrolEndsAt,started){
 const storage=owner&&season?`pirstale:enlist43:${owner}:${season}`:null;
 if(started){
  if(storage)try{sessionStorage.removeItem(storage)}catch{}
  return;
 }
 const pending=storage&&s.enrolling?.storage===storage?s.enrolling.flag51:null;
 const m=s.enrolling={role:'guard',page:0,patrolEndsAt,storage,flag51:pending??defaultFlag51,short:leaders.filter(h=>h?.instance).length<2};
 let saved;
 if(storage)try{saved=JSON.parse(sessionStorage.getItem(storage))}catch{}
 const find=id=>id?leaders.findIndex(h=>h?.instance===id):-1;
 const guard=find(saved?.guard),scout=find(saved?.scout);
 if(guard>=0)m.guard=guard;
 if(scout>=0&&scout!==guard)m.scout=scout;
 m.role=m.guard==null?'guard':m.scout==null?'scout':saved?.role==='guard'?'guard':'scout';
 if(vault?.heroId){
  const id=find(vault.heroId);
  if(id<0)s.error=`${vault.name||'Kortti'} ei ole vapaa. Tarkista raidi, jono, kaksintaistelu ja kortin kunto.`;
  else {
   const job=m.guard===id?'guard':m.scout===id?'scout':m.role;
   m[job]=id;m.role=job==='guard'?'scout':'guard';m.focusCard=id;
  }
 }
 m.focusCard??=m.guard??m.scout;
 remember(m);
}
export function enlist43(s,u){
 const {W,H,c,txt,rect,button,hit,face}=u, mid=W/2, m=s.enrolling, narrow=W<560,low=H<(narrow?610:520);
 const scene=image('town40vale');
 if(scene){const z=Math.max(W/scene.width,H/scene.height);c.drawImage(scene,(W-scene.width*z)/2,(H-scene.height*z)/2,scene.width*z,scene.height*z)}
 const fade=c.createLinearGradient(0,0,0,H);fade.addColorStop(0,'#100e1cfc');fade.addColorStop(.52,'#120d1b94');fade.addColorStop(1,'#0e0914ff');rect(0,0,W,H,fade);
 const max=Math.min(W-24,1120), top=low?82:narrow?147:155,base=H-(low?76:narrow?102:118);
 const {rowH,cardMid,cardMax}=m.classic51?{rowH:base-top,cardMid:mid,cardMax:max}:flagPicker51(s,u,top,base,max);
 const text=(str,y,size,color=light,serif=false)=>txt(str,mid,y,size,color,'center',max,serif);
 text('Valitse sankarikortit',low?16:36,low?21:narrow?25:36,gold,true);
 text('Valitut kortit ovat poissa bossiraideista ja muista tehtävistä.',low?37:70,narrow?12:16);
 if(!low)text('Vapauta kortti myöhemmin vaihtamalla sen tilalle toinen.',91,narrow?11:14);
 const ids=leaders.flatMap((h,i)=>h&&h.id!=='vacant'?[i]:[]);
 const options=choices59(ids.map(id=>({id})),s).sort(compare59);
 const name=i=>leaders[i]?leaders[i].name+' '+heroTag47({},i):'Valitse kortti';
 const width=Math.min(325,max/2-3),both=m.guard!=null&&m.scout!=null;
 for(const [j,key] of ['guard','scout'].entries())button(mid+(j?3:-width-3),low?48:105,width,low?29:36,(j?'2. Retki · ':'1. Linna · ')+name(m[key]),()=>{m.role=key;m.focusCard=m[key];remember(m)},m.role===key,narrow?12:15);
 const lane=cardMax<max?100:narrow?110:148;
 const per=Math.max(1,Math.min(6,Math.floor(cardMax/lane))),pages=Math.max(1,Math.ceil(options.length/per));
 if(m.focusCard!=null){m.page=Math.max(0,Math.floor(options.findIndex(o=>o.id===m.focusCard)/per));m.focusCard=null}
 m.page=Math.min(pages-1,m.page);
 const shown=options.slice(m.page*per,(m.page+1)*per),cw=Math.min(255,Math.max(20,(rowH-28)*512/720),cardMax/Math.max(1,shown.length)-10),ch=cw*720/512;
 for(const [i,{id,blocked}] of shown.entries()){
  const x=cardMid+(i-shown.length/2)*(cw+10)+5,y=top+(rowH-ch-24)/2,job=id===m.guard?'Linna':id===m.scout?'Retki':'';
  if(blocked){unavailableCard59(u,blocked,x,y,cw,ch+21);continue}
  const hot=s.mx>=x&&s.mx<=x+cw&&s.my>=y&&s.my<=y+ch+22;
  if(job||hot){c.save();c.shadowColor=job?gold:mint;c.shadowBlur=18;rect(x-2,y-2,cw+4,ch+4,job?gold:mint);c.restore()}
  face(id,true,x,y,cw,hot?undefined:null);
  txt(job?job+' · '+name(id):name(id),x+cw/2,y+ch+14,13,job?gold:light,'center',cw+4,true);
  hit(x,y,cw,ch+23,'Hero · '+name(id),()=>{
   if(s.busy)return;
   const other=m.role==='guard'?'scout':'guard';
   if(m[other]===id)m[other]=m[m.role];
   m[m.role]=id;m.role=other;s.error=null;remember(m);
  });
 }
 const missing=Math.max(0,2-ids.length);
 if(!options.length)txt('Vapaita Usvavala-sankareita ei ole.',cardMid,top+rowH/2,20,gold,'center',cardMax,true);
 const patrol=m.patrolEndsAt?`Vanha partio palaa ${new Date(m.patrolEndsAt).toLocaleString('fi-FI')}. Tiedot päivittyvät automaattisesti.`:'';
 text(s.error||patrol||(missing?`Puuttuu ${missing} vapaata Hero-korttia. Vapauta kortti tai hanki Usvavala-pakka.`:both?'Linnan puolustaja jää kotiin. Retken johtaja liikkuu kartalla.':m.role==='guard'?'Valitse linnaa puolustava sankari.':'Valitse toinen sankari johtamaan retkeä.'),base+10,narrow?12:15,mint);
 const y=base+25,h=low?(pages>1?37:44):narrow?56:64,w=Math.min(440,max-(pages>1?100:0));
 if(pages>1){
  button(mid-w/2-50,y,44,h,'‹',()=>m.page=(m.page+pages-1)%pages,false,26);
  button(mid+w/2+6,y,44,h,'›',()=>m.page=(m.page+1)%pages,false,26);
 }
 if(pages>1)text(`Sivu ${m.page+1} / ${pages}  ·  ${ids.length} vapaana`,H-(low?6:14),low?10:13,gold);
 const key=i=>leaders[i].instance??leaders[i].id;
 button(mid-w/2,y,w,h,s.busy?'Tallennetaan…':missing?'Mirellan kauppaan':both?'Vahvista sankarit':'Valitse kaksi sankaria',()=>{
  if(s.busy||s.enrolling!==m)return;
  if(missing)s.route43('shop');else if(both)s.send('enlist43',key(m.guard),key(m.scout));
 },both||!!missing,low||narrow?18:23);
}
