import {panel53} from './layout53.mjs';
import { items } from './data.mjs';
import { amethyst as stone, image, light, gold, mint, mute } from './ink35.mjs';
const resourceIds = Object.keys(items);
const signs = {
  sword: 'M4 20L19 5L21 3L20 8L7 21M3 13L11 21M4 4L20 20M4 4L9 6L18 15M13 21L21 13',
  castle: 'M3 20V6H6V9H9V5H10L12 2L15 5V9H18V6H21V20H15V16Q12 11 9 16V20ZM9 11H15M5 5V3M19 5V3',
  compass: 'M12 1V5M1 12H5M19 12H23M12 19V23M20 12A8 8 0 1 1 4 12A8 8 0 1 1 20 12M16 7L13 13L8 17L11 11Z',
  shield: 'M12 2L21 5L20 12Q18 19 12 22Q5 18 4 12L3 5ZM12 5V18M7 8H17',
  hero: 'M6 12L7 7L10 4H15L18 8V13L15 15L15 18L21 21H3L9 18L9 15ZM7 10L17 9M9 10V13M12 10V15M15 10V13M12 4Q13 1 21 3',
  cards: 'M6 18L3 5L13 3L14 5M8 6L19 5L21 20L10 21ZM14 10L17 13L15 17L12 14Z',
  mine: 'M3 21L16 4M8 4Q19 3 21 15M4 18H9M13 10L21 21M4 9L10 3',
  log: 'M5 5Q5 2 3 3Q1 3 2 7H5M3 3H17Q21 3 19 16H8Q9 21 6 21H16Q19 21 19 17M5 5V19Q5 21 7 21M9 7H16M9 10H16M9 13H14',
  gear: 'M10 2H14L15 5L18 4L21 7L19 10L22 11V14L19 15L20 18L17 21L14 19L13 22H10L9 19L6 20L3 17L5 14L2 13V10L5 9L4 6L7 3L10 5ZM16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12',
  scale: 'M12 3V20M6 21H18M3 7L21 5M4 7L1 15H8L4 7M16 13L19 6L22 13ZM1 15Q4 19 8 15M16 13Q19 17 22 13',
  time: 'M5 3H19M5 21H19M7 4C7 12 16 13 17 20M17 4C16 12 7 13 7 20M9 7H15M9 18H15',
  crate: 'M3 7L12 3L21 7L12 11ZM3 7V17L12 21L21 17V7M12 11V21M8 5L16 9V13M6 12L9 16M6 16L9 13',
  forge: 'M3 8H20V11Q14 12 14 17L19 20H6L10 17Q10 14 7 13ZM13 3L14 6L17 4M5 3L9 6',
};
const vectors = new Map();
export function icon(c, key, x, y, d, color = '#f5cb79') {
  if (!signs[key]) return;
  if (!vectors.has(key)) vectors.set(key, new Path2D(signs[key]));
  c.save();
  c.translate(x - d / 2, y - d / 2);
  c.scale(d / 24, d / 24);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.lineWidth = 1.75;
  c.strokeStyle = '#120b1d';
  c.translate(0, 1.3);
  c.stroke(vectors.get(key));
  c.translate(0, -1.3);
  c.strokeStyle = color;
  c.stroke(vectors.get(key));
  c.restore();
}
export function resource(c, key, x, y, d) {
  const a = image('resources36'),
    j = resourceIds.indexOf(key);
  if (!a || j < 0) return;
  c.drawImage(a, (j % 3) * 144, Math.floor(j / 3) * 144, 144, 144, x - d / 2, y - d / 2, d, d);
}
export function bevel(c, x, y, w, h, bright = false) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  ['#ffeab1', '#9a6f42', '#60402d', '#c69b58', '#f7db97'].forEach((a, i) => g.addColorStop(i / 4, a));
  c.save();
  c.lineWidth = 1.4;
  c.strokeStyle = g;
  c.strokeRect(x + 0.7, y + 0.7, w - 1.4, h - 1.4);
  c.lineWidth = 1;
  c.strokeStyle = bright ? '#ffd88c' : '#745642';
  c.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7);
  c.restore();
}
export { stone };
export function rule(c, x, y, w) {
  if (w < 12) return;
  c.save();
  const g = c.createLinearGradient(x, y, x + w, y);
  g.addColorStop(0, '#b9934f00');
  g.addColorStop(0.5, '#dfba78');
  g.addColorStop(1, '#b9934f00');
  c.fillStyle = g;
  c.fillRect(x, y, w, 1);
  stone(c, x + w / 2, y, 2.4);
  c.restore();
}
export function frame(u, x, y, w, h) {
  const { c, plate } = u;
  c.save();
  // Shadow the silhouette once, not every glyph, border and jewel in plate().
  for (let spread = 12; spread >= 0; spread -= 2) {
    c.fillStyle = `rgba(8,5,20,${.025 + .011 * (12 - spread)})`;
    c.beginPath();
    c.roundRect(x - spread, y + 5 - spread, w + 2 * spread, h + 2 * spread, 8 + spread);
    c.fill();
  }
  c.restore();
  plate(x, y, w, h);
  bevel(c, x, y, w, h);
  for (const X of [x + 6, x + w - 6])
    for (const Y of [y + 6, y + h - 6]) {
      c.save();
      c.translate(X, Y);
      c.scale(X < x + w / 2 ? 1 : -1, Y < y + h / 2 ? 1 : -1);
      c.beginPath();
      c.moveTo(0, 25);
      c.quadraticCurveTo(2, 2, 25, 0);
      c.bezierCurveTo(9, 8, 7, 9, 0, 25);
      c.strokeStyle = '#b9925a';
      c.lineWidth = 1;
      c.stroke();
      c.restore();
      stone(c, X, Y, 3.8);
    }
}
// The strategy rail and its floating toolbar use the same walnut and brass.
export function walnut46(c,x,y,w,h) {
  const grain=image('fort42walnut');
  c.save();c.translate(x,y);
  c.fillStyle='#522421';c.fillRect(0,0,w,h);
  if(grain){
    const high=h>w;
    c.save();
    if(high){c.translate(w,0);c.rotate(Math.PI/2)}
    const a=high?h:w,b=high?w:h;
    c.drawImage(grain,0,0,grain.width,Math.min(grain.height,grain.width*b/a),0,0,a,b);
    c.restore();
  }
  const shade=c.createLinearGradient(0,0,h>w?w:0,h>w?0:h);
  for(const [t,col] of [[0,'#140508ef'],[.12,'#41081594'],[.42,'#670e1d72'],[.86,'#320912aa'],[1,'#0e0606ef']])shade.addColorStop(t,col);
  c.fillStyle=shade;c.fillRect(0,0,w,h);
  bevel(c,0,0,w,h);
  const frame=image('table42'),d=Math.min(h>w?38:15,h*.32,w*.19);
  if(frame)for(const i of [0,1])for(const j of [0,1]){
    c.save();c.translate(i*w,j*h);c.scale(i?-1:1,j?-1:1);
    c.beginPath();c.moveTo(0,0);c.lineTo(d,0);c.lineTo(d,d*.24);
    c.quadraticCurveTo(d*.31,d*.28,d*.24,d);c.lineTo(0,d);c.clip();
    c.drawImage(frame,0,0,116,116,0,0,d,d);c.restore();
  }
  c.restore();
}
function strip46(s,u,W) {
  const {c,txt,hit,H}=u;
  const edge=W<650?4:10,h=H<510?40:W<700?46:54;
  const barW=Math.min(490,W-edge*2),barX=edge,navY=edge;
  panel53(s,u,'stocks','Varasto',{x:barX,y:edge,w:barW,h},()=>{
    walnut46(c,barX,edge,barW,h);
    hit(barX,edge,barW,h,'Varasto',()=>s.open('report'));
    const keys=['gold','ore','crystal','food'],step=(barW-12)/keys.length;
    for(const [i,key] of keys.entries()){
      const x=barX+6+i*step, mid=x+step/2,compact=step<68,number=s.g.stock[key];
      const d=Math.min(h*(compact?.52:.76),step*.46),tx=mid+(compact?0:d*.45);
      const hot=s.mx>=x && s.mx<x+step && s.my>=edge && s.my<edge+h;
      if(hot)s.tip=items[key]+' · '+number;
      if(i)u.rect(Math.floor(x),edge+10,1,h-20,'#ffc07555');
      resource(c,key,compact?mid:x+3+d/2,edge+h*(compact?.33:.5),hot?d*1.08:d);
      if(!compact)txt(items[key],tx,edge+h*.32,12,gold,'center',step-d-6);
      txt(number,tx,edge+h*(compact?.74:.67),compact?13:17,light,'center',step-(compact?0:d)-6,true);
      hit(x,edge,step,h,'Tietoa · '+items[key],()=>{s.exchange40=null;s.open('resources42',key)});
    }
  });
  return navY+h+6;
}
export function strip(s, u, width, border=u.plate) {
  const { c, txt, plate, hit } = u;
  const H = u.H,
    W = width,
    fit = W < 1090,
    narrow = W < 575,
    icons = W >= 730,
    short = H < 510;
  const edge = W < 650 ? 5 : 13,
    gap = 8;
  const actions = [
    ['compass', 'Retkikartta', s.swap],
    ['castle', 'Kaupunki', s.swap],
    ['hero', 'Sankarit', () => s.open('heroes')],
    ['cards', 'Kortit', () => s.open('cards')],
    [s.map ? 'time' : 'crate', s.map ? 'Kohteet' : 'Tuotanto', () => s.open(s.map ? 'places' : 'production')],
    ['gear', 'Valikko', () => s.open('realm')],
  ];
  if(s.map && s.g.strategy46)return strip46(s,u,W);
  const start = edge,
    navY = fit ? (short ? 41 : 55) : 12,
    unit = Math.min(W < 650 ? (W - edge * 2) / actions.length : W * 0.065, 84),
    navH = short ? 38 : fit ? 48 : 60,
    navW = unit * actions.length,
    barX = fit ? edge : start + navW + gap,
    barY = fit ? 6 : 14,
    barH = short ? 32 : fit ? 44 : 54,
    barW = Math.min(W - barX - edge, 840),
    dx = (barW - 8) / 9;
  border(start, navY, navW, navH);
  hit(start, navY, navW, navH, '', () => {});
  actions.forEach(([symbol, title, fn], i) => {
    const x = start + i * unit,
      selected = (i === 0 && s.map) || (i === 1 && !s.map),
      over = s.mx > x && s.mx < x + unit && s.my > navY && s.my < navY + navH;
    if (selected || over) plate(x + 3, navY + 3, unit - 6, navH - 6, 2);
    const d = Math.min(23, navH * 0.4);
    icon(c, symbol, x + unit / 2, navY + navH * 0.34, d, selected ? '#fff0bd' : '#f1c774');
    txt(
      title,
      x + unit / 2,
      navY + navH * 0.76,
      short ? 10 : fit ? 12 : 13,
      selected ? '#fff6dc' : '#d7cce3',
      'center',
      unit - 6,
    );
    if (!selected) hit(x, navY, unit, navH, title, i === 5 ? () => s.open('realm') : fn);
    else hit(x, navY, unit, navH, title, () => (s.map ? s.center() : (s.pan = 0)));
  });
  border(barX, barY, barW, barH);
  hit(barX, barY, barW, barH, 'Varasto', () => s.open('report'));
  resourceIds.forEach((key, i) => {
    const x = barX + 4 + dx * i,
      mid = x + dx / 2,
      wide = dx >= 62;
    if (i) u.rect(Math.floor(x), barY + 9, 1, barH - 18, '#d9b27128');
    const num = s.g.stock[key];
    const wideIcon = wide ? Math.min(32, dx * 0.42) : Math.min(24, barH * 0.5);
    resource(c, key, wide ? x + wideIcon / 2 + 3 : mid, barY + barH * (wide ? 0.52 : 0.32), wideIcon);
    if (wide)
      txt(items[key], mid + wideIcon * 0.44, barY + barH * 0.32, 11, '#dbccbd', 'center', dx - wideIcon - 4);
    txt(
      num,
      mid + (wide ? wideIcon * 0.44 : 0),
      barY + barH * (wide ? 0.68 : 0.75),
      wide ? 15 : short ? 10 : 12,
      light,
      'center',
      wide ? dx - wideIcon - 5 : dx - 4,
    );
    if (s.my > barY && s.my < barY + barH && s.mx > x && s.mx < x + dx) s.tip = `${items[key]}  ·  ${num}`;
  });
  return navY + navH + 7;
}