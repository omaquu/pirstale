import { items } from './data.mjs';
import { can } from './idle.mjs';
export const $ = (key) => document.getElementById(key),
  img = (id, c = '') => `<img class="${c}" alt="" src="${ART[id]}">`;
export const tag = (k, a, b) =>
  `data-key="${[k, a, b]
    .filter((v) => v !== undefined)
    .map(String)
    .join(':')}"`;
export const btn = (k, label, a, b, style = '', off = false) => `<button ${tag(k, a, b)} class="${style}" ${off ? 'disabled' : ''}>${label}</button>`;
const plural = {
  ore: 'malmia',
  ingots: 'harkkoa',
  herb: 'yrttiä',
  potion: 'juomaa',
  food: 'evästä',
  crystal: 'voimakidettä',
  shards: 'sirpaletta',
  gold: 'kuparia',
  seal: 'sinettiä'
};
export const cash = (o) =>
  Object.entries(o)
    .filter(([k, v]) => v)
    .map(([k, v]) => `${v} ${v === 1 ? items[k].toLowerCase() : plural[k]}`)
    .join(' · ') || '—';
export const spend = (g, k, a, label, c) => btn(k, `${label}<small>${cash(c)}</small>`, a, undefined, 'price', !can(g, c));
export const bar = (n, max) => `<i class="bar"><i style="width:${100 * Math.min(1, n / max)}%"></i></i>`;
export const row = (t, d, x = '') => `<div class="row"><div><strong>${t}</strong><small>${d}</small></div>${x}</div>`;
export const title = (t, s) => `<div class="hed"><em>${s}</em><h2>${t}</h2></div>`;
export const list = (obj, fn) =>
  Object.entries(obj)
    .map(([k, v], i) => fn(k, v, i))
    .join('');
export const fmt = (n) => Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
