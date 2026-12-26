// In plan view the start point is a doorstep, never a building centre.
// Keep rails out of the rotated bounding rectangle, even for custom plot swaps.
export const widths=[61,73,55,47,45,91,55,55,71,65,56,65];
export const depths=[46,39,34,47,39,68,43,47,54,46,44,46];
export function siting(k,i,y,b){
 const yaw=({castle:0,dock:.15,smelt:-.19,forge:-.16,brew:-.25,cook:.13,grove:-.14,rune:-.19,flame:.08,frost:.13})[k];
 const c=Math.cos(yaw),s=Math.sin(yaw),X=[],Z=[];
 for(const x of [b.min.x,b.max.x])for(const z of [b.min.z,b.max.z]){X.push(c*x+s*z);Z.push(c*z-s*x)}
 const half=Math.max(...X.map(Math.abs)),front=Math.max(...Z),length=front-Math.min(...Z);
 const nominal=({castle:1.88,dock:1.53,smelt:1.44,forge:1.45,brew:1.43,cook:1.56,grove:1.48,rune:1.04,flame:1.09,frost:1.04})[k]*(.64+y*.00105);
 const scale=Math.min(nominal,widths[i]/half,depths[i]/(.298*length),(y-23)/(.955*b.max.y+.298*front));
 return {yaw,scale,shift:scale*front+2};
}
export const homes=[[50,344,.25,26,20,'clay'],[36,326,.19,26,19,'slate'],[402,274,.14,29,17,'clay'],[429,279,-.13,23,15,'slate'],[658,281,-.17,26,15,'clay'],[685,270,.14,20,19,'slate'],[812,289,-.3,27,17,'clay'],[840,282,-.23,31,23,'slate'],[930,366,-.41,26,23,'clay'],[939,351,-.33,21,18,'slate'],[236,356,.27,29,16,'clay'],[266,354,.15,26,22,'slate'],[569,353,-.34,34,21,'clay'],[599,358,.14,22,17,'slate'],[175,431,.44,38,25,'clay'],[137,441,.36,31,19,'slate'],[829,433,-.33,36,22,'clay']];
export const stalls=[[442,357],[472,353],[476,431],[652,445],[351,435],[204,457]];
