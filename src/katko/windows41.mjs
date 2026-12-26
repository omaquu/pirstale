// Detect groups of narrow recesses on solid walls during atlas decode.
// A roof outline, bare branch or piece of empty sky must never light up.
const panes=new WeakMap();
function windows(frame,key,rgba){
 const [,,w,h]=frame,keep=key==='castle';
 const px=(x,y)=>(x+y*w)*4;
 const tone=(x,y)=>{const i=px(x,y);return rgba[i+3]<216?-250:(rgba[i]+2*rgba[i+1]+rgba[i+2])*.25};
 const spots=[],candidates=[],r=keep?3:2;
 for(let y=Math.floor(h*(keep?.26:.47));y<h*.87;y+=2)for(let x=7;x<w-7;x+=2){
   const middle=tone(x,y);if(middle<0||middle>78)continue;
   const col=Math.max(middle,tone(x,y-r),tone(x,y+r));
   const wall=Math.min(tone(x-r-1,y),tone(x+r+1,y),tone(x-r-1,y+1),tone(x+r+1,y+1));
   const contrast=wall-col;
   if(contrast<24||tone(x,y-6)<0||tone(x,y+6)<0||tone(x,y-2)<0||tone(x,y+2)<0)continue;
   // Prefer another dark pixel above and below the slit over a short notch.
   const end=Math.max(tone(x,y-r-2),tone(x,y+r+2));
   candidates.push({x,y,score:contrast+(end<78?28:0)+10*Math.sin(x*5.4+y)});
 }
 candidates.sort((a,b)=>b.score-a.score);
 for(const a of candidates){
  if(spots.some(b=>Math.abs(a.x-b.x)<w*.069&&Math.abs(a.y-b.y)<h*.09))continue;
  spots.push(a);if(spots.length>=(keep?18:6))break;
 }
 return spots;
}
// All three tower families already have painted amber leaded glass. Lift the
// actual coloured pixels instead of detecting dark seams in the stonework.
// Measured bounds of lit rooms, not additional drawn windows. Group by
// hall, cottages, watch platforms and entrance. A global colour key would
// also light the straw roofs and every freshly cut tip of the palisade.
const rooms={
 village:[[.42,.41,.58,.52],[.10,.47,.32,.56],[.68,.47,.90,.56],
          [.09,.68,.39,.79],[.61,.68,.91,.79],[.40,.85,.60,.91]],
 stockade:[[.426,.32,.566,.41],[.38,.425,.62,.51],
           [.19,.67,.29,.74],[.71,.67,.81,.74],[.36,.855,.64,.92]],
};
const sideWindows={vale:[.47,.50],elf:[.43,.49],iron:[.42,.46],ember:[.42,.46]};
function towerGlass(frame,data,areas){
 const [,,w,h]=frame,cv=document.createElement('canvas');cv.width=w;cv.height=h;
 const c=cv.getContext('2d'),mask=c.createImageData(w,h);
 const lit=i=>data[i+3]>220&&data[i]>210&&data[i+1]>82&&data[i]-data[i+2]>96;
 // The first timber keep has a broad copper roof above the only window row.
 const start=frame[0]===8?.62:.49;
 const step=areas?4*w:8*w;
 for(const [x0,y0,x1,y1] of areas??[[0,start,1,.92]]){
  for(let y=Math.floor(h*y0);y<h*y1;y++)for(let x=Math.floor(w*x0);x<w*x1;x++){
   const i=(x+y*w)*4;
   if(!lit(i)||!lit(i-step)||!lit(i+step))continue;
   mask.data[i]=255;mask.data[i+1]=Math.min(195,data[i+1]+26);
   mask.data[i+2]=54;mask.data[i+3]=areas?245:212;
  }
 }
 c.putImageData(mask,0,0);
 c.globalCompositeOperation='destination-over';
 c.filter='blur(3px)';c.drawImage(cv,0,0);
 c.filter='blur(7px)';c.drawImage(cv,0,0);
 panes.set(frame,cv);
}
export function registerGlass41(frame,key,data,race){
 if(key==='stockade'){
  const [a,b]=sideWindows[race];
  return towerGlass(frame,data,[...rooms.stockade,[.19,a,.33,b],[.67,a,.81,b]]);
 }
 // The village has actual painted windows, not the keep’s arrow slits.
 if(key==='village')return towerGlass(frame,data,rooms.village);
 if(['frost','flame','rune'].includes(key))return towerGlass(frame,data);
 const [,,w,h]=frame,spots=windows(frame,key,data);if(!spots.length)return;
 const cv=document.createElement('canvas');cv.width=w;cv.height=h;const c=cv.getContext('2d');
 const d=Math.min(w,h)*(key==='castle'?.0096:.0125);
 for(const {x,y} of spots){
  const halo=c.createRadialGradient(x,y,0,x,y,d*5.7);
  halo.addColorStop(0,'#ffdb76ff');halo.addColorStop(.21,'#ffaa30d0');
  halo.addColorStop(.49,'#ff78185f');halo.addColorStop(1,'#ff550000');
  c.fillStyle=halo;c.fillRect(x-6*d,y-6*d,12*d,12*d);
  c.fillStyle='#ffbf4a';c.fillRect(x-.56*d,y-1.25*d,d*1.12,2.5*d);
  c.fillStyle='#fff6cb';c.fillRect(x-.36*d,y-1.01*d,d*.72,2.02*d);
 }
 panes.set(frame,cv);
}
export function lightGlass41(c,frame,x,y,w,h,night){
 const glass=panes.get(frame);if(!glass)return;
 c.save();c.globalAlpha=night**1.17;c.drawImage(glass,x,y,w,h);c.restore();
}