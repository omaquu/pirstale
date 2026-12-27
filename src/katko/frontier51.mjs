import {MAP39,MAP51,startSites} from './land.mjs';
import {initRivals} from './rival35.mjs';

// Fresh strategy worlds only. A voluntary restart can already have a nonzero
// revision and a command history; neither belongs to the new geography.
export function frontier51(g){
  if(!g.strategy46 || !g.realm42 || g.demoOffset!=null || g.seed>=MAP51 || g.day!==1 || g.battle || g.treasures.length || g.cleared.length || g.mines.length)return g;
  g.seed+=MAP51-MAP39;
  const processed=g.processed;
  delete g.owners;
  initRivals(g,startSites(g.seed));
  g.processed=processed;
  return g;
}
