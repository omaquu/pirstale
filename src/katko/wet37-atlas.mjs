import * as T from 'three';
import {art,surface} from './relief.mjs';
import {keeps} from './map36-keeps.mjs';
import {sites,walls,works44} from './map39-sites.mjs';

// The alpha readback is done once at original resolution, never on a frame.
const alpha=new WeakMap();
export function hitArt(q,x,y){
 if(q.curtain&&hitArt(q.curtain,x,y))return true;
 const u=(x-q.x)/q.w+.5,v=1+(y-q.y)/q.h;
 if(!(u>=0&&u<1&&v>=0&&v<1))return false;
 const im=q.im.fine??q.im,{width:w,height:h}=im;
 if(!alpha.has(im)){
  const c=surface(w,h).getContext('2d');c.drawImage(im,0,0);
  const pixels=c.getImageData(0,0,w,h).data,mask=new Uint8Array(w*h);
  for(let i=0;i<mask.length;i++)mask[i]=pixels[4*i+3];
  alpha.set(im,mask);
 }
 return alpha.get(im)[Math.floor(v*h)*w+Math.floor(u*w)]>64;
}

// A WebGL2 array gives every painting its own mip chain. Native texel scale,
// no neighbouring sprites bleeding through transparent borders at far zoom.
export function atlas(){
 const ids=[0,1,2,3,4,5,6,7,9,11,13,14,15].map(i=>'land'+i);
 const images=ids.map(id=>art[id]).concat([...keeps.values()],Object.values(sites),walls.slice(1),works44);
 const W=Math.max(...images.map(im=>im.width)),H=Math.max(...images.map(im=>im.height));
 const count=images.length,bytes=4*W*H*count,layers=new Map();
 const ink=new Uint8Array(bytes),relief=new Uint8Array(bytes);
 const ctx=surface(W,H).getContext('2d',{willReadFrequently:true});
 function sample(im){
  ctx.clearRect(0,0,W,H);ctx.drawImage(im,0,0);
  return ctx.getImageData(0,0,W,H).data;
 }
 images.forEach((im,layer)=>{
  const id=ids[layer],base=sample(im),norm=id&&sample(art['n'+id]),orm=id&&sample(art['o'+id]);
  const {width:w,height:h}=im,mask=new Uint8Array(w*h),offset=4*layer*W*H;
  layers.set(im,{layer,u:w/W,v:h/H});alpha.set(im,mask);
  // Prime the native mask too. Pointer movement must not trigger GPU
  // readback of a zoomed-in painting during a frame.
  if(im.fine)hitArt({im,x:0,y:0,w,h},0,-h/2);
  // The keep sheet has no matching normal map. Build relief from facade
  // luminance and silhouette, at two radii, once per tier (not per castle).
  const z=new Float32Array(W*H);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const j=y*W+x,i=j*4,k=offset+i,a=base[i+3]/255;
   mask[y*w+x]=ink[k+3]=base[i+3];
   for(let c=0;c<3;c++)ink[k+c]=Math.round(base[i+c]*a);
   z[j]=a*(.27+(.22*base[i]+.57*base[i+1]+.21*base[i+2])/255);
  }
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const j=y*W+x,i=j*4,k=offset+i;
   if(!ink[k+3]){relief[k]=relief[k+1]=128;relief[k+2]=197;relief[k+3]=255;continue}
   const span=Math.min(x,w-1-x,y,h-1-y);
   const dx=span>3?z[j-1]-z[j+1]+.65*(z[j-4]-z[j+4]):0;
   const dy=span>3?z[j+W]-z[j-W]+.65*(z[j+4*W]-z[j-4*W]):0;
   const nx=norm?(norm[i]/127.5-1)*1.6+dx*.53:dx*1.17;
   const ny=norm?(norm[i+1]/127.5-1)*1.6+dy*.53:dy*1.17;
   const scale=127/Math.sqrt(1+nx*nx+ny*ny);
   relief[k]=Math.round(128+nx*scale);relief[k+1]=Math.round(128+ny*scale);
   relief[k+2]=orm?orm[i+1]:Math.round(224-63*z[j]);
   relief[k+3]=orm?orm[i]:Math.round(208+35*z[j]);
  }
 });
 function array(data){
  const tex=new T.DataArrayTexture(data,W,H,count);
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;return tex;
 }
 return {layers,paintMap:{value:array(ink)},reliefMap:{value:array(relief)}};
}
