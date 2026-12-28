// Saved indices: append new choices, never reorder. No DOM on the server.
export const colors51 = ['Rubiini','Smaragdi','Safiiri','Ametisti','Kupari','Hiili'];
export const symbols51 = ['Pohjantähti','Ikikuusi','Kuunsirppi','Haukka','Kruunu','Majakka',
  'Susi','Ankkuri','Miekat','Liekki','Kide','Lohikäärme'];
export const defaultFlag51 = Object.freeze({color:0,symbol:0});

export function validateFlag51(flag){
  return flag!==null && typeof flag==='object' && !Array.isArray(flag) &&
    Object.hasOwn(flag,'color') && Object.hasOwn(flag,'symbol') && Object.keys(flag).length===2 &&
    Number.isInteger(flag.color) && flag.color>=0 && flag.color<colors51.length &&
    Number.isInteger(flag.symbol) && flag.symbol>=0 && flag.symbol<symbols51.length;
}
