import { starterHero } from '../cards/heroes.mjs'
import { officialRaidBosses } from '../cards/raidBosses.mjs'

export const party = [
  { name: 'Vesper', hp: 116, power: 23, windup: 820, period: 3240, color: '#91cdff' },
  { name: starterHero.name, hp: 82, power: 31, windup: 1790, period: 3680, color: '#dcabff' },
  { name: 'Astra', hp: 88, power: 20, windup: 2630, period: 2920, color: '#72efd7' },
]
export const routes = ['Suorin reitti', 'Yksi aarre', 'Kaikki aarteet']
export const spacing = 5
export const bossName = officialRaidBosses.spider.name
const width = 5, height = 4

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
export function maze(seed) {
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
  return { rooms, path, boss }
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

export function simulate(seed, route = 1) {
  const map = maze(seed), itinerary = plan(map, route)
  const hp = party.map(hero => hero.hp)
  const visited = new Set()
  /** @type {Array<{start:number, end:number, kind:string, text:string, room:number, from:number, depth:number,
   * hp:number[], gold:number, chests:number, foe:string, enemyHp:number, maxHp:number, actor:number, amount:number}>} */
  const events = []
  let time = 0, gold = 0, chests = 0, room = 0, depth = 0, enemyHp = 0, maxHp = 0, foe = ''
  function emit(kind, text, duration, actor = -1, amount = 0, from = room) {
    events.push({ start: time, end: time += duration, kind, text, room, from, depth,
      hp: hp.slice(), gold, chests, foe, enemyHp, maxHp, actor, amount })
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
    foe = boss ? bossName : kind === 'bat' ? 'Yösiipi' : 'Seittivahti'
    maxHp = enemyHp = (boss ? 164 : kind === 'bat' ? 34 : 51) + roll(15)
    // Independent recovery clocks, not alternate turns. A slot never waits for the other side.
    const queue = party.flatMap((hero, i) => hp[i] ? [{ actor:i, due: hero.windup + roll(280), period:hero.period }] : [])
    queue.push({ actor:-1, due: 540 + roll(1400), period:boss ? 1160 : 1320 })
    const byTime = (a, b) => a.due - b.due || a.actor - b.actor
    queue.sort(byTime)
    emit('encounter', `${foe} lähestyy`, queue[0].due)
    while (enemyHp && hp.some(Boolean)) {
      const action = queue.shift()
      const at = action.due
      const attacking = action.actor >= 0
      const alive = hp.flatMap((v, i) => v ? [i] : [])
      const i = attacking ? action.actor : alive[roll(alive.length)]
      const damage = attacking ? Math.min(enemyHp, party[i].power + roll(10)) : Math.min(hp[i], (boss ? 24 : 14) + roll(11))
      if (attacking) enemyHp -= damage
      else {
        hp[i] -= damage
        const nextAttack = queue.findIndex(q => q.actor === i)
        if (!hp[i] && nextAttack !== -1) queue.splice(nextAttack, 1)
      }
      action.due += action.period
      queue.push(action)
      queue.sort(byTime)
      // Resolve ties deterministically within the same simulation tick.
      const delay = enemyHp && hp.some(Boolean) ? Math.max(1, queue[0].due - at) : 660
      if (attacking) emit('strike', `${party[i].name} osuu · −${damage}`, delay, i, damage)
      else emit('hurt', hp[i] ? `${party[i].name} · −${damage} HP` : `${party[i].name} kaatui`, delay, i, damage)
    }
    if (!enemyHp && !boss) emit('clear', `${foe} kukistui`, 720)
  }
  emit('entry', 'Retki alkaa', 1100)
  for (const id of itinerary.slice(1)) {
    const from = room
    room = id
    const r = map.rooms[id], back = visited.has(id) || id === 0
    const side = !map.path.includes(id)
    foe = ''; enemyHp = maxHp = 0
    emit('walk', back ? 'Takaisin risteykseen' : side ? 'Sivupolulle' : 'Kohti pesää', 2550, -1, 0, from)
    if (back) continue
    if (!side) depth = r.depth
    visited.add(id)
    const roll = dice(seed ^ Math.imul(id, 0x45d9f3b))
    if (r.kind === 'loot') {
      const amount = 8 + roll(13)
      gold += amount; chests++
      const restored = heal(12)
      emit('loot', `+${amount} kultaa${restored ? ` · ryhmälle +${restored} HP` : ''}`, 1900, -1, amount)
    } else if (r.kind === 'spring') {
      const restored = heal(24)
      emit('heal', restored ? `Ryhmälle +${restored} HP` : 'Ryhmä on täysissä voimissa', 1850)
    } else fight(r.kind, roll)
    if (!hp.some(Boolean)) break
  }
  const won = hp.some(Boolean)
  emit(won ? 'win' : 'loss', won ? `${bossName} kukistui!` : `Ryhmä kaatui · ${foe}`, 5000)
  return { ...map, seed, route, events, duration: time, won }
}

// Absolute time makes play, seek, skipped frames and replay agree on the same result.
/** @param {ReturnType<typeof simulate>} run @param {number} ms */
export function eventAt(run, ms) {
  return run.events.find(e => e.end > ms) ?? run.events[run.events.length - 1]
}
