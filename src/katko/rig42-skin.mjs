// Compiled LuuPaja 0.44 binding. Both LODs occupy one VAO in the same order as
// the original model. Store two joint bytes and one unorm16 weight per point.
// A sparse tail restores only the corrected antlers and the rewrapped snake.
import {bind35,prepare35} from './rig42.mjs';
const count=65536, skinSize=4*count;
export function packWeights42(weights){
 const skin=new Uint8Array(skinSize);
 for(let i=0,k=0;i<weights.length;i+=3,k+=4){
  const w=Math.round(weights[i+2]*65535);
  skin[k]=weights[i];skin[k+1]=weights[i+1];skin[k+2]=w;skin[k+3]=w>>>8;
 }
 return skin;
}
export function unpackWeights42(skin){
 const w=new Float32Array(count*3);
 for(let i=0,j=0;i<skinSize;i+=4,j+=3){
  w[j]=skin[i];w[j+1]=skin[i+1];w[j+2]=(skin[i+2]+skin[i+3]*256)/65535;
 }
 return w;
}
// Match the workbench sole percentile, ignoring Roihulintu's tail. This path
// is also used when running a source-only test without the compiled skins.
export function sole42(bytes,id){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),ys=[];
 for(let o=0;o<bytes.length;o+=20)if(bytes[o+9]>72){
  const y=v.getInt16(o+2,true);
  if(id===11&&(v.getInt16(o,true)<.14*32767||y<-.25*32767))continue;
  ys.push(y);
 }
 ys.sort((a,b)=>a-b);return ys[Math.floor(ys.length*.0015)]/32767;
}
export function decode42(bytes,doc,bin){
 if(!bin){
  prepare35(bytes,doc.id);
  return {bottom:sole42(bytes,doc.id),skin:packWeights42(bind35(doc,bytes))};
 }
 const view=new DataView(bin.buffer,bin.byteOffset,bin.byteLength);
 if(bin.length<8+skinSize||(bin.length-8-skinSize)%22||view.getUint16(0,true)!==44||view.getUint16(2,true)!==doc.id)throw Error('Virheellinen luupaketti: '+doc.id);
 for(let i=8+skinSize;i<bin.length;i+=22){
  const off=view.getUint16(i,true)*20;
  for(let k=0;k<20;k++)bytes[off+k]=bin[i+2+k];
 }
 return {bottom:view.getFloat32(4,true),skin:bin.subarray(8,8+skinSize)};
}
