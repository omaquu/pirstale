import beasts from '../katko/beasts.json'
import terms from '../katko/terms42.json'
import { katkoPack, katkoPackKinds, type KatkoPackKind } from '../viewer/PackKatko43'
import prints from '../viewer/PackKatkoCards.json'

export type UnitPrint = typeof prints[number]
const cardId = (card: UnitPrint) => `katko43-${card.id}`
const share = new Intl.NumberFormat('fi-FI', { style: 'percent' })
const odds = 'Nosto kertoo, millä todennäköisyydellä saat kortin ensimmäisellä nostolla. Pakka kertoo, millä todennäköisyydellä saat sen vähintään kerran koko pakasta.'

// Mirror pool42 from its data, without loading or mutating the campaign registry.
// A second Unique copy changes the denominator even within the same pack.
function unitPool(kind: KatkoPackKind) {
  const weights: Record<string, number> = terms.soldierWeights
  const pool = prints.filter(card => card.kind === kind).map(card => ({
    card, weight: kind === 'Beast' ? beasts[card.id].w : weights[card.tier],
    copies: 0, packChance: 0,
  }))
  const total = pool.reduce((sum, row) => sum + row.weight, 0)
  function draw(left: number, probability: number, available: number) {
    for (const row of pool) {
      const unique = row.card.tier === 'Unique'
      if (unique && row.copies >= 2) continue
      const branch = probability * row.weight / available
      if (!row.copies) row.packChance += branch
      row.copies++
      if (left > 1) draw(left - 1, branch, unique && row.copies === 2 ? available - row.weight : available)
      row.copies--
    }
  }
  draw(terms.pulls, 1, total)
  return pool.map(({ card, packChance, weight }) => ({ card, packChance, drawChance: weight / total }))
}

export function wikiUnitPacks(priceCents: number) {
  const price = (priceCents / 100).toLocaleString('fi-FI', { minimumFractionDigits: 2 })
  const acquisition = [
    `Mirellan kaupassa pakka maksaa ${price} tilikultaa. Voit ostaa vain yhden pakan päivässä: joko Beast- tai Soldier-pakan.`,
    'Kun lunastat Mirellan tehtäväpalkinnon, saat lisäksi pakan 35 %:n todennäköisyydellä.',
    'Kun osallistut viralliseen bossiraidiin ja ryhmäsi voittaa, mahdollisuutesi saada pakka on 25 %. Onnenpotti ja harjoitusraidit eivät kuulu arvontaan.',
    `Jos saat tehtävästä tai raidista pakan, sen tyyppi arvotaan erikseen: Beast ${share.format(terms.beastShare)}, Soldier ${share.format(1 - terms.beastShare)}.`,
  ]
  return katkoPackKinds.map(kind => {
    const unitPack = katkoPack(kind)
    const { packId, name, subtitle } = unitPack
    const pool = unitPool(kind)
    const hasUnique = pool.some(row => row.card.tier === 'Unique')
    const oddsNote = hasUnique ? odds + ' Luvut olettavat, ettet vielä omista tämän pakan Unique-kortteja.' : odds
    const items = pool.map(({ card, drawChance, packChance }) => ({
      id: cardId(card), label: card.name, kind: 'unit' as const, unit: card, image: null,
      slotLabel: `${card.series} · ${card.class} · ${card.element}`, rarityLabel: card.tier,
      description: card.lore, prerequisite: '', acquisition: [],
      stats: [`${card.skill}: ${card.brief}`, `HP ${card.hp} · Hyökkäys ${card.atk} · Liike ${card.step} · Kantama ${card.range} · Pino enintään ${card.cap} · Parannus ${card.heal}`],
      packIds: [packId], packChances: { [packId]: packChance }, drawChance, oddsNote,
    }))
    const series = new Set(items.map(item => item.unit.series))
    const rules = [`Kaikki ${terms.pulls} korttia arvotaan saman pakan valikoimasta. Sama kortti voi tulla useasti.`]
    if (hasUnique) rules.push('Kun omistat kaksi kappaletta samaa Unique-korttia, sitä ei enää arvota. Muiden korttien mahdollisuudet kasvavat heti seuraavasta nostosta alkaen.')
    const groups = [...series].map(label => ({ label, itemIds: items.filter(item => item.unit.series === label).map(item => item.id) }))
    return { items, pack: { id: packId, label: name, description: subtitle, unitPack, oddsNote, acquisition, rules, groups } }
  })
}
