import { campaignCards, hero43 } from './force35.mjs';

// Weekly recruits are bodies, not additional album copies.
export const eligible43=(g,i)=>g.strategy46 ? g.bag[i]>0 : g.ready[i]<g.bag[i];
function deployed(g, h) {
  return h.army.some(i => h.troops42?.[i] > 0 && h.troops42[i] <= g.ready?.[i] && eligible43(g,i));
}
// Idle waves belong to the gate, never to the expedition or reserve.
export function guarded43(g) {
  const post = g.posts42?.find(p => p.guard === g.gate && g.owners[p.id] === 'player');
  return !!post && !!hero43(g, post.guard) && deployed(g, post);
}

// Check both after orders and before offline production. A hunt that cannot
// depart returns its entire provision; one recalled later returns unused potions.
export function checkIdle43(g, k) {
  if (!g.recruit43) return;
  if (g.beacon && !guarded43(g)) {
    g.beacon = false;
    g.notice = 'Merkkituli sammui. Siirrä puolustajia Linna-riville.';
  }
  if (g.trip && ![g,...g.wings,...g.posts42].some(h => deployed(g,h))) {
    const potions = g.trip.bag;
    g.stock.potion += potions;
    if (k === 'expedition') {
      g.stock.food++;
      g.report.used.food--;
      g.report.used.potion -= potions;
    } else if (potions) g.report.made.potion = (g.report.made.potion ?? 0) + potions;
    g.trip = null;
    g.notice = 'Partio jäi kotiin. Siirrä ensin joukko reservistä riville.';
  }
}

export const SPEAR43 = 24;
// Collection ownership is permanent. Top up, don't farm three more on every
// rollover. Keep the actual receipt even after later pack openings.
export function copies43(g) {
  if (!g?.recruit43) return 0;
  return g.chronicle.spears43 ?? Math.max(0, 3 - g.bag[SPEAR43]);
}

// Factory only: never migrate an existing book or erase a demo on load.
// On rollover the host restores the permanent collection and packs first.
export function begin43(g, renewed = false) {
  if (g.demoOffset != null || g.recruit43 || g.chronicle?.path !== 43 || g.chronicle.next) return g;
  // A new season retains the account revision even with a pristine book.
  if ((g.rev && !renewed) || g.terms42.started !== g.last || Object.keys(g.chronicle.done).length) return g;
  g.recruit43 = true;
  if (!renewed) {
    g.bag = campaignCards.map(() => 0);
    g.packs = g.soldierPacks = 0;
  }
  g.ready = campaignCards.map(() => 0);
  g.drills = [];
  for (const h of [g, ...g.posts42, ...g.wings]) {
    h.army = [];
    h.troops42 = {};
    h.runes = {};
  }
  g.chronicle.deployed = {};
  return g;
}
