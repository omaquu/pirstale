import { starterHero } from '../cards/heroes.mjs'
import { officialRaidBosses } from '../cards/raidBosses.mjs'
import { chestRiseEnd, seaChestLid } from '../overlay/ikiTurso/cinematic.js'
import { smooth } from './movement.mjs'

export const party = [
  { name: 'Vesper', hp: 116, power: 23, windup: 820, period: 3240, color: '#91cdff' },
  { name: starterHero.name, hp: 82, power: 31, windup: 1790, period: 3680, color: '#dcabff' },
  { name: 'Astra', hp: 88, power: 20, windup: 2630, period: 2920, color: '#72efd7' },
]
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

export function simulate(seed, route = 1, name = 'vault') {
  const map = maze(seed,name), itinerary = plan(map, route)
  const region = biomes[map.biome]
  const hp = party.map(hero => hero.hp)
  const visited = new Set()
  /** @type {Array<{start:number, end:number, kind:string, text:string, room:number, from:number, depth:number,
   * hp:number[], cents:number, shares:number[], chests:number, foe:string, enemyHp:number, maxHp:number, actor:number, amount:number, units:number[], unit:number, hits:{unit:number,damage:number}[]}>} */
  const events = []
  const shares=party.map(()=>0)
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
      hp[i] = Math.min(v + amount, party[i].hp)
      restored += hp[i] - v
    })
    return restored
  }
  function fight(kind, roll) {
    const boss = kind === 'boss'
    const pack = region.packs[kind]
    foe = pack.name
    units = Array.from({length:pack.count},()=>pack.hp+roll(pack.spread))
    maxHp = enemyHp = units.reduce((a,b)=>a+b,0)
    // Every creature owns a recovery clock. Break simultaneous contacts by stable slot ID.
    const queue = party.flatMap((hero, i) => hp[i] ? [{ actor:i, unit:-1, due: hero.windup + roll(280), period:hero.period }] : [])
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
        let power = party[i].power + roll(10)
        for (let j=unit; j<units.length && power>0 && hits.length<3; j++) {
          if (!units[j]) continue
          const dealt = Math.min(power,units[j])
          hits.push({unit:j,damage:dealt})
          units[j]-=dealt; power-=dealt; damage+=dealt
        }
        enemyHp-=damage
      } else {
        damage = Math.min(hp[i],pack.power+roll(pack.roll))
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
      if (attacking) emit('strike', `${party[i].name} osuu · −${damage}`,delay,i,damage,room,unit,hits)
      else emit('hurt',hp[i]?`${party[i].name} · −${damage}`:`${party[i].name} kaatui`,delay,i,damage,room,unit)
    }
    if (!enemyHp && !boss) emit('clear', `${foe} kukistui`, 720)
  }
  emit('entry', 'Retki alkaa', 1100)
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
    const roll = dice(seed ^ region.salt ^ Math.imul(id, 0x45d9f3b))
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
  emit(won ? 'win' : 'loss', won ? `${region.boss.name} kukistui!` : `Ryhmä kaatui · ${foe}`, 5000)
  return { ...map, seed, route, events, duration: time, won }
}

// Absolute time makes play, seek, skipped frames and replay agree on the same result.
/** @param {ReturnType<typeof simulate>} run @param {number} ms */
export function eventAt(run, ms) {
  return run.events.find(e => e.end > ms) ?? run.events[run.events.length - 1]
}
