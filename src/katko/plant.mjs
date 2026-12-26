export const plans = {
  castle: ['Usvalinna', {}, 'Keskus, partiot ja työvuorot', 'v8'],
  dock: ['Kuormapiha', {}, 'Louhosten kuljetukset', 'dock'],
  smelt: ['Sulatto', { gold: 4 }, 'Malmi → harkot', 'smelt'],
  forge: ['Kidepaja', { ingots: 2 }, 'Harkot + sirpaleet → voimakide', 'forge'],
  grove: ['Yrttitarha', { gold: 3 }, 'Kasvata yrttejä', 'grove'],
  brew: ['Apteekki', { ingots: 2 }, 'Yrtit → hoitojuoma', 'brew'],
  cook: ['Keittiö', { gold: 4 }, 'Yrtit → eväs', 'cook'],
  rune: ['Riimutorni', { ingots: 3, crystal: 1 }, 'Tasainen torjunta', 'rune'],
  flame: ['Liekkitorni', { ingots: 3, crystal: 1 }, 'Murtajia vastaan', 'flame'],
  frost: ['Huurretorni', { ingots: 3, crystal: 1 }, 'Parvia vastaan', 'frost']
};
// Individual terrain sockets, registered to the cliff, river and moor. No rows or tiers.
export const plots=[[277,448],[356,357],[670,349],[570,451],[151,363],[198,294],[805,366],[424,447],[756,275],[595,263],[344,266],[731,445]].map(([x,y])=>({x:x/9.6,y:y/5.4}));
export const keepName45 = level => level===1 ? 'Kyläkeskus' : level===2 ? 'Paalulinnake' : 'Usvalinna';
export const prefer = { castle: 5, dock: 4, smelt: 0, forge: 1, grove: 2, cook: 3, brew: 6, rune: 8, flame: 9, frost: 10 };
// Capital districts: the two former spare slots now belong to housing and the market.
export const prefer40={...prefer,frost:7};
export const plotCount40=g=>g.realm40?Object.keys(plans).length:plots.length;
export const keepers = { ore: 'smelt', ingots: 'forge', shards: 'forge', herb: 'brew' };
export const floorLevels = [0, 6, 12, 30];
export const lacking = (g, cost) => Object.keys(cost).find((j) => g.stock[j] - cost[j] < (g.keep[j] || 0));
export const built = (g, k) => Object.hasOwn(g.plots, k) && lvl(g, k) > 0;
export function progress(g, j) {
  return Math.min(1, Math.max(0, (g.last - j.start) / (j.end - j.start)));
}
export const flow = { dock: 'castle', grove: 'castle', smelt: 'dock', forge: 'smelt', cook: 'grove', brew: 'grove' };
export const prereq = { dock: 'castle', grove: 'castle', smelt: 'dock', forge: 'smelt', brew: 'grove', cook: 'grove', frost: 'castle', rune: 'castle', flame: 'castle' };
export const lvl = (g, k) => g.towers[k] ?? g.level[k] ?? 0;
export const activeSite = (g, k) => g.construction.find((o) => o.k === k);
export function complete(g, time) {
  g.construction = g.construction.filter((j) => {
    if (j.end > time) return true;
    if(j.k==='walls'){g.walls=j.to;return false;}
    if (Object.hasOwn(g.towers, j.k)) g.towers[j.k] = j.to;
    else {
      g.level[j.k] = j.to;
      if (j.k !== 'castle' && j.to === 1) g.on[j.k] = true;
    }
    return false;
  });
}