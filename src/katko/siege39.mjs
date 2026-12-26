import {W} from './rules.mjs';

// A one-time shield per defending stack, added after terrain and before oaths.
export const wallShield39=walls=>5*walls;
export const gate39=defender=>3*W+(defender?7:3);

// Both standard formations start a stack on the gate. On the left the seventh
// slot (34) would also seal the only lane to 35 between the ranks at 24/46.
const reserveCells=[{36:13,34:57},{40:41}];
export const siegeCell39=(defender,cell)=>reserveCells[defender][cell]??cell;
export function deploySiege39(b){
  if(!b.siege)return;
  const {defender,walls}=b.siege;
  b.blocks=[];
  if(!walls)return;
  const column=gate39(defender)%W;
  b.blocks=[0,1,2,4,5,6].map(row=>row*W+column);
  for(const u of b.units)if(u.side===defender){
    u.cell=siegeCell39(defender,u.cell);
    u.shield+=wallShield39(walls);
  }
}
