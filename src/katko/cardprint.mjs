import { paintFace, assembleCard, tiers } from './pirstale.mjs';
import { cards, leaders, runes } from './combat.mjs';
export const commanderCards = leaders.map((h) => assembleCard(h.draft));
export function speciesCard(i, g) {
  const b = cards[i],
    tier = tiers.find((t) => t.label === b.tier),
    r = runes[g.runes[i]];
  return {
    tierId: tier.id,
    tierLabel: tier.label,
    tint: tier.color,
    grade: ['legendary', 'unique'].includes(tier.id) ? tier.id : 'regular',
    name: b.name,
    series: b.series.toUpperCase(),
    serial: cards.slice(0,i+1).filter(x=>x.series===b.series).length,
    total: cards.filter(x=>x.series===b.series).length,
    stats: {
      role: b.class,
      synergy: r ? `${r.name} · ${r.text}` : 'Petoriimu · ' + (g.army.includes(i) ? 'Paikka vapaa' : 'Reservissä')
    },
    element: { label: b.element },
    condition: { hp: b.hp, maximum: b.hp, uses: 1, maxUses: 1, infinite: true },
    slotColors: [r?.color ?? null],
    maxGearSlots: 0,
    hasUltimate: true,
    ultimateName: b.skill,
    ultimateSummary: b.brief,
    lore: b.lore,
    footer: `OMIA ${g.bag[i]}   ·   JOUKKORAJA ${b.cap}`,
    species: [
      ['HYÖKK.', b.atk],
      ['LIIKE', b.step + (r?.move || 0)],
      ['KANT.', b.range],
      ['KILPI', r?.shield || 0],
      ['PAR.', b.ops.find((op) => op[0] === 'heal')?.[1] || 0]
    ].map(([k, v]) => [k, String(v), 0, ''])
  };
}
export function face(i, drop = false, hero = false) {
  const c = hero ? commanderCards[i] : cards[i],
    key = hero ? leaders[i].id : i;
  return `<article class="beast ${hero ? c.tierLabel : c.tier} ${drop ? 'drop' : ''}" data-id="${key}"><div class="art"><img src="${ART[key]}" alt="${c.name}"></div><canvas class="printed-frame" width="512" height="720"></canvas><span class="sr">${c.name}. ${c.lore}</span></article>`;
}
export function ink(el, g) {
  const key = el.dataset.id,
    isHero = isNaN(+key),
    card = isHero ? commanderCards[leaders.findIndex((c) => c.id === key)] : speciesCard(+key, g);
  const ctx = el.querySelector('.printed-frame').getContext('2d');
  const paint = (x) => paintFace(ctx, card, x, 0);
  paint(0);
  el.addEventListener('pointermove', (e) => {
    const b = el.getBoundingClientRect();
    paint((2 * (e.clientX - b.x)) / b.width - 1);
  });
  el.addEventListener('pointerleave', () => paint(0));
  return card;
}