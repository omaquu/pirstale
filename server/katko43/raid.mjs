// Only observe the real Workshop settlement inside the same BEGIN IMMEDIATE.
// A GET (including another player's) can reconcile the whole table, just like
// the server timer. Never accept a round, outcome or recipient from a caller.
import { isOfficialRaidBoss } from '../../src/cards/raidBosses.mjs';
import { reward42 } from './packs.mjs';

export async function withRaidPayout42(db,{now,epoch,random},run) {
  const row = db.prepare(`SELECT data FROM table_state WHERE id='main'
    AND json_extract(data,'$.round.phase')='REVEAL_AND_BATTLE'
    AND json_extract(data,'$.round.winner')='party'`).get();
  if (!row || !Number.isSafeInteger(epoch) || !Number.isSafeInteger(now) || now<epoch) return run();
  const {round,pendingOutcomes} = JSON.parse(row.data);
  // Recruitment sets scheduled to true (rotation) or false (admin-opened).
  // demoRaid does not set it, even when a real profile occupies a demo seat.
  if (typeof round.scheduled!=='boolean' || !round.id || !isOfficialRaidBoss(round.bossId) ||
      round.bossId==='jackpot' || !pendingOutcomes) return run();
  const profile = db.prepare(`SELECT json_extract(data,'$.lastSettledRoundId') AS settled
    FROM profiles WHERE id=? AND NOT EXISTS(SELECT 1 FROM player_bans WHERE profile_id=profiles.id)`);
  const candidates = new Set();
  for (const slot of round.slots) {
    if (slot.bot || !slot.profile || !Object.hasOwn(pendingOutcomes,slot.id)) continue;
    const before = profile.get(slot.profile);
    if (before && before.settled!==round.id) candidates.add(slot.profile);
  }
  const result = await run();
  for (const owner of candidates) {
    // settleBattle sets this marker only when the owned Hero actually settled.
    if (profile.get(owner)?.settled===round.id)
      reward42(db,owner,'raid',round.id,now,random);
  }
  return result;
}