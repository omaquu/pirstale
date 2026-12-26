// Permanent balances, not seasonal resources. A null result is a final miss.
import { appendActivity, formatCentsFi } from '../activity-log.mjs';
import { DAY, terms } from '../../src/katko/economy42.mjs';

const priceCents = 100;
const dayKey = now => String(Math.floor(now / DAY));
export function packOffer42(db,owner,now) {
  const used = db.prepare("SELECT 1 FROM katko42_packs WHERE owner=? AND source='shop' AND event=?").get(owner,dayKey(now));
  return {left:used ? 0 : 1, priceCents, resetsAt:(Math.floor(now/DAY)+1)*DAY};
}

export function wallet(db, owner) {
  const row = db.prepare('SELECT Beast,Soldier FROM katko43_wallet WHERE owner=?').get(owner);
  return {Beast:row?.Beast ?? 0,Soldier:row?.Soldier ?? 0};
}

export function saveWallet(db, owner, g) {
  if (![g.packs,g.soldierPacks].every(n=>Number.isSafeInteger(n) && n>=0)) throw Error('Virheellinen pakkasaldo.');
  db.prepare(`INSERT INTO katko43_wallet VALUES(?,?,?) ON CONFLICT(owner) DO UPDATE
    SET Beast=excluded.Beast,Soldier=excluded.Soldier`).run(owner,g.packs,g.soldierPacks);
}

function record(db,owner,source,event,kind,now) {
  db.prepare('INSERT INTO katko42_packs(owner,source,event,kind,created) VALUES(?,?,?,?,?)')
    .run(owner,source,event,kind,now);
  if (kind) db.prepare(`INSERT INTO katko43_wallet VALUES(?,?,?) ON CONFLICT(owner) DO UPDATE
    SET Beast=Beast+excluded.Beast,Soldier=Soldier+excluded.Soldier`).run(owner,Number(kind==='Beast'),Number(kind==='Soldier'));
  // Mark the acquisition, not an opening. An award can be consumed in the
  // main vault before the next campaign sync. Never credit an expired run.
  if (kind) db.prepare(`UPDATE katko42_seasons SET game=json_set(game,'$.chronicle.done.pack',json('true'))
    WHERE owner=? AND season=(SELECT max(season) FROM katko42_seasons WHERE owner=?)
      AND json_extract(game,'$.chronicle.path')=43 AND json_extract(game,'$.terms42.ends')>?
      AND json_extract(game,'$.chronicle.done.pack') IS NULL`).run(owner,owner,now);
  return kind;
}

export function purchase42(db,owner,now,{kind,action}) {
  const raw = JSON.parse(db.prepare('SELECT data FROM profiles WHERE id=?').get(owner).data);
  const cents = Math.round(raw.gold * 100);
  if (!Number.isSafeInteger(cents) || cents<priceCents)
    throw Object.assign(new Error('Tilikulta ei riitä.'),{status:409});
  if (!packOffer42(db,owner,now).left)
    throw Object.assign(new Error('Päivän pakka on jo ostettu.'),{status:409});
  const next = appendActivity({...raw,gold:(cents-priceCents)/100,slotDouble:null}, {
    category:'shop', icon:'📦', title:`Mirella: ${kind}-pakka`, detail:`−${formatCentsFi(priceCents)}`,
  },now);
  db.prepare('UPDATE profiles SET data=?,updated_at=? WHERE id=?').run(JSON.stringify(next),now,owner);
  const katkoPack = record(db,owner,'shop',dayKey(now),kind,now);
  const economyResult = {kind:'packShop',pack:kind,priceCents};
  db.prepare('INSERT INTO economy_receipts(profile_id,action_id,result) VALUES(?,?,?)')
    .run(owner,action,JSON.stringify(economyResult));
  return {katkoPack,economyResult};
}

const chance = Object.freeze({quest:0.35,raid:0.25});
function roll(random) {
  const n = random();
  if (!Number.isFinite(n) || n<0 || n>=1) throw Error('Virheellinen arvonta.');
  return n;
}

export function reward42(db,owner,source,event,now,random) {
  if (!Object.hasOwn(chance,source) || !event) throw Error('Tuntematon palkintolähde.');
  const prior = db.prepare('SELECT kind FROM katko42_packs WHERE owner=? AND source=? AND event=?').get(owner,source,event);
  if (prior) return prior.kind;
  const kind = roll(random)<chance[source] ? (roll(random)<terms.beastShare ? 'Beast' : 'Soldier') : null;
  return record(db,owner,source,event,kind,now);
}
