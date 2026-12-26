import rules from './terms42.json' with {type:'json'};

// A home post has a dedicated guard. A travelling Hero, a mine, an extra
// castle and practice battles never receive the introductory siege curve.
export function gateWave44(g,alert){
  if(!g.recruit43 || !g.terms42 || !alert || alert.hero!=null || alert.at!==g.home ||
    g.level.castle>rules.villageDefense.untilTier || g.posts42.length!==1)return null;
  return rules.villageDefense.waves[g.terms42.gateWaves??0]??null;
}
