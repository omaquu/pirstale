import {cover49} from './siege39.mjs';
import { keepName45 } from './plant.mjs';
import { hash, yield39 } from './land.mjs';

// One source for the town, the map, the assault prompt and the battle snapshot.
// A captured fort keeps its native architecture rather than copying the capital.
export function fort39(g, p) {
  const home = p.kind === 'castle';
  const level = (!home && g.strongholds43?.[p.id]) || Math.min(
    5,
    Math.max(1, home ? g.level?.castle || 1 : 1 + (p.danger || 0) + Math.floor(hash(p.x, p.y, g.seed ^ 293) * 2)),
  );
  const people = home ? g.people || 'vale' : ['vale', 'elf', 'iron'][Math.floor(hash(p.x, p.y, g.seed ^ 31) * 3)];
  const walls = home ? g.walls || 0 : Math.max(1, Math.min(3, level - 1));
  const jobs = home ? (g.construction || []).filter((job) => job.k === 'castle' || job.k === 'walls') : [];
  const work=!home&&g.posts42?.find(t=>t.id===p.id)?.work43;
  if(work)jobs.push(work);
  const job = jobs.find((j) => j.k === 'castle') ?? jobs[0];
  const fraction = (j) => Math.min(1, Math.max(0, (g.last - j.start) / Math.max(1, j.end - j.start)));
  return {
    level,
    people,
    walls,
    progress: job ? fraction(job) : 1,
    building: job?.k ?? null,
    jobs: jobs.map((j) => ({ key: j.k, to: j.to, progress: fraction(j) })),
  };
}
export const wallLevels39 = [
  { name: 'Paalumuuri', minutes: 120, cost: { ore: 6, ingots: 2 } },
  { name: 'Kivimuuri', minutes: 360, cost: { ore: 18, ingots: 6, shards: 4 } },
  { name: 'Tornimuuri', minutes: 720, cost: { ore: 30, ingots: 12, crystal: 3 } },
];
export function wallSummary49(g){
  const n=g.walls??0;
  return `${wallLevels39[n-1]?.name??'Ei muuria'} · +${cover49(n)} kilpeä / ryhmä · Torjunta +${2*n}`;
}
export function wallPlan39(g) {
  const level = g.walls ?? 0,
    next = wallLevels39[level];
  const job = g.construction.find((j) => j.k === 'walls');
  const reason = job
    ? 'Rakenteilla'
    : !next
      ? 'Ylin taso'
      : g.owners?.[g.home] !== 'player'
        ? 'Valtaa kotilinna takaisin'
        : !(g.level.castle > level)
          ? `Vaatii linnan T${level + 1}`
          : Object.entries(next.cost).some(([k, n]) => (g.stock[k] ?? 0) < n)
            ? 'Ei tarpeeksi tarvikkeita'
            : '';
  return { level, job, next, reason };
}
export function siteLabel39(g, p) {
  if (!p) return '';
  if (p.kind === 'fort' || p.kind === 'castle') return fortLabel39(g, p);
  const flow = yield39(p.kind);
  if (!flow) return '';
  const kind = { cave: 'Luola', ore: 'Rautakaivos', shards: 'Kidelouhos' }[p.kind];
  const goods = { crystal: 'voimakide', shards: 'sirpaletta', ore: 'malmia' }[flow.key];
  return `${kind} · +${flow.amount} ${goods} / ${flow.period === 60 ? 'min' : flow.period + ' s'}`;
}
export function fortLabel39(g, p) {
  const f = fort39(g, p);
  return (
    `${f.level<=2?keepName45(f.level):'Linna'} T${f.level}/5 · Muuri ${f.walls}/3` +
    f.jobs.map((j) => ` · ${j.key === 'castle' ? 'Linna' : 'Muuri'} ${Math.floor(j.progress * 100)} %`).join('')
  );
}