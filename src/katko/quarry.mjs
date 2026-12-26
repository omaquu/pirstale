import {dome,lampPatch} from './sky.mjs';
import * as T from 'three';
import {art,surface} from './relief.mjs';
export const S=.298,C=Math.sqrt(1-S*S);
// Reference coordinates are in the 960 × 540 painting. For every generated vertex the bind camera
// projects world-space X,Z,height back onto the identical source texel, including steep wall faces.
export function position(u,v,h=0){return [u-480,h,(v-270+C*h)/S]}
export function pixels(img,w,h){const c=surface(w,h).getContext('2d');c.drawImage(img,0,0,w,h);const data=c.getImageData(0,0,w,h).data;return (x,y)=>data[4*(Math.min(h-1,Math.max(0,Math.round(y))) *w+Math.min(w-1,Math.max(0,Math.round(x))))]/255}
export function texture(im,color=true){const t=new T.Texture(im);if(color)t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.MirroredRepeatWrapping;t.needsUpdate=true;t.anisotropy=4;return t}
export function mesh(parent,name,geo,mat,casts=true){const obj=new T.Mesh(geo,mat);obj.name=name;obj.castShadow=casts;obj.receiveShadow=true;parent.add(obj);return obj}
export function court(scene,map,softness,skyInputs,key="court"){
 const d=pixels(key==="court"?art.soft:art["soft"+key],960,540);
 const tile=(x,v)=>Math.min(.9,Math.max(-.9,(d(x,v)-.5*(d(x,v-15)+d(x,v+15)))*8));
 const material=new T.MeshStandardMaterial({map,normalMap:texture(art['n'+key],false),normalScale:new T.Vector2(.29,.29),roughnessMap:texture(art['o'+key],false),aoMap:texture(art['o'+key],false),aoMapIntensity:.35,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.28,side:T.DoubleSide});
 lampPatch(material,skyInputs);const sky=dome(map,skyInputs);
 const rows=[[key==='court'?'Vesiputous ja vuoret':key==='elfCourt'?'Ikimetsä':'Holvisali',42,sky],[key==='ironCourt'?'Basaltti':'Niitty',76,material]];
 function profile(x){const far=key==="court"?214+10*Math.cos(x*.004):key==="elfCourt"?204:222;return [[-56,0],[far,tile(x,far)],[604,-5]]}
 const n=320,geometry=[];
 for(const [band,[name,steps,mat]] of rows.entries()){
  const pos=[],uv=[],idx=[];
  for(let col=0;col<=n;col++){
   const x=-48+1056*col/n,pr=profile(x),[lo,low]=pr[band],[hi,high]=pr[band+1];
   for(let j=0;j<=steps;j++){
    const t=j/steps,v=lo+(hi-lo)*t;let h=low+(high-low)*t;
    if(band===0){const recede=(1-t)*Math.min(135,(lo-v+hi-lo)*.62+72)*(1-d(x,v));h=high+(hi-v)/C-recede}
    if(band===1)h=tile(x,v);
    if(band===2||band===5)h+=Math.sin(t*Math.PI)*(d(x,v)-d(x,hi))*3;
    if(band===6)h+=(d(x,v)-.8)*Math.sin(t*Math.PI)*24;
    pos.push(...position(x,v,h));uv.push(x/960,1-v/540);
    if(col&&j){const a=col*(steps+1)+j;idx.push(a-steps-2,a-steps-1,a-1,a-1,a-steps-1,a)}
   }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
  geometry.push(mesh(scene,name,geo,mat,false));
 }
 return {tile,geometry,material};
}
// Elevate the painted façade at its footpoint; push the depth samples along the camera ray, not on screen.
export function facade(group,k,x,y,size,skin,tile){
 const col=texture(skin),mat=new T.MeshStandardMaterial({map:col,alphaTest:.40,emissive:0xffffff,emissiveMap:col,emissiveIntensity:.39,side:T.DoubleSide,roughness:.98});
 if(art['n'+k]){mat.normalMap=texture(art['n'+k],false);mat.normalScale.set(.66,.66);mat.roughnessMap=mat.metalnessMap=mat.aoMap=texture(art['o'+k],false);mat.aoMapIntensity=.45;mat.metalness=.29}
 const scale=size/Math.max(skin.width,skin.height),w=skin.width*scale,h=skin.height*scale;
 const grid=new T.PlaneGeometry(w,h,40,44),p=grid.attributes.position,uv=grid.attributes.uv,read=pixels(art['d'+k],41,45);
 const floor=tile(x,y);for(let i=0;i<p.count;i++){
  const u=uv.getX(i),v=uv.getY(i),z=read(u*40,(1-v)*44);
  const relief=(z-.45)*size*.17*Math.min(1,v*6);p.setXYZ(i,(u-.5)*w,v*h/C+relief*S,relief*C);
 }
 // Trim transparent triangles instead of displaying a rectangular billboard in the geometry pass.
 const mask=surface(82,90).getContext('2d');mask.drawImage(skin,0,0,82,90);const al=mask.getImageData(0,0,82,90).data;
 const tris=grid.index.array,kept=[];
 for(let t=0;t<tris.length;t+=3){let keep=false;for(let k=0;k<3;k++){
  const j=tris[t+k];if(al[4*(2*(j%41)+82*2*Math.floor(j/41))+3]>6)keep=true;
 }if(keep)kept.push(tris[t],tris[t+1],tris[t+2])}
 grid.setIndex(kept);grid.computeVertexNormals();const obj=mesh(group,k,grid,mat);obj.position.set(...position(x,y,floor));
 // A short extrusion closes the back for self-occlusion at oblique angles. No rendered clay surface.
 const shadow=new T.MeshBasicMaterial({map:col,color:0x282133,alphaTest:.61,side:T.DoubleSide});
 const back=mesh(obj,'Sivupinta',grid,shadow,false);back.position.z=-size*.028;
 return obj;
}
export function clear(root){const resources=new Set();root.traverse(o=>{if(o.geometry)resources.add(o.geometry);if(o.material){for(const v of Object.values(o.material.uniforms||{}))if(v.value?.isTexture)resources.add(v.value);resources.add(o.material);for(let v of Object.values(o.material))if(v?.isTexture)resources.add(v)}});for(const a of resources)a.dispose();root.clear()}