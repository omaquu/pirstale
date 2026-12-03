import { starterHero,heroBonuses } from './heroes.mjs'
export const equipment = {
  wings: [
    { id: 'bat', label: 'Lepakonsiivet', image: 'wings', element: 'shadow', attack: 4, shield: 1 },
    { id: 'angel', label: 'Enkelinsiivet', image: 'angel-wings', element: 'ice', attack: 1, shield: 5 },
  ],
  clothing: [
    { id: 'hoodie', label: 'Huppari', image: 'clothing', element: 'shadow', attack: 3, shield: 4 },
    { id: 'armor', label: 'Haarniska', image: 'armor', element: 'gold', attack: 1, shield: 7 },
  ],
  ears: [
    { id: 'cat', label: 'Kissankorvat', image: 'ears', element: 'shadow', attack: 4, shield: 1 },
    { id: 'horns', label: 'Sarvet', image: 'horns', element: 'fire', attack: 7, shield: 0 },
    { id: 'fox', label: 'Ketunkorvat', image: 'fox-ears', element: 'fire', attack: 3, shield: 4 },
  ],
  tail: [{id:'tail',label:'Ketunhäntä',image:'tail',element:'fire',attack:2,shield:2}],
  glasses: [
    { id: 'glasses', label: 'Sinivalolasit', image: 'glasses', element: 'shadow', attack: 3, shield: 3 },
    { id: 'visor', label: 'Salamavisiiri', image: 'visor', element: 'lightning', attack: 6, shield: 1 },
  ],
}

/** @typedef {keyof typeof equipment} Slot */
/** @typedef {{ player: string, parts: Record<Slot, string | null>, weapon: string | null, background: string, hero?:typeof starterHero }} Draft */
/** @type {Slot[]} */
export const slots = ['wings', 'clothing', 'ears', 'glasses','tail']

/** @type {Draft} */
export const starterDraft = {
  player: '',
  parts: { wings: null, clothing: null, ears: null, glasses: null, tail:null },
  weapon: null,
  background: 'moon',
}

export const weapons = [
  { id: 'blade', label: 'Kuunsirppi', image: 'blade', role: 'Lähitaistelija', element: 'fire',
    attack: 7, shield: 4, vitality: 10, speed: 0, critical: 0, heal: 0 },
  { id: 'bow', label: 'Ketunjousi', image: 'bow', role: 'Jousiampuja', element: 'lightning',
    attack: 5, shield: 0, vitality: 0, speed: 5, critical: 20, heal: 0 },
  { id: 'wand', label: 'Varjosauva', image: 'wand', role: 'Taikuri', element: 'shadow',
    attack: 9, shield: 0, vitality: 0, speed: 2, critical: 5, heal: 0 },
  { id: 'relic', label: 'Aamunkajo', image: 'relic', role: 'Parantaja', element: 'gold',
    attack: 2, shield: 3, vitality: 8, speed: 0, critical: 0, heal: 14 },
]

export const collection = slots.flatMap((slot) => equipment[slot].map((item) => ({ ...item, slot })))
export const weaponCards = weapons.map((item) => ({ ...item, slot: /** @type {const} */ ('weapon') }))
export const allConsumables = [...collection, ...weaponCards]
export const starterCollection = ['bat', 'hoodie', 'cat', 'glasses']
export const starterWeapons = ['blade', 'bow', 'wand', 'relic']
export const rarity = (id) => id === 'visor' ? 'unique' : ['angel', 'armor'].includes(id) ? 'legendary' : 'regular'

const ITEM_TIER_MAP = {
  bat: { tier: 'uncommon', label: 'Uncommon', color: '#5ce08d' },
  cat: { tier: 'uncommon', label: 'Uncommon', color: '#5ce08d' },
  tail: { tier: 'uncommon', label: 'Uncommon', color: '#5ce08d' },
  fox: { tier: 'rare', label: 'Rare', color: '#66b2ff' },
  glasses: { tier: 'rare', label: 'Rare', color: '#66b2ff' },
  blade: { tier: 'rare', label: 'Rare', color: '#66b2ff' },
  bow: { tier: 'rare', label: 'Rare', color: '#66b2ff' },
  hoodie: { tier: 'epic', label: 'Epic', color: '#c77dff' },
  horns: { tier: 'epic', label: 'Epic', color: '#c77dff' },
  wand: { tier: 'epic', label: 'Epic', color: '#c77dff' },
  angel: { tier: 'legendary', label: 'Legendary', color: '#f2c15a' },
  armor: { tier: 'legendary', label: 'Legendary', color: '#f2c15a' },
  relic: { tier: 'legendary', label: 'Legendary', color: '#f2c15a' },
  visor: { tier: 'unique', label: 'Unique', color: '#7ef2de' },
}

export function itemTier(id) {
  return (id && ITEM_TIER_MAP[id]) || { tier: 'common', label: 'Common', color: '#b2bdc7' }
}

/** Return a fresh draft containing only the player's name and valid equipment IDs. */
export function readDraft(value) {
  if (!value || typeof value.player !== 'string' || !value.parts) return null
  const player = value.player.trim()
  if (player.length > 25) return null
  const parts = { ...starterDraft.parts }
  for (const slot of slots) {
    if (value.parts[slot] == null) continue
    const item = equipment[slot].find((item) => item.id === value.parts[slot])
    if (!item) return null
    parts[slot] = item.id
  }
  const weapon = value.weapon ?? null
  if (weapon !== null && !weapons.some((item) => item.id === weapon)) return null
  const background = value.background ?? starterDraft.background
  if (!backgrounds.some((entry) => entry.id === background)) return null
  return { player, parts, weapon, background, hero: value.hero ?? starterHero }
}

export const backgrounds = [
  { id: 'goth', label: 'Goth-katedraali' },
  { id: 'moon', label: 'Kuutorni' },
  { id: 'forest', label: 'Usvametsä' },
  { id: 'sun', label: 'Auringon temppeli' },
]

export const finishes = {
  regular: { color: '#b2bdc7', label: 'Tavallinen' },
  legendary: { color: '#f0be65', label: 'Legendaarinen holo' },
  unique: { color: '#80f2df', label: 'Uniikki prisma' },
}

export function cardGrade(draft) {
  const grades = Object.values(draft.parts).map(rarity)
  return draft.hero?.tier === 5 || grades.includes('unique') ? 'unique' : draft.hero?.tier === 4 || grades.includes('legendary') ? 'legendary' : 'regular'
}

export const maxUses = 8
export const ultMax = 100
export const ultGainHit = 25
export const ultGainCrit = 55
export const ultGainDamaged = 10
export const freshCondition = { generation: 1, wounds: 0, spent: 0, fallen: false, ult: 0 }
export function conditionOf(draft, condition = freshCondition) {
  const maximum = cardStats(draft).vitality
  const hp = condition.fallen ? 0 : Math.max(1, maximum - (condition.wounds ?? 0))
  return {
    hp,
    maximum,
    uses: Math.max(0, maxUses - (condition.spent ?? 0)),
    ult: Math.min(ultMax, Math.max(0, condition.ult ?? 0)),
  }
}

/** @param {Draft} draft */
export function cardStats(draft) {
  const weapon = weapons.find((item) => item.id === draft.weapon)
  const affinity = new Map(weapon ? [[weapon.element, 2]] : [])
  const mods=heroBonuses(draft.hero)
  let attack = 10 + mods.attack + (weapon?.attack ?? 0)
  let shield = 3 + mods.shield + (weapon?.shield ?? 0)
  for (const slot of slots) {
    const item = equipment[slot].find((item) => item.id === draft.parts[slot])
    if (!item) continue
    attack += item.attack
    shield += item.shield
    const strength = item.element === 'shadow' ? 1 : 4
    affinity.set(item.element, (affinity.get(item.element) ?? 0) + strength)
  }
  const [element = 'shadow'] = [...affinity].sort((a, b) => b[1] - a[1])[0] ?? []
  return {
    attack, shield, element, role: weapon?.role ?? 'Seikkailija',
    vitality: 40 + mods.vitality + shield + (weapon?.vitality ?? 0),
    speed: Math.max(2, 7 + mods.speed + (weapon?.speed ?? 0) - (draft.parts.clothing === 'armor' ? 2 : 0)),
    critical: 5 + mods.critical + (weapon?.critical ?? 0) + (draft.parts.glasses === 'visor' ? 5 : 0),
    heal: mods.heal + (weapon?.heal ?? 0),
  }
}

export const practiceMaxHealth = 100
