// The parent toolbar is outside the input canvas. Continue the SAME panorama
// above the field rather than copying HUD pixels, moving the field or stretching clouds.
export function arenaCrop60(source,height,bar){
  const cap=source*bar/(height+bar);
  return {cap,rest:source-cap};
}
let dock,stamp;
function parentCanvas(){
  if(!dock?.isConnected)dock=globalThis.frameElement?.closest('[data-v2-tab="hideout"]')?.querySelector('.katko43-sky');
  return dock;
}
// The header is outside the iframe. Mirror the actual dialog paint, including
// movable dialogs and the extra tutorial shade, without tinting the sky bitmap.
export function syncShade67(layers){
  const bar=parentCanvas()?.parentElement;
  if(!bar)return;
  const shade=layers.map(color=>`linear-gradient(${color},${color})`).reverse().join(',');
  if(bar.dataset.shade67===shade)return;
  bar.dataset.shade67=shade;
  if(shade)bar.style.setProperty('--katko-shade',shade);
  else bar.style.removeProperty('--katko-shade');
}
export function setBackdrop60(mode){
  const canvas=parentCanvas();
  if(!canvas||canvas.dataset.scene===mode)return;
  stamp=null;canvas.dataset.scene=mode;
  canvas.style.transform=mode==='field'?'none':'';
  const c=canvas.getContext('2d');
  c.fillStyle=mode==='field'?'#19212d':'#1b2432';c.fillRect(0,0,canvas.width,canvas.height);
}
export function horizon60(u,img,width,height,left,span,source,tint){
  const canvas=parentCanvas();
  const extra=canvas?.clientHeight??0;
  const {cap,rest}=arenaCrop60(source,height,extra);
  if(extra){
    const key=[img.src,left,span,cap,tint,width,extra].join(':');
    if(stamp!==key){
      stamp=key;canvas.width=Math.round(width);canvas.height=extra;
      const c=canvas.getContext('2d');c.fillStyle='#19212d';c.fillRect(0,0,width,extra);
      c.drawImage(img,left,0,span,cap,0,0,width,extra);
      if(tint){c.fillStyle=tint;c.fillRect(0,0,width,extra)}
      const fade=c.createLinearGradient(0,0,0,extra);fade.addColorStop(0,'#100d235e');fade.addColorStop(1,'#100d2300');
      c.fillStyle=fade;c.fillRect(0,0,width,extra);
    }
  }
  u.c.drawImage(img,left,cap,span,rest,0,0,width,height);
}
