import { campaignCards } from '../../src/katko/force35.mjs';
export function inventory42(db,id) {
  const bag = campaignCards.map(() => 0);
  for (const row of db.prepare('SELECT * FROM katko42_cards WHERE owner=?').all(id)) {
    const card = campaignCards[row.card];
    if (card?.kind!==row.kind || card.name!==row.name || !Number.isSafeInteger(row.copies))
      throw Error('Korttitunniste on muuttunut.');
    bag[row.card] = row.copies;
  }
  return bag;
}

export function addCopies42(db,id,card,n) {
  const c = campaignCards[card];
  if (!c || !Number.isSafeInteger(n) || n<=0) throw Error('Virheellinen korttimäärä.');
  const write = db.prepare(`INSERT INTO katko42_cards VALUES(?,?,?,?,?)
    ON CONFLICT(owner,card) DO UPDATE SET copies=copies+excluded.copies
    WHERE name=excluded.name AND kind=excluded.kind`).run(id,card,c.kind,c.name,n);
  if (write.changes!==1) throw Error('Korttitunniste on muuttunut.');
}