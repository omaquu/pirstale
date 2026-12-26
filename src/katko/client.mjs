import {account43,liveSend43} from './live43.mjs';
import {leaders} from './pirstale.mjs';
import {assign42} from './roster42.mjs';
import {pilot42,pilotSend42} from './pilot-client42.mjs';
import {join42,create43,dispatch42,register42} from './realm42.mjs';
import { enableCampaign } from './turn.mjs';
export const hosted = !!document.querySelector('meta[name=usva-server]');
import { village, playDemo } from './demo.mjs';
export const demo = !hosted && !!document.querySelector('meta[name=camp-demo]');
register42();
let db;
async function local() {
  if (db) return db;
  db = await new Promise((ok, no) => {
    const req = indexedDB.open(demo ? 'pirstale:demo:43' : 'pirstale:retki:43', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('state');
    req.onsuccess = () => ok(req.result);
    req.onerror = () => no(req.error);
  });
  return db;
}
export async function send(cmd) {
  if (account43) return liveSend43(cmd);
  if (pilot42) return pilotSend42(cmd);
  if (hosted) {
    const r = await fetch('/turn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cmd),
    });
    const out = await r.json();
    if (out.error) throw new Error(out.error);
    return out;
  }
  const base = await local();
  return new Promise((ok, no) => {
    const tx = base.transaction('state', 'readwrite'),
      s = tx.objectStore('state'),
      r = s.get('run');
    let out;
    tx.oncomplete = () => ok(out);
    tx.onabort = () => no(tx.error || new Error('Tallennus keskeytyi.'));
    r.onsuccess = () => {
      try {
        if(!r.result&&!demo&&cmd.k==='sync'){out={g:null};return}
        if(cmd.k==='enlist43'&&(r.result||demo))throw Error('Valinnat tallennettiin jo. Päivitä näkymä.');
        const now = Date.now(),
          g = r.result ?? (demo ? village(now) : create43(now));
        if (demo && !g.campaign) enableCampaign(g);
        if (!r.result && demo) join42(g,now);
        if(cmd.k==='enlist43'){
          const find=id=>leaders.findIndex(h=>h.id===id);
          if(cmd.a===cmd.b||find(cmd.a)<0||find(cmd.b)<0)throw Error('Valitse kaksi eri sankaria.');
          assign42(g,g.home,'guard',find(cmd.a));assign42(g,g.home,'scout',find(cmd.b));
          out=dispatch42(g,{k:'sync'},now);
        }else out = dispatch42(g,cmd,now);
        s.put(g, 'run');
      } catch (e) {
        no(e);
        tx.abort();
      }
    };
  });
}