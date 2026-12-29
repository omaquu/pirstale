import {validateFlag51,defaultFlag51} from './flag51.mjs';
import {hero43} from './force35.mjs';
import {portrait63,sheets64} from './portrait63.mjs';
import {wyrmHead63} from './dragon63.mjs';

// Colour and silhouette studies of public/cards/nyx/usvavala. The kit is the
// illustration, never the ID of an owned copy (or its current seat number).
//               hair      highlights mantle    armour    jewel     headwear
const prints = {
  halla:  ['#ccd5e5','#fff9ea','#283d74','#e3ae54','#69ffe3','eclipse'],
  otava:  ['#9b4827','#ffb864','#537445','#c5924f','#fffacf','antlers'],
  kaiku:  ['#21182b','#926a85','#63409c','#e4a95c','#94ecff','locks'],
  pihka:  ['#21172b','#755371','#85376a','#bf8459','#d5ff3d','witch'],
  naava:  ['#d77956','#ffdb9a','#da7979','#e4c28d','#fff3c9','rowan'],
  rauta:  ['#2b1d22','#936352','#ae1e2d','#a9bace','#fee8ad','crop'],
  sointu: ['#27243f','#766f9c','#c8b3ea','#edbb78','#ffe7a2','stars'],
  luoto:  ['#392428','#966452','#db7057','#56bdba','#fbe5be','coral'],
  sara:   ['#a46231','#fbd47b','#365c43','#bd8b52','#e5b567','hood'],
  kajo:   ['#633521','#bd7745','#215fb1','#abbdd2','#ffcc6d','helm'],
  vaski:  ['#84212e','#ff995b','#177980','#e4a444','#ffde76','goggles'],
  sumu:   ['#746474','#dbbdab','#794490','#c8bdcf','#edafff','comb'],
};
const preferences = new Map();
const prefix = 'pirstale:katko:mount63:';
function choice(key){
  if(!preferences.has(key)){
    let saved;
    try { saved=JSON.parse(localStorage.getItem(prefix+key)) } catch { /* private browsing */ }
    preferences.set(key,{
      mode:['male','female'].includes(saved?.mode)?saved.mode:'auto',
      dragon:saved?.dragon===true, crest:saved?.crest!==false,
    });
  }
  return preferences.get(key);
}

export function mount63(g,index=g.leader){
  const h=g.strategy46 && hero43(g,index);
  const id=h?.kit??h?.id, tier=h?.draft?.hero?.tier;
  if(!Object.hasOwn(prints,id))return {dragon:false};
  const key=h.instance??'demo:'+id;
  const saved=choice(key), unlocked=Number.isInteger(tier)&&tier>=3&&tier<=5;
  // Manual options select a separate painted scout without changing the card.
  const flag=g.strategy46.flag51;
  const crest=saved.crest?(validateFlag51(flag)?flag:defaultFlag51).symbol:null;
  return {id,key,crest,name:h.name,palette:prints[id],mode:saved.mode,
    gender:saved.mode==='male'?'male':'female',unlocked,dragon:unlocked&&saved.dragon};
}

// The list painter takes an ART key. Make each inset once, never on a map
// frame. Use the same miniature as the rider instead of generic menu glyphs.
function inset(look,mode){
  if(typeof ART==='undefined'||typeof document==='undefined')return;
  const dragon=mode==='dragon', key=dragon?'mount63-dragon':`mount63-${look.id}-${mode}`;
  if(!ART[key]){
    const tile=document.createElement('canvas');tile.width=tile.height=144;
    const c=tile.getContext('2d');c.translate(72,72);c.lineJoin='round';
    const sky=c.createLinearGradient(-40,-63,54,72);
    sky.addColorStop(0,dragon?'#b24835':look.palette[2]);sky.addColorStop(1,'#130d1c');
    c.fillStyle=sky;c.fillRect(-72,-72,144,144);
    if(dragon){c.scale(2,2);c.translate(-1,4);wyrmHead63(c)}
    else if(mode==='horse')c.drawImage(sheets64.saddles64,384,0,384,384,-72,-72,144,144);
    else{c.scale(3.12,3.12);portrait63(c,{...look,mode,gender:mode})}
    ART[key]=tile.toDataURL();
  }
  return key;
}

export function mountMenu63(s,add){
  const m=s.m, look=mount63(s.g);
  const {name,id,key,mode,dragon,unlocked}=look;
  if(!key)return {title:'Ratsu',sub:'Valitse ensin retkisankari.'};
  const change=patch=>()=>{
    const active=mount63(s.g);
    if(s.busy||s.m!==m||key!==active.key||(patch.dragon&&!active.unlocked))return;
    const next={...choice(key),...patch};
    preferences.set(key,next);
    try { localStorage.setItem(prefix+key,JSON.stringify(next)) }
    catch { m.temporary63=true }
  };
  function option(label,detail,patch,on,art){
    add(label,(on?'✓ Valittu · ':'')+detail,patch&&change(patch),on,art);
  }
  option('Kortin mukaan',name+' · kortin asu ja hiukset',{mode:'auto'},mode==='auto',id);
  option('Nainen','Pitkät hiukset',{mode:'female'},mode==='female',inset(look,'female'));
  option('Mies','Lyhyet hiukset ja parta',{mode:'male'},mode==='male',inset(look,'male'));
  option('Hevonen','Ratsasta maata pitkin',{dragon:false},!dragon,sheets64.saddles64?inset(look,'horse'):'ride0_0');
  option('Lohikäärme',unlocked?'Lennä maan yllä':'Vaatii Epic- tai paremman sankarikortin',
    unlocked?{dragon:true}:undefined,dragon,inset(look,'dragon'));
  option('Viitan tunnus',look.crest==null?'Näytä lipun tunnus':'Piilota lipun tunnus',{crest:look.crest==null},look.crest!=null);
  return {title:`Ratsu · ${name}`,sub:'Vain ulkonäkö muuttuu. Reitti ja matkan hinta säilyvät.'+
    (m.temporary63?' Valinta säilyy vain tämän istunnon.':'')};
}