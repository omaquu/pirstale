import {leaders} from './combat.mjs';

// A display mark only. Commands always use the full server identity.
function mark(id){
  let value=0;
  for(let i=0;i<id.length;i++)value=(31*value+id.charCodeAt(i))>>>0;
  return (value%36**5).toString(36).padStart(5,'0').toUpperCase();
}
export function heroTag47(g,index){
  const ids=g?.heroIds42;
  const physical=i=>String(ids?.[i]??leaders[i]?.instance??leaders[i]?.id??i);
  const id=physical(index),code=mark(id);
  // Resolve short-code collisions by physical ID, never by role or display name.
  let earlier=0;
  for(let i=0;i<(ids?.length??leaders.length);i++){
    const other=physical(i);
    if((other<id||other===id&&i<index)&&mark(other)===code)earlier++;
  }
  return '#'+code+(earlier?'-'+(earlier+1):'');
}
