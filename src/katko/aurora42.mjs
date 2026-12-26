// Päivänkehrä · the local IDOL bind is OPEN, +X nose, +Y dorsal, ±Z wings.
// Keep the workbench limb indices. Each wing gets lift, beat, sweep, wrist and
// two feather tracts. All changes are keyed rotations, never actor scaling.
import {ankles44,ankleWeight44} from './rig42-ankles.mjs';
export const auroraBind='aurora42-open-v1';
const smooth=(a,b,x)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u)};
export function aurora42(){
 const doc=ankles44(5);doc.bindId=auroraBind;
 const {bones,clips}=doc;
 doc.socket=[1,[.341,.020,.006]];
 for(const side of [1,-1]){
  const off=+(side<0),arm=12+2*off,wrist=arm+1,lift=24+off,upper=26+off,lower=28+off;
  const base=[.059,.028,.006+side*.027],hinge=[.001,.069,.006+side*.118];
  function set(i,name,parent,p,axis,pair){
   bones[i]={name:name+(off?' · V':' · O'),parent,p,axis,min:-85,max:85,pair};
  }
  set(30+off,'Siiven isku',0,base,'x',30+off+side);
  set(lift,'Siiven nosto',30+off,base,'z',lift+side);
  set(arm,'Olka · avaus',lift,base,'y',arm+side*2);
  set(wrist,'Siipiranne',arm,hinge,'y',wrist+side*2);
  set(upper,'Käsisulat',wrist,hinge,'x',upper+side);
  set(lower,'Kyynärsulat',wrist,hinge,'x',lower+side);
  // The shoulder lifts before the wrist clears the flank. The vanes trail
  // the downstroke. At .39 (FIFO hit) both wings are spread; maximum span follows on the downstroke.
  // time, lift, opening, wrist, primaries, secondaries, beat, lead
  const curves={
   idle:[[0,10,-43,-6,19,-14],[.27,8,-41,-5,18,-13],[.52,10,-43,-6,19,-14],[.79,11,-44,-6,20,-15],[1,10,-43,-6,19,-14]],
   walk:[[0,10,-43,-6,19,-14],[.15,3,-32,-5,15,-14],[.31,7,-31,1,16,-7],[.49,10,-40,-6,19,-14],[.65,3,-32,-5,15,-14],[.81,7,-31,1,16,-7],[1,10,-43,-6,19,-14]],
   attack:[[0,10,-43,-6,19,-14],[.09,2,-33,-7,19,-15,-7],[.19,-6,-13,-5,12,-13,-16,-4],[.27,18,-4,1,1,-7,-27,-10],[.39,22,18,7,-4,-4,-28,-14],[.53,14,18,7,5,3,5,-5],[.65,-3,3,3,5,-4,-8],[.77,-5,-14,0,9,-14,-8],[.91,8,-40,-5,18,-15],[1,10,-43,-6,19,-14]],
   hit:[[0,10,-43,-6,19,-14],[.18,13,-30,-7,22,-11],[.43,5,-36,-3,15,-14],[1,10,-43,-6,19,-14]],
   return:[[0,10,-43,-6,19,-14],[.31,-3,-19,-2,7,-12],[.59,6,-29,1,14,-10],[1,10,-43,-6,19,-14]]
  };
  for(const [name,rows] of Object.entries(curves)){
   [lift,arm,wrist,upper,lower,30+off].forEach((i,j)=>{
    // A small asymmetric reach opens the shoulder line as the dragon
    // throws its breath. Keep the root and all four legs independent.
    clips[name].tracks[i]=rows.map(row=>{
     const reach=i===arm?row[7]??0:0;
     return [row[0],(j?side:1)*(row[j+1]??0)+reach||0];
    });
   });
  }
 }
 return doc;
}
export function auroraWeight(x,y,z,index){
 // Same interleave as sources/aurora42_pack.py, independently in both LODs.
 if((index&15)>=6){
  const w=ankleWeight44(5,x,y,z,index);
  // The old shoulder mask would seize the horns and the capped dorsal seam.
  if(w[0]>=12&&w[0]<=15||w[1]>=12&&w[1]<=15)return [1,0,smooth(.091,.165,x+.4*(y-.06))];
  return w;
 }
 const d=Math.abs(z-.006),off=+(z<.006),arm=12+2*off,wrist=arm+1;
 if(d<.072)return [arm,0,smooth(.015,.072,d)];
 if(d<.119)return [wrist,arm,smooth(.072,.119,d)];
 const fan=(y-.058)/d;
 return [(fan>0?26:28)+off,wrist,smooth(.119,.22,d)*smooth(0,.29,Math.abs(fan))];
}
