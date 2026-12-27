// Strategy costs are in Kätkö copper, ore, power crystals and provisions.
// Keep the other inventory slots for workshops, care, rune recipes and loot.
export function startStock46(g) {
  Object.assign(g.stock, {gold:300, ore:60, crystal:8, food:120});
}

const keepDays = [0,0,2,8,18,32];
export const keepHours46 = to => 24 * keepDays[to];
const keepPrices = [null, null,
  {gold:150, ore:30, crystal:3, food:36},
  {gold:420, ore:120, crystal:10, food:100},
  {gold:1620, ore:570, crystal:35, food:390},
  {gold:4700, ore:1450, crystal:90, food:960},
];
export const keepPrice46 = to => ({...keepPrices[to]});
// The basic village works even without a mine, market order or second castle.
// Copper, ore and provisions are hourly. Crystals are paid every six hours.
export function income46(g, level=g.level.castle) {
  return {gold:3*(level+1), ore:level+1, food:level+1, crystal:level};
}
// Workshops keep their original first build times. Upgrades require increasingly
// long shifts, independent of the keep and of the separate recruitment wings.
const foundation = {
  dock:  {gold:24, ore:4, food:6},
  grove: {gold:18, ore:4, food:6},
  smelt: {gold:36, ore:8, food:8},
  cook:  {gold:28, ore:6, food:6},
  brew:  {gold:46, ore:10, crystal:1, food:10},
  forge: {gold:60, ore:14, crystal:1, food:12},
  rune:  {gold:80, ore:16, crystal:2, food:12},
  flame: {gold:96, ore:20, crystal:2, food:16},
  frost: {gold:112, ore:24, crystal:3, food:18},
};
export function buildingCost46(key,to) {
  if (key==='castle') return keepPrice46(to);
  const base=foundation[key], factor=[0,1,2,4,8,16][to];
  if (!factor) return {};
  const price={gold:base.gold*factor, ore:base.ore*factor, food:base.food*factor};
  const crystals=(base.crystal||0)*to + [0,0,1,3,7,15][to];
  if (crystals) price.crystal=crystals;
  return price;
}
// Only automatic sources stop at these limits. Never truncate a migrated
// balance, manual pickup, trade or reward. A mine can queue one day's haul.
export const stockLimits46 = {
  gold:24000, ore:12000, food:12000, crystal:1440,
  shards:2400, ingots:2400, herb:2400, potion:2400,
};
export const cargoLimit46 = 288;
export const space46 = (g,key) => Math.max(0,stockLimits46[key]-g.stock[key]);
export function available46(g,goods) {
  const out={};
  for(const [key,n] of Object.entries(goods)) {
    const count=Math.min(n,space46(g,key));
    if(count)out[key]=count;
  }
  return out;
}
