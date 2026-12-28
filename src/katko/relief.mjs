import {unflag51} from './horse51.mjs';
import {sheets64} from './portrait63.mjs';
// Local DA3 disparity + tangent normals + cavity/roughness/metallic. Bounded sprite cache, independent of world size.
export const art = {}, mapRides = {},
  dim = (v, a, b) => Math.max(a, Math.min(v, b));
const props='Cog Truss Deck Shards Ore Ingots Winch Herb Pier Slats Rail Beam'.split(' ').map(k=>'mill'+k);
const regions=['elf','iron'].flatMap(r=>[r+'Trades',...['','n','o','glow','soft','wind'].map(t=>t+r+'Court')]);
const keys = [
  ...regions,
  ...props,'court','zcourt','lantern','horizon','windMask','highSky','raw','soft','crew',
  'sara',
  'rauta',
  'sumu',
  ...['elf', 'iron'].flatMap((k) => Array.from({ length: 9 }, (_, i) => k + i)),
  ...'castle dock grove smelt forge brew cook frost flame rune'.split(' ').flatMap((k) => Array.from({ length: 6 }, (_, i) => k + (i + 1))),
  ...Array.from({ length: 16 }, (_, i) => 'land' + i),
  ...Array.from({ length: 16 }, (_, i) => 'v' + i)
];
const needed = keys
    .flatMap((k) => ([ ...regions,'zcourt','lantern','horizon','windMask','highSky','raw','soft','crew','sara','rauta','sumu','millMoon','millTruss','millDeck','millPier','millSlats','millRail','millBeam'].includes(k) ? [k] : [k, 'd' + k, 'n' + k, 'o' + k]))
    .concat(['boat0','boat1','boat2'],[0,1,2].flatMap(h=>Array.from({length:8},(_,i)=>`ride${h}_${i}`)),[0,1,2,3].flatMap(i=>['soil'+i+'base','soil'+i+'norm']))
    // New network worlds cannot switch to the archived parallax editor.
    // Do not block the town on hundreds of unused material maps.
    .filter(k=>!globalThis.document?.querySelector?.('meta[name=katko43]') || /^(mill|court$|ironCourt$|crew$|[no]?land\d+|[no]?v\d+|boat|ride|soil)/.test(k))
;
const mountSheets=['scouts64','saddles64','stirrups65'];
for(const name of mountSheets)if(ART[name])needed.push(name);
let assetCursor=0;
async function decodeNext(){
 while(assetCursor<needed.length){
  const key=needed[assetCursor++],im=art[key]=new Image();
  im.src=ART[key];
  try {await im.decode()} catch(error){throw new Error('Kuva ei auennut: '+key,{cause:error})}
  if(mountSheets.includes(key))sheets64[key]=im;
  if(key.startsWith('ride'))mapRides[key]=unflag51(im,Number(key.at(-1)));
 }
}
export const ready=Promise.all(Array.from({length:12},decodeNext));
export function surface(w, h) {
  let c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
const mats = new Map(),
  lin = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2);
export let relief = true;
export function toggleRelief() {
  relief = !relief;
}
function prepare(id, scale) {
  const src = art[id],
    w = Math.round((scale * src.width) / Math.max(src.width, src.height)),
    h = Math.round((scale * src.height) / Math.max(src.width, src.height));
  let cv = surface(w, h),
    ctx = cv.getContext('2d', { willReadFrequently: true });
  function sample(k) {
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(art[k], 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h).data;
  }
  return { w, h, cv, ctx, pix: ctx.createImageData(w, h), base: sample(id), d: sample('d' + id), n: sample('n' + id), o: sample('o' + id) };
}
export function reliefImage(id, x = 0, y = 0, light = 0.5, scale = 112) {
  if (!relief) return art[id];
  const key = id + ':' + scale;
  if (!mats.has(key)) mats.set(key, prepare(id, scale));
  const m = mats.get(key),
    { w, h, cv, ctx, pix, base, d, n, o } = m;
  const frame = [x, y, light].map((v) => Math.round(v * 32)).join();
  if (frame === m.last) return cv;
  m.last = frame;
  let lx = x * 0.8 - 0.38,
    ly = 0.52 - y * 0.55,
    lz = 0.68,
    L = Math.hypot(lx, ly, lz);
  lx /= L;
  ly /= L;
  lz /= L;
  let half = 1 / Math.sqrt(2 + 2 * lz);
  const dst = pix.data;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      let off = (j * w + i) * 4;
      if (base[off + 3] < 45) {
        dst[off + 3] = 0;
        continue;
      }
      const z = (d[off] / 255 - 0.48) * dim(((h - j) * 6) / h, 0, 1) * scale * 0.068;
      const a = dim(Math.round(i - z * x), 0, w - 1),
        b = dim(Math.round(j - z * y), 0, h - 1);
      let k = (b * w + a) * 4;
      if (base[k + 3] < 128) k = off;
      const nx = n[k] / 127.5 - 1,
        ny = n[k + 1] / 127.5 - 1,
        nz = Math.max(0.08, n[k + 2] / 127.5 - 1);
      const nl = dim(nx * lx + ny * ly + nz * lz, 0, 1),
        nh = dim((nl + nz) * half, 0, 1),
        metal = o[k + 2] / 255,
        rough = Math.max(0.32, o[k + 1] / 255),
        r = rough ** 4;
      const D = r / (Math.PI * (1 + (r - 1) * nh * nh) ** 2),
        v = (rough + 1) ** 2 / 8,
        vis = 1 / (4 * (nl * (1 - v) + v) * (nz * (1 - v) + v));
      const ao = 0.48 + (0.52 * o[k]) / 255,
        ambient = (0.57 - 0.14 * metal) * ao,
        direct = (1 - metal * 0.48) * nl * (0.53 + 0.25 * light),
        spec = Math.min(0.68, D * vis * nl * 0.34);
      for (let c = 0; c < 3; c++) {
        let color = lin[base[k + c]],
          F = 0.04 * (1 - metal) + color * metal;
        let intensity = ambient * color * (0.89 + 0.125 * c) + (direct * color + spec * F) * (1.12 - 0.13 * c);
        dst[off + c] = Math.sqrt(Math.min(1, intensity)) * 255;
      }
      dst[off + 3] = base[off + 3];
    }
  ctx.putImageData(pix, 0, 0);
  return cv;
}
export function stamp(c, img, x, y, size, stage = 1) {
  let s = size / Math.max(img.height, img.width),
    w = Math.ceil(img.width * s),
    h = Math.ceil(img.height * s),
    l = Math.round(x - w * 0.5),
    t = Math.round(y - h);
  if (stage < 1) {
    const visible = Math.max(1, Math.floor(h * stage));
    c.drawImage(img, 0, ((h - visible) / h) * img.height, img.width, (img.height * visible) / h, l, t + h - visible, w, visible);
  } else c.drawImage(img, l, t, w, h);
}
export function halo(c, x, y, r, color) {
  let f = c.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, color);
  f.addColorStop(1, '#00000000');
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = f;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
  c.restore();
}
export function label(c, s, x, y, n, color = '#fff0c8') {
  c.font = `bold ${n}px Georgia`;
  c.textAlign = 'center';
  c.lineJoin = 'round';
  c.lineWidth = 3;
  c.strokeStyle = '#090b12ed';
  c.strokeText(s, x, y);
  c.fillStyle = color;
  c.fillText(s, x, y);
}