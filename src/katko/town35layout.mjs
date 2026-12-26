import {anchor} from './routing.mjs';
import {widths} from './lot.mjs';
import {townArt} from './city36art.mjs';
export {townArt};
import {lots40,district40} from './town40survey.mjs';

const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
export function camera(width,height,pan){
 const span=Math.max(width,height*1.46);
 return {sx:span/960,sy:height/540,offset:(width-span)*(.5+.5*clamp(pan,-1,1))};
}
export function sites(g,preview){
 const list=[];
 if(g.realm40)list.realm40=true;
 for(const [key,i] of Object.entries(g.plots)){
  const level=g.towers?.[key]??g.level?.[key]??0;
  list[i]={key,level,stage:clamp(level||g.construction?.find(j=>j.k===key)?.to||1,1,5)};
 }
 if(preview&&preview.key!=='walls') list[preview.plot]={key:preview.key,stage:clamp(preview.level,1,5),level:preview.level};
 return list;
}
// Widths are projected eaves, not physical rail clearances. Keep the entrance
// registered even when an annex sits entirely to one side of the door.
const elevations={castle:[270,256],dock:[128,113],smelt:[155,135],forge:[143,115],
 grove:[124,123],brew:[124,133],cook:[131,119],rune:[119,190],flame:[118,181],frost:[109,185]};
export function elevation(key,stage){
 const [w,h]=elevations[key];
 const s=[.82,.865,.91,.96,1][stage-1];
 if(key==='castle')return [[240,244,251,260,270][stage-1],[225,233,240,248,256][stage-1]];
 return [w*s,h*s];
}
// Lazily populated once from the decoded plates; layout remains usable in Node.
const coverage=new WeakMap();
export function registerMask(frame,mask){coverage.set(frame,mask)}
export function imageRect(box,frame){
 const [,,sw,sh,,,u,v]=frame;
 return [box.x-u*box.w/sw,box.y-v*box.h/sh,box.w,box.h];
}
// All measurements are in courtyard coordinates. Width is the full painted
// extent, including asymmetric wings. Depth is the foreshortened footprint,
// not the height of a roof in the player's line of sight.
export function townBounds(list,people,aspect=1){
 const bounds=[];
 if(list.realm40)bounds.realm40=true;
 for(const [plot,site] of list.entries())if(site){
  const {key,stage}=site,frame=townArt[people][key][stage-1];
  const [x,y]=list.realm40?lots40[plot]:anchor(plot),[w,h]=list.realm40?size40(plot,site,frame,aspect):elevation(key,stage);
  const [left,top,width,height]=imageRect({x,y,w:w*aspect,h},frame);
  bounds.push({plot,left,right:left+width,top:y-(key==='castle'?34:Math.min(31,w*.24)),bottom:Math.max(y,top+height)});
 }
 return bounds;
}
function footprint(box,frame){
 const [left,top,w,h]=imageRect(box,frame),[,,sw,sh]=frame;
 return (px,py)=>{
  const u=Math.floor((px-left)*sw/w),v=Math.floor((py-top)*sh/h);
  if(!(u>=0&&v>=0&&u<sw&&v<sh))return false;
  const mask=coverage.get(frame);
  return mask?mask[u+v*sw]>88:true;
 };
}
// Allow each guild to grow into its yard while preserving its painted proportions.
// A moved castle on a workshop lot scales down as a unit, never in width alone.
function size40(plot,site,frame,aspect){
 const {key,stage}=site,[,,sw,,,,door]=frame,[,,west,east]=lots40[plot];
 let [w,h]=elevation(key,stage);
 if(key==='castle'){
  w*=1.17;h*=1.015;
 }else if(['rune','frost','flame'].includes(key)){
  const k=plot===7?1.27:plot===9?.89:.96;
  w=[91,83,104,121,133][stage-1]*k;h=[141,159,168,181,190][stage-1]*k;
 }else{
  const k=[0,1,2,6].includes(plot)?.84:.96;w*=k;h*=k;
 }
 const fit=Math.min(1,west*sw/(door*w*aspect),east*sw/((sw-door)*w*aspect));
 return [w*fit,h*fit];
}
export function townLayout(width,height,g,preview=null,pan=0){
 const {sx,sy,offset}=camera(width,height,pan),list=sites(g,preview),aspect=Math.min(1,sy/sx);
 const boxes=(g.realm40?lots40:widths).map((_,plot)=>{
  const site=list[plot], [x,y]=g.realm40?lots40[plot]:anchor(plot);
  const frame=site&&townArt[g.people||'vale'][site.key][site.stage-1];
  const [w,h]=!site?[64,28]:g.realm40?size40(plot,site,frame,aspect):elevation(site.key,site.stage);
  const box={plot,x:x*sx+offset,y:y*sy,w:w*Math.min(sx,sy),h:h*sy};
  if(site?.level)Object.defineProperty(box,'contains',{value:footprint(box,frame)});
  return box;
 });
 return g.realm40?district40(boxes,sx,sy,offset):boxes;
}
