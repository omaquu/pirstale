// Single original keyed plate, baked to straight alpha by qa/town39bake.py.
import {surface} from './relief.mjs';
const atlas=new Image();atlas.src=ART.town39Stone;
export const stoneReady=atlas.decode();
const tiles={ore:[24,44,570,277],shards:[618,30,571,281],drum:[146,385,344,447],
 spire:[739,311,303,535],curtain:[50,906,518,334],gate:[620,864,568,385]};
export function stone(c,name,x,y,w,h){
 if(atlas.naturalWidth)c.drawImage(atlas,...tiles[name],x,y,w,h);
}
export function outcrop(i){
 const cv=surface(572,282);stone(cv.getContext('2d'),i?'shards':'ore',0,0,572,282);return cv;
}
export function occlusion(c,x,y,rx,ry,opacity=.8){
 c.save();c.translate(x,y);c.scale(rx,ry);c.globalAlpha*=opacity;
 const f=c.createRadialGradient(0,0,.1,0,0,1);
 f.addColorStop(0,'#1c1115');f.addColorStop(.58,'#201116b8');f.addColorStop(1,'#29151a00');
 c.fillStyle=f;c.fillRect(-1,-1,2,2);c.restore();
}
