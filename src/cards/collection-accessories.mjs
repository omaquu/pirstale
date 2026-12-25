/** @typedef {'wings' | 'ears' | 'glasses' | 'tail'} AccessorySlot */
/** @typedef {'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'unique'} AccessoryTier */
/** @typedef {'shadow' | 'fire' | 'ice' | 'gold' | 'lightning'} AccessoryElement */
/** @type {({ id: string, tier: AccessoryTier, element: AccessoryElement } & Record<AccessorySlot, [string,string]>)[]} */
const sets = [
  {
    id: 'soot', tier: 'common', element: 'fire',
    wings: ['Nokikankaan siivet', 'Kevyet kuparirangat auttavat väistämään ahjon kipinät ja iskut.'],
    ears: ['Nokikorjaamon lippalakki', 'Verstaan merkki terästää kuuloa väistämään vaaran ajoissa.'],
    glasses: ['Nokiverstaan suojalasit', 'Meripihkalasit paljastavat noen alta kiiltävät harvinaisuudet.'],
    tail: ['Nokiverstaan nivelhäntä', 'Kuparinivelet naksuvat onnenkipinänä kohti rikkaampaa saalista.'],
  },
  {
    id: 'grove', tier: 'uncommon', element: 'shadow',
    wings: ['Kuusikon yöperhossiivet', 'Harsonkevyet siivet liitävät äänettömästi ohi iskujen.'],
    ears: ['Kuusikon latvasarvet', 'Latvasarvet aistivat tuulen suunnan ja auttavat väistämään hyökkäykset.'],
    glasses: ['Kuusikon lehtilasit', 'Sammalkehysten läpi erottuvat metsän piilotetut harvinaisuudet.'],
    tail: ['Kuusikon saniaishäntä', 'Saniaishäntä johdattaa kantajansa kätketyn saaliin jäljille.'],
  },
  {
    id: 'frost', tier: 'rare', element: 'ice',
    wings: ['Huurteen jääsiivet', 'Liukkaat jääsiivet saavat vihollisen iskut sujahtamaan ohi.'],
    ears: ['Huurteen tupsupipo', 'Kylmän ilman kuiskaus varoittaa iskuista ja terästää väistöä.'],
    glasses: ['Huurteen prismalasit', 'Jäätikön prismalinssit heijastavat piilotetut harvinaisuudet esiin.'],
    tail: ['Huurteen kristallihäntä', 'Jääkristallien kilinä kutsuu esiin runsaamman saaliin.'],
  },
  {
    id: 'dusk', tier: 'epic', element: 'shadow',
    wings: ['Iltavarjon samettisiivet', 'Hämärän siivet kätkevät kantajansa ja liukuvat iskujen ohi.'],
    ears: ['Iltavarjon silinteri', 'Hämärässä avautuva ruusu terävöittää vaistoa väistää joka isku.'],
    glasses: ['Iltavarjon ruusulasit', 'Luumuhiotut linssit näkevät iltaruskossa kätketyt harvinaisuudet.'],
    tail: ['Iltavarjon orjantappurahäntä', 'Hopeakierteinen häntä vetää puoleensa arvokkaimman saaliin.'],
  },
  {
    id: 'dawn', tier: 'legendary', element: 'gold',
    wings: ['Aamunkajon sulkasiivet', 'Kultaiset höyhenet kantavat ketterästi ohi kovimpienkin iskujen.'],
    ears: ['Aamunkajon sädekruunu', 'Aamun ensimmäinen säde paljastaa hyökkäykset väistettäviksi.'],
    glasses: ['Aamunkajon aurinkolasit', 'Okralinssit paljastavat harvinaisimpien aarteiden kultaisen hohdon.'],
    tail: ['Aamunkajon leijonanhäntä', 'Kultaiset harjakset tuovat kuninkaallista saalisonnea taisteluihin.'],
  },
  {
    id: 'eclipse', tier: 'unique', element: 'lightning',
    wings: ['Pimennyksen sirppisiivet', 'Yötaivaan kaaret kuljettavat kantajansa salamannopeasti iskujen ohi.'],
    ears: ['Pimennyksen kuuhuppu', 'Kuunvalon heijastus paljastaa joka iskun ja tekee väistöstä vaivatonta.'],
    glasses: ['Pimennyksen tähtivisiiri', 'Tähtivisiiri erottaa pimeässäkin harvinaisimmat kosmiset löydöt.'],
    tail: ['Pimennyksen pyrstötähti', 'Tähdensirpaleen onni vetää puoleensa legendaarisen runsaan saaliin.'],
  },
]

const slots = { wings: 'wings', ears: 'head', glasses: 'glasses', tail: 'tail' }

/** @param {AccessorySlot} slot */
function cardsFor(slot) {
  return sets.map(({ id: set, tier, element, [slot]: [label, lore] }, index) => {
    const id = `ax_${set}_${slots[slot]}`
    const rank = index + 1
    const stats = {
      wings: { attack: 1 + rank, shield: 1 + Math.floor(rank / 2), dodge: 2 + rank },
      ears: { attack: rank, shield: 1 + Math.floor(rank / 2), dodge: rank },
      glasses: { attack: 1 + Math.floor(rank / 2), shield: rank, rarityFind: 2 * rank },
      tail: { attack: 1 + Math.floor(rank / 2), shield: 1 + Math.floor(rank / 2), lootLuck: 3 * rank },
    }
    return { id, label, image: id, tier, element, lore, ...stats[slot] }
  })
}

export const accessories = {
  wings: [
    ...cardsFor('wings'),
    { id: 'ax_mirella_wings', image: 'ax_mirella_wings', tier: 'epic', element: 'shadow', questOnly: true,
      label: 'Mirellan lyhtysiivet', lore: 'Lämpimän lyhtyvalon reunustamat siivet liitävät ohi iskujen hämärässä puodissa.', attack: 5, shield: 4, dodge: 8, rarityFind: 10 },
  ],
  ears: [...cardsFor('ears'),
    { id: 'ax_fox_tailor', image: 'ax_fox_tailor', tier: 'uncommon', element: 'fire',
      label: 'Metsän kettukorvat', lore: 'Pehmeän karvan alta kuulee jokaisen askeleen ja väistää ketterästi.', attack: 2, shield: 1, dodge: 4 },
    { id: 'ax_velvet_cat', image: 'ax_velvet_cat', tier: 'epic', element: 'shadow',
      label: 'Samettiset kissankorvat', lore: 'Musta sametti kätkee liikkeet ja auttaa väistämään äänettömästi.', attack: 4, shield: 2, dodge: 5 },
    { id: 'ax_mirella_head', image: 'ax_mirella_head', tier: 'unique', element: 'gold', questOnly: true,
      label: 'Mirellan kauppiaankruunu', lore: 'Puodin mestarikruunu avaa Mirellan kanta-asiakasalennukset ja paljastaa arvokkaimman saaliin.', attack: 5, shield: 5, lootLuck: 14, rarityFind: 12 }],
  glasses: [
    ...cardsFor('glasses'),
    { id: 'ax_mirella_glasses', image: 'ax_mirella_glasses', tier: 'rare', element: 'gold', questOnly: true,
      label: 'Mirellan arviointilasit', lore: 'Kultakehyksiset suurennuslasit paljastavat korttien kätketyt aarteet ja harvinaisuudet.', attack: 3, shield: 3, rarityFind: 10, lootLuck: 6 },
  ],
  tail: [
    ...cardsFor('tail'),
    { id: 'ax_mirella_tail', image: 'ax_mirella_tail', tier: 'rare', element: 'gold', questOnly: true,
      label: 'Mirellan onnenkulkushäntä', lore: 'Puodin pikkukellojen helinä houkuttelee onnea ja runsaampaa saalista.', attack: 2, shield: 4, lootLuck: 12, dodge: 4 },
  ],
}
