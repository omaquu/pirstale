/** Additional equipment-pack weapons, ordered from Common to Unique. */
export const collectionWeapons = [
  {
    id: 'havurauta', label: 'Havurauta', image: 'havurauta', tier: 'common',
    role: 'Lähitaistelija', style: 'blade', element: 'fire',
    attack: 5, shield: 2, vitality: 5, speed: 0, critical: 0, heal: 0,
    lore: 'Jokaiseen Havurautaan on taottu yksi neulanen kotimetsästä.',
  },
  {
    id: 'suokaarijousi', label: 'Suokaarijousi', image: 'suokaarijousi', tier: 'uncommon',
    role: 'Jousiampuja', style: 'bow', element: 'lightning',
    attack: 5, shield: 0, vitality: 0, speed: 3, critical: 13, heal: 0, dodge: 3,
    lore: 'Suon salamoista punottu jänne antaa ampujalle ketteryyden väistää iskut.',
  },
  {
    id: 'jaaruusu', label: 'Jääruusu', image: 'jaaruusu', tier: 'rare',
    role: 'Taikuri', style: 'wand', element: 'ice',
    attack: 8, shield: 1, vitality: 0, speed: 1, critical: 7, heal: 0, doubleAttack: 8,
    lore: 'Kukan terälehdet avautuvat pakkasessa ja vapauttavat jäisen toisen iskun.',
  },
  {
    id: 'laihon-lyhty', label: 'Laihon lyhty', image: 'laihon-lyhty', tier: 'epic',
    role: 'Parantaja', style: 'relic', element: 'gold',
    attack: 3, shield: 3, vitality: 9, speed: 0, critical: 0, heal: 15, rarityFind: 6,
    lore: 'Sadon viimeinen lyhty valaisee pimeässä piilotetut harvinaisuudet.',
  },
  {
    id: 'aurinkovalli', label: 'Aurinkovalli', image: 'aurinkovalli', tier: 'legendary',
    role: 'Tankki', style: 'shield', element: 'gold',
    attack: 4, shield: 12, vitality: 35, speed: -1, critical: 0, heal: 0, shieldGrant: 18,
    lore: 'Kaksitoista aurinkolevyä nostaa aloituskilven ensimmäistä iskua vastaan.',
  },
  {
    id: 'ajanhaaroittaja', label: 'Ajanhaaroittaja', image: 'ajanhaaroittaja', tier: 'unique',
    role: 'Lähitaistelija', style: 'trident', element: 'shadow',
    attack: 11, shield: 3, vitality: 13, speed: 2, critical: 8, heal: 0, doubleAttack: 20,
    lore: 'Kärjet jakavat yhden lyönnin peräkkäisiksi tuplaiskuiksi eri hetkiin.',
  },
]
