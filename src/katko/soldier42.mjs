// Usvalinnan kaarti. Local IDOL bind axes +X forward, +Y up, +Z near.
// Skin slots are baked by sources/soldier42_pack.py. The engine's FIFO, not
// animation, owns the single effect per order. Flight .11 → contact .43.
export const soldierRows42 = [
  ['unit:24','Keihäänpisto', 'ram',   'pierce',  'e89441','fff7cd',1],
  ['unit:25','Sulkasade',    'arrows','pierce',  '6eba68','fff1c8',1],
  ['unit:26','Haavaside',    'mend',  'grove',   '31dca5','bffeff',8],
  ['unit:27','Portinviilto', 'rake',  'crescent','f54336','ffca75',1],
  ['unit:28','Rautavasama',  'arrow', 'pierce',  '77bbfa','e7fcff',1],
  ['unit:29','Aamunsiunaus', 'star',  'sanctum', 'ffb12d','fff7af',15]
];
// shoulder, grip and weapon tip surveyed in each individual volume.
const weapons = [
 [[-.023,.145,.119],[-.12,.102,.257],[-.13,.49,.263]],
 [[-.072,.137,-.074],[.25,.148,-.16],[.362,.182,-.159]],
 [[.015,.113,-.117],[.134,.15,-.21],[.135,.391,-.264]],
 [[-.01,.154,.059],[-.076,.164,.174],[-.213,.49,-.151]],
 [[-.082,.15,.016],[.071,.196,-.05],[.347,.275,-.059]],
 [[.033,.105,-.095],[.169,.138,-.144],[.208,.389,-.151]]
];
const pulse=(a,b,c=0)=>[[0,0],[.19,a],[.43,b],[.61,c],[1,0]];
const shot=(draw,kick,settle)=>[[0,0],[.11,draw],[.22,kick],[.43,settle],[.71,0],[1,0]];
const attacks=[
 // The spear drops from vertical about the gauntlet as the shield opens.
 {1:pulse(6,-14,-8),2:pulse(-16,29,19),3:pulse(4,-16,-7),4:pulse(9,8,7),5:pulse(-18,-87,-78),6:pulse(8,-6,-2),11:pulse(0,6,-3)},
 // Draw hand follows through; the other hand keeps the bow on target.
 {1:shot(-4,3,-2),2:shot(-6,8,4),3:shot(4,-5,-3),4:shot(2,7,3),5:shot(1,-5,-3),6:shot(7,22,14),11:shot(-1,5,2)},
 // Lift the crystal, then reach out with the dressing hand.
 {1:pulse(3,-8,-4),2:pulse(-4,6,3),3:pulse(-5,12,8),4:shot(10,8,6),5:shot(-20,-24,-17),6:pulse(-7,-22,-12)},
 // Cut across the body and roll the blade out behind the buckler.
 {1:pulse(4,-13,-5),2:pulse(-18,31,23),3:pulse(12,-17,-7),4:pulse(-8,-28,-18),5:pulse(-3,-64,-85),6:pulse(12,-4,-1),13:pulse(18,58,66),11:pulse(-1,5,-4)},
 // Braced stock, hard upward kick and a slower re-seat against the shoulder.
 {1:shot(-5,8,5),2:shot(4,-7,-5),3:shot(-4,4,0),4:shot(-3,13,6),5:shot(1,3,1),6:shot(-4,9,6),11:shot(2,-4,-2)},
 // Sun wheel sweeps forward, open palm turns upward, head follows the light.
 {1:pulse(5,-3,-5),2:pulse(-3,12,7),3:pulse(7,-12,-8),4:shot(8,6,4),5:shot(-12,-19,-16),6:pulse(-18,-38,-30),12:pulse(9,16,6)}
];
function sway(deg){return [[0,0],[.25,deg],[.5,0],[.75,-deg],[1,0]]}
export function soldierRig42(id){
 const index=id-24;
 if(!Number.isInteger(index)||!weapons[index])throw Error('Tuntematon sotilas: '+id);
 const [shoulder,grip,tip]=weapons[index],bones=[];
 const bone=(name,parent,p,axis='z',pair=-1)=>bones.push({name,parent,p,axis,pair,min:-150,max:150});
 bone('Lantio',-1,[0,-.08,0]);bone('Selkä',0,[0,-.08,0]);bone('Rintakehä',1,[0,.04,0],'y');
 bone('Kaula',12,[0,.187,0],'y');bone('Olka',2,shoulder);bone('Ranne',4,grip);
 bone('Tukikäsi',2,[0,.114,-shoulder[2]],id===29?'x':'z');
 for(const s of [-1,1]){
  const j=s<0?7:9,k=s<0?9:7,side=s<0?' · V':' · O';
  bone('Reisi'+side,0,[s*.05,-.085,-s*.058],'z',k);
  bone('Polvi'+side,j,[s*.102,-.285,-s*.087],'z',k+1);
 }
 bone('Viitta',2,[-.11,.07,0]);bone('Leuka',2,[0,.195,0]);bone('Ase',5,grip,id===27?'x':'y');
 const clip=(name,duration,tracks)=>({name,duration,tracks});
 return {version:35,layout:44,id,bones,paint:{},socket:[13,tip],clips:{
  idle:clip('Vartio',3.3+index*.13,{1:sway(1.3),2:sway(-1.6),3:sway(3),4:sway(.68),6:sway(-1.3),11:sway(2.4),12:sway(-1.5)}),
  walk:clip('Marssi',.79,{1:sway(2),2:sway(5),3:sway(-4),4:sway(3),6:sway(-4),7:sway(17),8:[[0,0],[.25,-14],[.5,0],[1,0]],9:sway(-17),10:[[0,0],[.5,0],[.75,-14],[1,0]],11:sway(6)}),
  attack:clip(soldierRows42[index][1],1.06,structuredClone(attacks[index])),
  hit:clip('Osuma',.37,{1:pulse(13,7,3),2:pulse(-8,-4),12:pulse(7,-4),4:pulse(9,4)}),
  return:clip('Torjunta',.69,{1:pulse(-4,-7,-5),2:pulse(8,13,9),6:pulse(8,16,10),12:pulse(-4,-8,-2)})
 }};
}
