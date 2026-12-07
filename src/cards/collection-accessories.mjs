/** @typedef {'wings' | 'ears' | 'glasses' | 'tail'} AccessorySlot */
/** @typedef {'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'unique'} AccessoryTier */
/** @typedef {'shadow' | 'fire' | 'ice' | 'gold' | 'lightning'} AccessoryElement */
/** @type {({ id: string, tier: AccessoryTier, element: AccessoryElement } & Record<AccessorySlot, [string,string]>)[]} */
const sets = [
  {
    id: 'soot', tier: 'common', element: 'fire',
    wings: ['Nokikankaan siivet', 'Kuparirangat kannattelevat tummaksi parkittua kangasta.'],
    ears: ['Nokikorjaamon lippalakki', 'Nokikerroksen alta pilkottaa verstaan kuparimerkki.'],
    glasses: ['Nokiverstaan suojalasit', 'Meripihkalasit suojaavat verstaan kipinöiltä.'],
    tail: ['Nokiverstaan nivelhäntä', 'Kuparinivelet naksuvat hiljaa kantajan liikkuessa.'],
  },
  {
    id: 'grove', tier: 'uncommon', element: 'shadow',
    wings: ['Kuusikon yöperhossiivet', 'Lehtisuonet erottuvat kuparinvihreässä harsossa.'],
    ears: ['Kuusikon latvasarvet', 'Sarvien uusi kasvu tuoksuu pihkalta ja sateelta.'],
    glasses: ['Kuusikon lehtilasit', 'Ohut sammal kasvaa kehyksiin aina keväisin.'],
    tail: ['Kuusikon saniaishäntä', 'Saniaisen lehdykät sulkeutuvat kantajan säikähtäessä.'],
  },
  {
    id: 'frost', tier: 'rare', element: 'ice',
    wings: ['Huurteen jääsirvet', 'Jääsuomujen pinnoilla valo taittuu safiirinsiniseksi.'],
    ears: ['Huurteen tupsupipo', 'Hopealangasta neulottu resori pitää viiman loitolla.'],
    glasses: ['Huurteen prismalasit', 'Kuusikulmaiset linssit on hiottu jäätikön uumenissa.'],
    tail: ['Huurteen kristallihäntä', 'Jääkasvaimet kilahtavat osuessaan toisiinsa.'],
  },
  {
    id: 'dusk', tier: 'epic', element: 'shadow',
    wings: ['Iltavarjon samettisiivet', 'Viininpunainen kalvo kiristyy mustien ruoteiden väliin.'],
    ears: ['Iltavarjon silinteri', 'Samettinauhaa koristaa ruusu, joka avautuu hämärässä.'],
    glasses: ['Iltavarjon ruusulasit', 'Luumuhiotun lasin pintaan jää viimeinen iltarusko.'],
    tail: ['Iltavarjon orjantappurahäntä', 'Kierteisissä okaissa näkyy hopeainen kuluma.'],
  },
  {
    id: 'dawn', tier: 'legendary', element: 'gold',
    wings: ['Aamunkajon sulkasiivet', 'Kultaiset höyhentupet kantavat aamun ensimmäistä valoa.'],
    ears: ['Aamunkajon sädekruunu', 'Kruunun piikit osuivat ennen päivän ensimmäiseen säteeseen.'],
    glasses: ['Aamunkajon aurinkolasit', 'Kuparin kehystämät okralinssit siivilöivät kirkkaimmat säteet.'],
    tail: ['Aamunkajon leijonanhäntä', 'Messinkisolki sitoo yhteen kullanväriset harjakset.'],
  },
  {
    id: 'eclipse', tier: 'unique', element: 'lightning',
    wings: ['Pimennyksen sirppisiivet', 'Sirppien kaarien väliin jää hetkeksi pala yötaivasta.'],
    ears: ['Pimennyksen kuuhuppu', 'Hupun metallinen kaari heijastaa vain kuunvaloa.'],
    glasses: ['Pimennyksen tähtivisiiri', 'Tähtivisiirissä sykkii valoa silloinkin, kun aurinko katoaa.'],
    tail: ['Pimennyksen pyrstötähti', 'Pyrstön kärki kantaa mukanaan jäähtyvää tähdensirpaletta.'],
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
  wings: cardsFor('wings'),
  ears: [...cardsFor('ears'),
    { id: 'ax_fox_tailor', image: 'ax_fox_tailor', tier: 'uncommon', element: 'fire',
      label: 'Kettuturkkikorvat', lore: 'Pehmeän karvan läpi kaartuu ohut nahkapanta.', attack: 2, shield: 1, dodge: 4 },
    { id: 'ax_velvet_cat', image: 'ax_velvet_cat', tier: 'epic', element: 'shadow',
      label: 'Samettiset kissankorvat', lore: 'Mustat korvat on vuorattu luumunvärisellä sametilla.', attack: 4, shield: 2, dodge: 5 }],
  glasses: cardsFor('glasses'),
  tail: cardsFor('tail'),
}
