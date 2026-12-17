import { starterHero } from '../cards/heroes.mjs'
import { cardStats } from '../cards/equipment.mjs'
import { officialRaidBosses } from '../cards/raidBosses.mjs'
import { chestRiseEnd, seaChestLid } from '../overlay/ikiTurso/cinematic.js'

const smooth = x => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t) }

export const party = [
  { name: 'Vesper', hp: 116, power: 23, windup: 820, period: 3240, color: '#91cdff' },
  { name: starterHero.name, hp: 82, power: 31, windup: 1790, period: 3680, color: '#dcabff' },
  { name: 'Astra', hp: 88, power: 20, windup: 2630, period: 2920, color: '#72efd7' },
]
const MEMBER_COLORS = ['#91cdff', '#dcabff', '#72efd7', '#ffd27a', '#ff9ec2', '#b7f07b']
const MEMBER_WINDUP = [780, 1420, 2060, 1100, 1740, 2380]
const MEMBER_PERIOD = [3120, 3480, 2940, 3260, 3560, 3040]

export const DUNGEON_TIER_RULES = {
  1: { tier: 1, name: 'Tier 1', hpMult: 2.05, dmgMult: 1.15, minRecommendedTier: 0, rewardCoinsCents: 175, packChance: 25, packPool: ['equipment', 'weapons'] },
  2: { tier: 2, name: 'Tier 2', hpMult: 4.25, dmgMult: 2.85, minRecommendedTier: 2, rewardCoinsCents: 250, packChance: 100, packPool: ['equipment', 'weapons'] },
  3: { tier: 3, name: 'Tier 3', hpMult: 7.20, dmgMult: 4.75, minRecommendedTier: 3, rewardCoinsCents: 350, packChance: 100, packPool: ['usvavala'] },
}

export function dungeonMemberFromDraft(draft, name, index = 0) {
  const stats = cardStats(draft)
  const heroTier = Math.max(0, Math.min(5, Number(draft?.hero?.tier ?? 0)))
  const tierBaseHp = [58, 84, 122, 184, 238, 290][heroTier]
  const tierBasePower = [12, 20, 31, 50, 66, 82][heroTier]
  const gearBonusHp = Math.max(0, stats.vitality - 43) * 1.35 + Math.max(0, stats.shield - 3) * 1.75
  const gearBonusPower = Math.max(0, stats.attack - 10) * 1.15 + Math.max(0, stats.critical - 5) * 0.45 + Math.max(0, stats.heal) * 0.35
  const armor = Math.round(heroTier * 3.8 + stats.shield * 0.35)
  const i = Math.abs(index) % 6
  return {
    name: String(name || draft?.player || draft?.hero?.name || `Seikkailija ${i + 1}`).slice(0, 25),
    hp: Math.round(tierBaseHp + gearBonusHp),
    power: Math.round(tierBasePower + gearBonusPower),
    armor,
    tier: heroTier,
    windup: MEMBER_WINDUP[i],
    period: Math.max(2200, MEMBER_PERIOD[i] - Math.min(500, stats.speed * 25)),
    color: MEMBER_COLORS[i],
  }
}
export const routes = ['Suorin reitti', 'Yksi aarre', 'Kaikki aarteet']
const chestCents = 20
export const coins = cents => `${Math.floor(cents/100)},${String(cents%100).padStart(2,'0')}`

// Every participant keeps a share, including fallen companions. Move the extra
// cents by one remainder block per chest, so even cumulative shares differ by ≤1.
export function splitChest(count,index) {
  if(!Number.isInteger(count) || count<1) throw new RangeError('Empty dungeon party')
  const base=Math.floor(chestCents/count), extra=chestCents%count
  return Array.from({length:count},(_,i)=>base+Number((i+index*extra)%count<extra))
}

// A walk names its destination at departure. Arrival, not that room ID change,
// starts the fade. Keep the world anchor through any subsequent walk or encounter.
/** @param {ReturnType<typeof simulate>} run */
export function chestTrack(run) {
  const tracks=run.events.flatMap((e,i)=>{
    if(e.kind!=='open') return []
    const exit=run.events.slice(i+1).find(next=>next.kind==='walk' && next.from===e.room)
    return [{room:e.room, approach:run.events[i-1].start, open:e.start, arrival:exit?.end??Infinity}]
  })
  return ms=>{
    const track=tracks.find(t=>ms>=t.approach && ms<t.arrival+1400)
    if(!track) return null
    return {
      room:track.room,
      lid:seaChestLid(chestRiseEnd+Math.max(0,ms-track.open-110)/1000),
      opacity:1-smooth((ms-track.arrival)/1400),
    }
  }
}
export const spacing = 5
export const bossName = officialRaidBosses.spider.name
/** @returns {'vault'|'forest'|'desert'} */
export const biomeId = name => name === 'forest' ? 'forest' : name === 'desert' ? 'desert' : 'vault'

// Mulberry32. Keep layout, room contents and each encounter on independent streams.
function dice(seed) {
  return (sides) => {
    let t = seed = (seed + 0x6d2b79f5) | 0
    t = Math.imul(t ^ t >>> 15, t | 1)
    t ^= t + Math.imul(t ^ t >>> 7, t | 61)
    return Math.floor(((t ^ t >>> 14) >>> 0) / 4294967296 * sides)
  }
}

// A randomized spanning tree: a new chamber always has exactly one door back.
export function maze(seed, name = 'vault') {
  const biome = biomeId(name)
  const {width,height,salt} = biomes[biome]
  seed ^= salt
  const pick = dice(seed), contents = dice(seed ^ 0x3f57b9)
  const rooms = Array.from({ length: width * height }, (_, id) => ({
    id, x: (id % width) * spacing, y: Math.floor(id / width) * spacing,
    parent: -1, depth: 0, kind: 'entry', exits: /** @type {number[]} */ ([]),
  }))
  const frontier = [1, width]
  for (const id of frontier) {
    rooms[id].parent = 0
    rooms[id].depth = 1
    rooms[0].exits.push(id)
  }
  let boss = 0
  while (frontier.length) {
    const index = pick(frontier.length), source = rooms[frontier[index]]
    const choices = rooms.filter(r => r.id && r.parent === -1 &&
      Math.abs(r.x - source.x) + Math.abs(r.y - source.y) === spacing)
    if (!choices.length) { frontier.splice(index, 1); continue }
    const room = choices[pick(choices.length)]
    room.parent = source.id
    room.depth = source.depth + 1
    source.exits.push(room.id)
    frontier.push(room.id)
    if (room.depth > rooms[boss].depth) boss = room.id
  }
  const path = [boss]
  while (path[0]) path.unshift(rooms[path[0]].parent)
  for (const room of rooms.slice(1)) {
    room.kind = room.id === boss ? 'boss' : room.id === rooms[boss].parent ? 'spring'
      : !room.exits.length ? 'loot' : contents(2) ? 'bat' : 'mite'
  }
  // Every main path crosses a brood nest; side routes may contain more.
  for (const r of rooms) if (r.kind==='mite' && r.depth%3===0) r.kind='swarm'
  rooms[path[1]].kind='swarm'
  return { rooms, path, boss, biome }
}

// Mark just the ancestor chains needed for the chosen chests; clear a room once even on return.
function plan({ rooms, path }, route) {
  const selected = new Set(path)
  const chests = rooms.filter(r => r.kind === 'loot')
  const branchLength = r => selected.has(r.id) ? 0 : 1 + branchLength(rooms[r.parent])
  if (route === 1) chests.sort((a, b) => branchLength(a) - branchLength(b))
  for (let r of chests.slice(0, route === 2 ? chests.length : route)) {
    while (!selected.has(r.id)) { selected.add(r.id); r = rooms[r.parent] }
  }
  const steps = []
  function visit(id) {
    steps.push(id)
    for (const next of rooms[id].exits) {
      if (selected.has(next) && !path.includes(next)) { visit(next); steps.push(id) }
    }
  }
  path.forEach(visit)
  return steps
}

export const packs = {
  swarm: { name:'Seittiparvi', count:8, hp:9, spread:4, power:4, roll:4, period:2400, stagger:235 },
  bat: { name:'Yösiivet', count:2, hp:18, spread:6, power:14, roll:8, period:1850, stagger:580 },
  mite: { name:'Seittivahdit', count:3, hp:17, spread:6, power:11, roll:8, period:2100, stagger:510 },
  boss: { name:bossName, count:1, hp:164, spread:15, power:25, roll:11, period:1160, stagger:0 },
}

// Keep these rehearsals local. Only the identity and art come from the raid catalogue.
export const biomes = {
  vault: { name:'Seittiholvi', width:5, height:4, salt:0, boss:officialRaidBosses.spider,
    toward:'Kohti pesää', packs },
  forest: { name:'Sarvilehto', width:4, height:5, salt:0xfef6, boss:officialRaidBosses.minotaur,
    toward:'Kohti pyhää lehtoa', packs:{
      swarm:{...packs.swarm, name:'Pistoparvi', hp:8, period:1920, stagger:190},
      bat:{...packs.bat, name:'Kuukiitäjät', hp:21, period:2140},
      mite:{...packs.mite, name:'Kärpässienet', hp:19, power:10, period:2350},
      boss:{...packs.boss, name:officialRaidBosses.minotaur.name, hp:182, power:34, period:1640},
    } },
  desert: { name:'Auringonhauta', width:6, height:3, salt:0x5a4d, boss:officialRaidBosses.sandworm,
    toward:'Kohti hiekkakuilua', packs:{
      swarm:{...packs.swarm, name:'Skarabeet', hp:10, period:2640, power:3},
      bat:{...packs.bat, name:'Korppisiivet', hp:17, power:15, period:1730},
      mite:{...packs.mite, name:'Skorpionit', hp:16, power:14, stagger:570},
      boss:{...packs.boss, name:officialRaidBosses.sandworm.name, hp:153, power:22, period:950},
    } },
}

/**
 * @param {number} seed
 * @param {number} [route]
 * @param {string} [name]
 * @param {{ tier?: 1 | 2 | 3; roster?: Array<{ name: string; hp: number; power: number; armor?: number; tier?: number; windup: number; period: number; color: string }> }} [options]
 */
export function simulate(seed, route = 1, name = 'vault', options = undefined) {
  /** @type {Array<{ name: string; hp: number; power: number; armor?: number; tier?: number; windup: number; period: number; color: string }>} */
  const roster = Array.isArray(options?.roster) && options.roster.length ? options.roster : party
  const tier = options?.tier === 2 || options?.tier === 3 ? options.tier : options?.tier === 1 ? 1 : 0
  const tierRule = tier ? DUNGEON_TIER_RULES[tier] : null
  const hpMult = tierRule ? tierRule.hpMult : 1
  const dmgMult = tierRule ? tierRule.dmgMult : 1
  const map = maze(seed,name), itinerary = plan(map, route)
  const region = biomes[map.biome]
  const hp = roster.map(hero => hero.hp)
  const visited = new Set()
  /** @type {Array<{start:number, end:number, kind:string, text:string, room:number, from:number, depth:number,
   * hp:number[], cents:number, shares:number[], chests:number, foe:string, enemyHp:number, maxHp:number, actor:number, amount:number, units:number[], unit:number, hits:{unit:number,damage:number}[]}>} */
  const events = []
  const shares=roster.map(()=>0)
  let time = 0, chests = 0, room = 0, depth = 0, enemyHp = 0, maxHp = 0, foe = ''
  /** @type {number[]} */
  let units = []
  function emit(kind, text, duration, actor = -1, amount = 0, from = room, unit = -1, hits = []) {
    events.push({ start: time, end: time += duration, kind, text, room, from, depth,
      hp: hp.slice(), cents:chests*chestCents, shares:shares.slice(), chests, foe, enemyHp, maxHp, actor, amount, unit, units:units.slice(), hits })
  }
  function heal(amount) {
    let restored = 0
    hp.forEach((v, i) => {
      if (!v) return
      const scaled = tier ? Math.round(amount * (1 + (tier - 1) * 0.35)) : amount
      hp[i] = Math.min(v + scaled, roster[i].hp)
      restored += hp[i] - v
    })
    return restored
  }
  function fight(kind, roll) {
    const boss = kind === 'boss'
    const pack = region.packs[kind]
    foe = tier ? `${pack.name} (T${tier})` : pack.name
    units = Array.from({length:pack.count},()=>Math.max(1, Math.round((pack.hp+roll(pack.spread)) * hpMult)))
    maxHp = enemyHp = units.reduce((a,b)=>a+b,0)
    // Every creature owns a recovery clock. Break simultaneous contacts by stable slot ID.
    const queue = roster.flatMap((hero, i) => hp[i] ? [{ actor:i, unit:-1, due: hero.windup + roll(280), period:hero.period }] : [])
    units.forEach((_,unit)=>queue.push({actor:-1, unit, due:670 + unit*pack.stagger + roll(boss?1200:760), period:pack.period+roll(150)}))
    const byTime = (a,b) => a.due-b.due || a.actor-b.actor || a.unit-b.unit
    queue.sort(byTime)
    emit('encounter', `${foe} lähestyy`, queue[0].due)
    while (enemyHp && hp.some(Boolean)) {
      const action = queue.shift(), at = action.due, attacking = action.actor>=0
      const alive = hp.flatMap((v,i)=>v?[i]:[])
      const i = attacking ? action.actor : alive[roll(alive.length)]
      const unit = attacking ? units.findIndex(v=>v>0) : action.unit
      const hits = []
      let damage = 0
      if (attacking) {
        // Spill a single blow's remaining energy into adjacent living minions, never a corpse.
        let power = roster[i].power + roll(10)
        for (let j=unit; j<units.length && power>0 && hits.length<3; j++) {
          if (!units[j]) continue
          const dealt = Math.min(power,units[j])
          hits.push({unit:j,damage:dealt})
          units[j]-=dealt; power-=dealt; damage+=dealt
        }
        enemyHp-=damage
      } else {
        const raw = Math.round((pack.power + roll(pack.roll)) * dmgMult)
        const mitigated = Math.max(tier ? 4 : 1, raw - (roster[i].armor ?? 0))
        damage = Math.min(hp[i], mitigated)
        hp[i]-=damage
      }
      action.due+=action.period
      queue.push(action)
      for(let j=queue.length-1;j>=0;j--) {
        const q=queue[j]
        if (!(q.actor<0 ? units[q.unit] : hp[q.actor])) queue.splice(j,1)
      }
      queue.sort(byTime)
      const delay = enemyHp && hp.some(Boolean) ? Math.max(1,queue[0].due-at) : 660
      if (attacking) emit('strike', `${roster[i].name} osuu · −${damage}`,delay,i,damage,room,unit,hits)
      else emit('hurt',hp[i]?`${roster[i].name} · −${damage}`:`${roster[i].name} kaatui`,delay,i,damage,room,unit)
    }
    if (!enemyHp && !boss) emit('clear', `${foe} kukistui`, 720)
  }
  emit('entry', tier ? `Tier ${tier} alkaa` : 'Retki alkaa', 1100)
  for (const id of itinerary.slice(1)) {
    const from = room
    room = id
    const r = map.rooms[id], back = visited.has(id) || id === 0
    const side = !map.path.includes(id)
    foe = ''; enemyHp = maxHp = 0; units = []
    emit('walk', back ? 'Takaisin risteykseen' : side ? 'Sivupolulle' : region.toward, 2550, -1, 0, from)
    if (back) continue
    if (!side) depth = r.depth
    visited.add(id)
    const roll = dice(seed ^ region.salt ^ Math.imul(id, 0x45d9f3b) ^ (tier * 0x9e3779b1))
    if (r.kind === 'loot') {
      emit('open', 'Arkku avautuu', 1060)
      splitChest(shares.length,chests).forEach((value,i)=>{shares[i]+=value})
      chests++
      const restored = heal(12)
      emit('loot', `Ryhmälle +${coins(chestCents)} kolikkoa${restored ? ` · +${restored} HP` : ''}`, 1900, -1, chestCents)
    } else if (r.kind === 'spring') {
      const restored = heal(24)
      emit('heal', restored ? `Ryhmälle +${restored} HP` : 'Ryhmä on täysissä voimissa', 1850)
    } else fight(r.kind, roll)
    if (!hp.some(Boolean)) break
  }
  const won = hp.some(Boolean)
  emit(won ? 'win' : 'loss', won ? `${region.boss.name}${tier ? ` (Tier ${tier})` : ''} kukistui!` : `Ryhmä kaatui · ${foe}`, 5000)
  return { ...map, seed, route, tier, roster, events, duration: time, won }
}

const STAGE_BIOMES = ['vault', 'forest', 'desert']

/** Run 1..maxTier escalating dungeon stages with a 1-6 player roster. Stops early if the party wipes on any tier. */
export function simulateTieredRun({ seed, route = 1, biome = 'vault', maxTier = 1, roster }) {
  const clampedTier = Math.max(1, Math.min(3, Math.round(Number(maxTier) || 1)))
  const startIdx = Math.max(0, STAGE_BIOMES.indexOf(biomeId(biome)))
  const stages = []
  let totalDuration = 0
  let clearedTiers = 0
  let totalShares = roster.map(() => 0)
  for (let t = 1; t <= clampedTier; t++) {
    const stageBiome = STAGE_BIOMES[(startIdx + t - 1) % STAGE_BIOMES.length]
    const stageSeed = (seed + (t - 1) * 97) >>> 0
    const run = simulate(stageSeed, route, stageBiome, { tier: t, roster })
    stages.push({
      tier: t,
      biome: stageBiome,
      seed: stageSeed,
      startOffset: totalDuration,
      duration: run.duration,
      won: run.won,
      chestShares: run.events[run.events.length - 1]?.shares ?? roster.map(() => 0),
    })
    totalDuration += run.duration
    const lastShares = run.events[run.events.length - 1]?.shares ?? []
    totalShares = totalShares.map((v, i) => v + (lastShares[i] ?? 0))
    if (run.won) clearedTiers = t
    else break
  }
  return {
    seed,
    route,
    biome: biomeId(biome),
    maxTier: clampedTier,
    clearedTiers,
    won: clearedTiers === clampedTier,
    totalDuration,
    chestShares: totalShares,
    stages,
  }
}

// Absolute time makes play, seek, skipped frames and replay agree on the same result.
/** @param {ReturnType<typeof simulate>} run @param {number} ms */
export function eventAt(run, ms) {
  return run.events.find(e => e.end > ms) ?? run.events[run.events.length - 1]
}
