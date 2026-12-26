// Combat, portraits and Three FX share the same drawing buffer. In particular
// the cast mask never crosses a canvas/context boundary. No GL work on import.
// Decode embedded WebP off the rendering path. HTMLImageElement.onload and
// even decode() can leave an expensive software decode for GL texture upload.
export async function bitmap41(key){
 const url=ART[key],img=new Image();
 if(url.startsWith('data:')&&typeof createImageBitmap==='function'&&Uint8Array.fromBase64){
  const bytes=Uint8Array.fromBase64(url.slice(url.indexOf(',')+1));
  return createImageBitmap(new Blob([bytes],{type:url.slice(5,url.indexOf(';'))}));
 }
 img.src=url;await img.decode();return img;
}
let gl;
export function context41(){
 if(gl===undefined)gl=document.createElement('canvas').getContext('webgl2',{
  alpha:true,antialias:true,premultipliedAlpha:true,
 });
 return gl;
}
// Queue both shader stages before asking for status. During preview poll only
// COMPLETION_STATUS_KHR: LINK_STATUS, active uniforms and locations can block.
export function link41(gl,vs,fs){
 const ext=gl.getExtension('KHR_parallel_shader_compile'),p=gl.createProgram();
 const stages=[vs,fs].map((src,i)=>{
  const s=gl.createShader(i?gl.FRAGMENT_SHADER:gl.VERTEX_SHADER);
  gl.shaderSource(s,src);gl.compileShader(s);gl.attachShader(p,s);return s;
 });
 gl.linkProgram(p);
 let result;
 const ready=()=>!!result||!ext||gl.getProgramParameter(p,ext.COMPLETION_STATUS_KHR);
 function resolve(){
  if(result)return result;
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))
   throw Error([gl.getProgramInfoLog(p),...stages.map(s=>gl.getShaderInfoLog(s))].join('\n'));
  for(const s of stages)gl.deleteShader(s);
  const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);result={p};
  for(let i=0;i<n;i++){
   const name=gl.getActiveUniform(p,i).name,loc=gl.getUniformLocation(p,name);
   result[name.split('[')[0]]=loc;
  }
  return result;
 }
 return {ready,resolve};
}