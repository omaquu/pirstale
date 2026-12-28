import { speciesCard, commanderCards } from './cardprint.mjs';
import { paintFace,assembleCard } from './pirstale.mjs';
import { leaders } from './combat.mjs';
const images = new Map(),
  frames = new Map();
let shift;
export const surface = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
export function image(k) {
  if (!images.has(k) && ART[k]) {
    const m = new Image();
    const alt = ART['album'+k];
    const src=ART[k];
    const portrait=typeof src==='string' && src.includes('/usvavala/') && !src.includes('/depth/');
    if (alt || portrait) {
      let retries=0;
      m.onerror=()=>{
        if(alt&&retries===0){retries++;m.src=alt;return}
        if(retries>=3){m.onerror=null;return}
        const n=++retries;
        setTimeout(()=>{if(!m.naturalWidth)m.src=src+(src.includes('?')?'&':'?')+'retry='+n},250*n*n);
      };
    }
    m.src = src;
    images.set(k, m);
  }
  const i = images.get(k);
  return i?.complete && i.naturalWidth ? i : null;
}
// Canvas high-quality minification still point-samples fine lettering on
// some accelerated backends. Cache 2:1 passes only for static card layers.
const halves = new WeakMap();
function filtered(source, pixels) {
  while (source.width > 2 * Math.max(1,pixels)) {
    if (!halves.has(source)) {
      const half = surface(Math.ceil(source.width/2),Math.ceil(source.height/2));
      half.getContext('2d').drawImage(source,0,0,half.width,half.height);
      halves.set(source,half);
    }
    source=halves.get(source);
  }
  return source;
}
// Keep the full Usvavala print resolution. Resample between source pixels, not
// between pixels of a stretched thumbnail. Static pointers reuse the last warp.
function parallax(img, map) {
  const w = img.naturalWidth, h = img.naturalHeight, tile = surface(w,h);
  const ctx = tile.getContext('2d', {willReadFrequently:true});
  ctx.drawImage(map,0,0,w,h);
  const depth = ctx.getImageData(0,0,w,h).data;
  ctx.drawImage(img,0,0,w,h);
  const src = ctx.getImageData(0,0,w,h).data, frame = ctx.createImageData(w,h);
  const out = frame.data;
  let lastX, lastY;
  return (dx,dy) => {
    if (dx === lastX && dy === lastY) return tile;
    lastX=dx; lastY=dy;
    for (let y=0,k=0; y<h; y++) for (let x=0; x<w; x++, k+=4) {
      const z=depth[k]/255-.5;
      const a=Math.max(0,Math.min(w-1.001,x+dx*z*w*.045));
      const b=Math.max(0,Math.min(h-1.001,y+dy*z*h*.045));
      const ix=a|0, iy=b|0, tx=a-ix, ty=b-iy;
      for (let j=0; j<3; j++) {
        const p=4*(iy*w+ix)+j, q=p+4*w;
        out[k+j]=(src[p]*(1-tx)+src[p+4]*tx)*(1-ty)+(src[q]*(1-tx)+src[q+4]*tx)*ty;
      }
      out[k+3]=255;
    }
    ctx.putImageData(frame,0,0);
    return tile;
  };
}
export const gold = '#ffd894',
  light = '#fff5de',
  mute = '#c9bfd2',
  mint = '#99e7b6';
export function amethyst(c, x, y, r) {
  c.save();
  c.translate(x, y);
  c.rotate(Math.PI / 4);
  const g = c.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, '#ffbfe4');
  g.addColorStop(0.38, '#af43a4');
  g.addColorStop(0.51, '#50204f');
  g.addColorStop(1, '#933790');
  c.fillStyle = g;
  c.strokeStyle = '#e3b574';
  c.lineWidth = 1.3;
  c.fillRect(-r, -r, r * 2, r * 2);
  c.strokeRect(-r, -r, r * 2, r * 2);
  c.restore();
}
export function ink(canvas, s) {
  const c = canvas.getContext('2d'),
    W = canvas.logicalWidth ?? canvas.width,
    H = canvas.logicalHeight ?? canvas.height,
    areas = (s.areas = []);
  s.hover37 = null;
  function hit(x, y, w, h, title, fn, contains) {
    if (fn) areas.push({ x, y, w, h, title, fn, contains });
  }
  function rect(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function txt(str, x, y, size = 14, color = light, align = 'left', max = W, serif = false) {
    c.font = `${serif ? 'bold' : '600'} ${size}px ${serif ? 'Georgia' : 'Segoe UI'},sans-serif`;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillStyle = '#0c0815';
    c.fillText(str, x, y + 1, max);
    c.fillStyle = color;
    c.fillText(str, x, y, max);
  }
  function plate(x, y, w, h, tone = 0) {
    if (w <= 0 || h <= 0) return;
    const dim = tone === 3, active = tone === 1;
    const colors = [
      ['#35283efc','#201729fc','#130e1cfc'], ['#764435','#502335','#301528'],
      ['#59416f','#39274d','#251931'], ['#2b2533fa','#201c29fa','#17131eee'],
    ][tone];
    const fill = c.createLinearGradient(0,y,0,y+h), rim = c.createLinearGradient(0,y,0,y+h);
    colors.forEach((v,i)=>fill.addColorStop(i/2,v));
    ['#ffe9b0','#ac7745','#705037','#d7ad69','#966139'].forEach((v,i)=>rim.addColorStop(i/4,v));
    c.save();
    const line = (d, stroke, weight, paint) => {
      c.beginPath(); c.roundRect(x+d,y+d,w-2*d,h-2*d,Math.max(1,Math.min(8,h*.2)-d*.6));
      if (paint) { c.fillStyle=paint; c.fill(); }
      c.strokeStyle=stroke; c.lineWidth=weight; c.stroke();
    };
    line(.75,dim?'#645667':rim,1.5,fill);
    if (Math.min(w,h)>10) line(3.2,dim?'#ffffff0d':active?'#e1ac64':'#bc946c77',.9);
    if (!dim && w>=32 && h>=24) {
      const r=Math.min(w>=90?3:2,h*.075);
      for (const dir of [-1,1]) {
        c.save(); c.translate(dir<0?x+w:x,y); c.scale(dir,1);
        for (const end of [0,h]) {
          c.save(); c.translate(0,end); c.scale(1,end?-1:1);
          c.beginPath(); c.moveTo(3,Math.min(h*.45,18));
          c.quadraticCurveTo(4,4,Math.min(w*.33,21),3);
          c.strokeStyle=active?'#ffde88':'#c99860'; c.lineWidth=1; c.stroke();
          c.restore();
        }
        if(h>60) { amethyst(c,5,5,r); amethyst(c,5,h-5,r); }
        else amethyst(c,4,h/2,r);
        c.restore();
      }
    }
    c.restore();
  }
  function button(x, y, w, h, name, fn, on = false, sz = 14) {
    const over = s.mx >= x && s.mx < x + w && s.my >= y && s.my < y + h;
    plate(x, y, w, h, !fn ? 3 : on ? 1 : over ? 2 : 0);
    txt(name, x + w / 2, y + h / 2, sz, !fn ? '#9895a1' : on ? gold : light, 'center', Math.max(1,w - 18));
    hit(x, y, w, h, name, fn);
  }
  function bar(x, y, w, t, color = mint) {
    rect(x, y, w, 5, '#0c0a13');
    rect(x + 1, y + 1, (w - 2) * Math.min(1, Math.max(0, t)), 3, color);
  }
  function sprite(id, x, y, w, h, cover = false) {
    let i = image(id);
    if (!i) return;
    if (cover && typeof id === 'number') {
      i=filtered(i,Math.max(w,h*i.width/i.height)*Math.abs(c.getTransform().a));
    }
    const d = Math.max(w / i.width, h / i.height);
    if (cover) c.drawImage(i, (i.width - w / d) / 2, (i.height - h / d) / 2, w / d, h / d, x, y, w, h);
    else c.drawImage(i, x, y, w, h);
  }
  // Thumbnails pass null. A detached preview passes the pointer in the
  // source hit's coordinates, since the pointer never touches the preview.
  function face(i, hero, x, y, w, motion) {
    const key = hero ? (leaders[i].art42??leaders[i].id) : i,
      card = hero ? (commanderCards[i]??=assembleCard(leaders[i].draft)) : speciesCard(i, s.g),
      h = w * 720 / 512;
    const moving = !s.reduce && motion !== null && w > 110;
    const clamp = a => Math.round(Math.max(-1,Math.min(1,a))*32)/32;
    const dx = moving ? clamp(motion?.dx ?? (2 * (s.mx - x)) / w - 1) : 0;
    const dy = moving ? clamp(motion?.dy ?? (2 * (s.my - y)) / h - 1) : 0;
    const pixels=w*Math.abs(c.getTransform().a), scale=pixels>512 ? 2 : 1;
    // Never evict/repaint a static hand card when its matching preview tilts.
    const id = moving ? 'preview' : hero ? `hero:${i}` : key;
    const stamp = [key, hero?leaders[i].instance:null, scale, dx, card.footer, card.stats.synergy].join(':');
    let it = frames.get(id);
    if (it?.stamp !== stamp) {
      const frame = it?.frame.width === 512*scale ? it.frame : surface(512*scale,720*scale);
      const ctx = frame.getContext('2d');
      ctx.setTransform(scale,0,0,scale,0,0);
      paintFace(ctx,card,dx,0);
      halves.delete(frame);
      frames.set(id, it={frame,stamp});
    }
    let img = image(key);
    if (moving && img && !['Common','Uncommon'].includes(card.tierLabel)) {
      const map = image('d'+key);
      if (map && (dx || dy)) {
        if (shift?.key !== key) shift={key,run:parallax(img,map)};
        img=shift.run(dx,dy);
      }
    }
    c.save();
    c.imageSmoothingEnabled=true;
    c.imageSmoothingQuality='low';
    // The painter cuts its transparent window at (23,116), 466 × 304.
    // One point of bleed under the rim prevents a fringe at fractional sizes.
    const k=w/512;
    if (img) c.drawImage(moving ? img : filtered(img,pixels*.914),x+22*k,y+115*k,468*k,306*k);
    else {
      c.fillStyle='#422635';c.fillRect(x+22*k,y+115*k,468*k,306*k);
      txt(hero?leaders[i].name:'◆',x+w/2,y+270*k,44*k,gold,'center',w*.85,true);
    }
    c.drawImage(moving ? it.frame : filtered(it.frame,pixels),x,y,w,h);
    c.restore();
  }
  return { W, H, c, hit, txt, plate, button, rect, bar, sprite, face };
}
