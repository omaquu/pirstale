import {W} from './rules.mjs';

// A one-time shield per defending stack, added after terrain and before oaths.
export const wallShield39=walls=>5*walls;
export const cover49=level=>[0,5,15,30][level]??0;
export const gate39=defender=>3*W+(defender?7:3);

// Both standard formations start a stack on the gate. On the left the seventh
// slot (34) would also seal the only lane to 35 between the ranks at 24/46.
const reserveCells=[{36:13,34:57},{40:41}];
export const siegeCell39=(defender,cell)=>reserveCells[defender][cell]??cell;
export function deploySiege39(b,strategy=false,catapult=false){
  if(!b.siege)return;
  const {defender,walls}=b.siege;
  b.blocks=[];
  if(!walls)return;
  const column=gate39(defender)%W;
  b.blocks=[0,1,2,4,5,6].map(row=>row*W+column);
  if(strategy){
    const engines=defender===1?Number(catapult):0;
    if(engines){
      b.siege.breach=W+column;
      b.blocks=b.blocks.filter(i=>i!==b.siege.breach);
    }
    b.siege.cover=cover49(Math.max(0,walls-engines));
    if(engines===2){
      for(const u of b.units)if(u.side!==defender)u.shield+=5;
      b.log.push('2 katapulttia · Suojatuli antaa +5 kilpeä hyökkääville ryhmille.');
    }
    b.log.push((engines?'Katapultti avasi aukon · ':'Muuri · ')+`+${b.siege.cover} kilpeä / puolustava ryhmä`);
  }
  for(const u of b.units)if(u.side===defender){
    u.cell=siegeCell39(defender,u.cell);
    u.shield+=b.siege.cover??wallShield39(walls);
  }
}