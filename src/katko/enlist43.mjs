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
 const m=s.enrolling={role:'guard',page:0,patrolEndsAt,storage};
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
 const {W,H,c,txt,rect,button,hit,face}=u, mid=W/2, m=s.enrolling, narrow=W<550,low=H<480;
 const scene=image('town40vale');
 if(scene){const z=Math.max(W/scene.width,H/scene.height);c.drawImage(scene,(W-scene.width*z)/2,(H-scene.height*z)/2,scene.width*z,scene.height*z)}
 const fade=c.createLinearGradient(0,0,0,H);fade.addColorStop(0,'#100e1cfc');fade.addColorStop(.52,'#120d1b94');fade.addColorStop(1,'#0e0914ff');rect(0,0,W,H,fade);
 const max=Math.min(W-24,1120), top=low?86:narrow?147:155,base=H-(low?88:132), rowH=base-top;
 const text=(str,y,size,color=light,serif=false)=>txt(str,mid,y,size,color,'center',max,serif);
 text('Valitse sankarikortit',low?16:36,low?21:narrow?25:36,gold,true);
 text('Valitut kortit ovat poissa bossiraideista ja muista tehtävistä.',low?37:70,narrow?12:16);
 if(!low)text('Vapauta kortti myöhemmin vaihtamalla sen tilalle toinen.',91,narrow?11:14);
 const ids=leaders.flatMap((h,i)=>h&&h.id!=='vacant'?[i]:[]);
 const name=i=>leaders[i]?.name??'Valitse kortti';
 const width=Math.min(325,max/2-3),both=m.guard!=null&&m.scout!=null;
 for(const [j,key] of ['guard','scout'].entries())button(mid+(j?3:-width-3),low?48:105,width,low?29:36,(j?'2. Retki · ':'1. Linna · ')+name(m[key]),()=>{m.role=key;m.focusCard=m[key];remember(m)},m.role===key,narrow?12:15);
 const per=Math.max(1,Math.min(6,Math.floor(max/(narrow?110:148)))),pages=Math.max(1,Math.ceil(ids.length/per));
 if(m.focusCard!=null){m.page=Math.max(0,Math.floor(ids.indexOf(m.focusCard)/per));m.focusCard=null}
 m.page=Math.min(pages-1,m.page);
 const shown=ids.slice(m.page*per,(m.page+1)*per),cw=Math.min(255,Math.max(40,(rowH-28)*512/720),max/Math.max(1,shown.length)-10),ch=cw*720/512;
 for(const [i,id] of shown.entries()){
  const x=mid+(i-shown.length/2)*(cw+10)+5,y=top+(rowH-ch-24)/2,job=id===m.guard?'Linna':id===m.scout?'Retki':'';
  const hot=s.mx>=x&&s.mx<=x+cw&&s.my>=y&&s.my<=y+ch+22;
  if(job||hot){c.save();c.shadowColor=job?gold:mint;c.shadowBlur=18;rect(x-2,y-2,cw+4,ch+4,job?gold:mint);c.restore()}
  face(id,true,x,y,cw,hot?undefined:null);
  txt(job?job+' · '+name(id):name(id),x+cw/2,y+ch+14,13,job?gold:light,'center',cw+4,true);
  hit(x,y,cw,ch+23,'Hero · '+name(id)+' · '+(id+1),()=>{
   if(s.busy)return;
   const other=m.role==='guard'?'scout':'guard';
   if(m[other]===id)m[other]=m[m.role];
   m[m.role]=id;m.role=other;s.error=null;remember(m);
  });
 }
 const missing=Math.max(0,2-ids.length);
 if(!ids.length)text('Vapaita Usvavala-sankareita ei ole.',top+rowH/2,20,gold,true);
 const patrol=m.patrolEndsAt?`Vanha partio palaa ${new Date(m.patrolEndsAt).toLocaleString('fi-FI')}. Paina silloin Päivitä.`:'';
 text(s.error||patrol||(missing?`Puuttuu ${missing} vapaata Hero-korttia. Vapauta kortti tai hanki Usvavala-pakka.`:both?'Linnan puolustaja jää kotiin. Retken johtaja liikkuu kartalla.':m.role==='guard'?'Valitse linnaa puolustava sankari.':'Valitse toinen sankari johtamaan retkeä.'),base+10,narrow?12:15,mint);
 const y=base+25,w=Math.min(286,max-96);
 if(pages>1){button(mid-w/2-44,y,39,36,'‹',()=>m.page=(m.page+pages-1)%pages);button(mid+w/2+5,y,39,36,'›',()=>m.page=(m.page+1)%pages)}
 const key=i=>leaders[i].instance??leaders[i].id;
 button(mid-w/2,y,w,36,s.busy?'Tallennetaan…':missing?'Mirellan kauppaan':both?'Vahvista sankarit':'Valitse kaksi sankaria',()=>{
  if(missing)s.route43('shop');else if(both)s.send('enlist43',key(m.guard),key(m.scout));
 },both||!!missing);
 if(s.account43){const actions=[['Taistelu','battle'],['Varasto','inventory'],['Korttipaja','workshop'],['Päivitä',null]],a=Math.min(139,max/4);
 actions.forEach(([label,tab],j)=>button(mid+(j-2)*a,H-(low?25:49),a-3,low?23:35,label,()=>tab?s.route43(tab):s.send('sync'),false,narrow?11:14))}
}