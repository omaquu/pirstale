import { drawHero, heroUltimateOf, lilithHero, starterHero, tiers } from '../src/cards/heroes.mjs'
import {
  allConsumables,
  cardStats,
  conditionOf,
  freshCondition,
  maxUses,
  practiceMaxHealth,
  rarity,
  readDraft,
  starterDraft,
  ultGainCrit,
  ultGainDamaged,
  ultGainHit,
  ultMax,
} from '../src/cards/equipment.mjs'

const isKey = (value) => typeof value === 'string' && /^[a-f\d-]{36}$/i.test(value)
const nextId = () => crypto.randomUUID()

export const bosses = {
  warden: { id: 'warden', name: 'Luuvartija', baseHp: 115, perSlotHp: 72 },
  spider: { id: 'spider', name: 'Varjolukki', baseHp: 125, perSlotHp: 78 },
  ember: { id: 'ember', name: 'Tuhkakuningas', baseHp: 145, perSlotHp: 88 },
}

export function bossHpFor(bossId, slotCount) {
  const boss = bosses[bossId] ?? bosses.warden
  return boss.baseHp + Math.max(0, slotCount - 1) * boss.perSlotHp
}

const botTemplates = [
  {
    player: 'LilithGoth',
    weapon: 'wand',
    background: 'goth',
    parts: { wings: 'bat', clothing: 'hoodie', ears: 'cat', glasses: null, tail: null },
    hero: { id: 'bot-1', name: 'Lilith', tier: 4, prefix: 0, suffix: 1, skill: 'nova', affinity: 'Taikuri' },
  },
  {
    player: 'Ketunhäntä',
    weapon: 'bow',
    background: 'forest',
    parts: { wings: null, clothing: 'hoodie', ears: 'fox', glasses: 'visor', tail: 'tail' },
    hero: { id: 'bot-2', name: 'Lyra', tier: 4, prefix: 0, suffix: 2, skill: 'nova', affinity: 'Jousiampuja' },
  },
  {
    player: 'Vespera',
    weapon: 'shield',
    background: 'moon',
    parts: { wings: 'bat', clothing: 'armor', ears: 'horns', glasses: null, tail: null },
    hero: { id: 'bot-3', name: 'Vesper', tier: 3, prefix: 0, suffix: 1, skill: '', affinity: 'Tankki' },
  },
  {
    player: 'Aamunkajo',
    weapon: 'relic',
    background: 'sun',
    parts: { wings: 'angel', clothing: 'armor', ears: null, glasses: null, tail: null },
    hero: { id: 'bot-4', name: 'Astra', tier: 5, prefix: 1, suffix: 0, skill: 'aura', affinity: 'Parantaja' },
  },
  {
    player: 'Kuunkipinä',
    weapon: 'blade',
    background: 'sun',
    parts: { wings: 'angel', clothing: 'hoodie', ears: 'cat', glasses: 'visor', tail: 'tail' },
    hero: { id: 'bot-5', name: 'Mira', tier: 3, prefix: 2, suffix: 2, skill: '', affinity: 'Lähitaistelija' },
  },
]

function drawPack(unique) {
  const pool = allConsumables.filter(({ id }) => !unique.includes(id))
  const loot = []
  while (loot.length < 3 && pool.length) {
    const weights = pool.map(({ id }) => ({ regular: 16, legendary: 2, unique: 1 })[rarity(id)])
    let roll = Math.random() * weights.reduce((sum, weight) => sum + weight, 0)
    const index = weights.findIndex((weight) => (roll -= weight) < 0)
    loot.push(pool.splice(index, 1)[0].id)
  }
  return loot
}

export function makeIdleRound(bossId = 'warden') {
  const boss = bosses[bossId] ?? bosses.warden
  return {
    id: nextId(),
    phase: 'IDLE',
    bossId: boss.id,
    bossName: boss.name,
    bossMaxHp: practiceMaxHealth,
    bossHp: practiceMaxHealth,
    startedAt: 0,
    phaseEndsAt: 0,
    winner: null,
    slots: [],
    timeline: [],
  }
}

export function makeInitialTableState() {
  return {
    version: 6,
    run: nextId(),
    revision: 0,
    bossId: 'warden',
    round: makeIdleRound('warden'),
    draft: null,
    condition: freshCondition,
    hit: null,
    opening: null,
    pendingOutcomes: {},
  }
}

export function publicTableState(state) {
  const { pendingOutcomes: _pending, ...pub } = state
  return pub
}

export function normalizeProfile(saved) {
  const base = saved ?? { packs: 1, unique: [], lastPack: null }
  const baseCondition = { ...freshCondition, ...(base.condition ?? {}) }
  const baseHeroes = Array.isArray(base.heroes)
    ? base.heroes.map((row) => ({ ...row, condition: { ...freshCondition, ...(row.condition ?? {}) } }))
    : [{ hero: starterHero, draft: starterDraft, condition: baseCondition }]
  if (!baseHeroes.some((row) => row.hero?.id === 'lilith')) {
    baseHeroes.push({
      hero: lilithHero,
      draft: { ...starterDraft, background: 'goth', weapon: 'wand', hero: lilithHero },
      condition: { ...freshCondition },
    })
  }
  return {
    characterPacks: 1,
    active: 'starter',
    ...base,
    condition: baseCondition,
    heroes: baseHeroes,
  }
}

function selected(profile) {
  return profile.heroes.find((row) => row.hero.id === profile.active) ?? profile.heroes[0]
}

function privateData(profile) {
  const row = selected(profile)
  return {
    packs: profile.packs,
    characterPacks: profile.characterPacks,
    active: profile.active,
    heroes: profile.heroes,
    ownDraft: row.draft,
    ownCondition: row.condition,
  }
}

function withCard(profile, draft, condition) {
  return {
    ...profile,
    condition,
    heroes: profile.heroes.map((row) => (row.hero.id === profile.active ? { ...row, draft, condition } : row)),
  }
}

export function resolveBattle(round) {
  const timeline = []
  const sim = round.slots.map((slot) => ({
    slot,
    stats: cardStats(slot.draft),
    hero: slot.draft.hero ?? starterHero,
    hp: slot.startHp,
    maxHp: slot.maxHp,
    ult: slot.startUlt,
    hits: slot.condition.spent ?? 0,
    frozen: false,
    stunned: false,
    webbedTurns: 0,
    burningTurns: 0,
    buffAtk: 0,
    buffShield: 0,
    buffCrit: 0,
  }))

  const labelOf = (a) => a.slot.draft.player || a.hero.name || 'Sankari'
  const pickTankOr = (living, fallback) => {
    const tanks = living.filter((s) => s.stats.role === 'Tankki').sort((a, b) => b.hp - a.hp)
    if (tanks.length) return { target: tanks[0], taunted: true }
    return { target: fallback, taunted: false }
  }
  const mitigateBossHit = (target, rawDmg) => {
    const effShield = target.stats.shield + target.buffShield
    let dmg = Math.max(2, Math.round(rawDmg - effShield * 0.72))
    const guarded = target.stats.role === 'Tankki'
    if (guarded) dmg = Math.max(2, Math.round(dmg * 0.55))
    return { dmg, guarded }
  }

  let bossHp = round.bossMaxHp
  for (let i = 0; i < sim.length; i++) {
    timeline.push({
      id: nextId(),
      atMs: 300 + i * 260,
      kind: 'reveal',
      slotId: sim[i].slot.id,
      slotHp: sim[i].hp,
      ultAfter: sim[i].ult,
      bossHp,
    })
  }

  let cursor = 900 + sim.length * 260
  const maxRounds = 5
  let bossTurnCount = 0
  let winner = null

  for (let turn = 0; turn < maxRounds && bossHp > 0; turn++) {
    const order = [...sim].filter((a) => a.hp > 0).sort((a, b) => b.stats.speed - a.stats.speed)
    if (!order.length) {
      winner = 'boss'
      break
    }

    for (let idx = 0; idx < order.length; idx++) {
      const actor = order[idx]
      if (actor.hp <= 0 || bossHp <= 0) continue

      if (actor.burningTurns > 0) {
        actor.burningTurns = Math.max(0, actor.burningTurns - 1)
        const burnDmg = actor.stats.role === 'Tankki' ? 5 : 7
        actor.hp = Math.max(0, actor.hp - burnDmg)
        timeline.push({
          id: nextId(),
          atMs: cursor,
          kind: 'burn_tick',
          slotId: actor.slot.id,
          damage: burnDmg,
          burning: actor.burningTurns > 0 && actor.hp > 0,
          burningTurns: actor.burningTurns,
          slotHp: actor.hp,
          bossHp,
          ticker: `🔥 ${labelOf(actor)} kärsii polttomerkistä (-${burnDmg} HP)`,
        })
        if (actor.hp === 0) {
          timeline.push({ id: nextId(), atMs: cursor + 460, kind: 'card_down', targetId: actor.slot.id, slotHp: 0, bossHp })
          cursor += 1100
          continue
        }
        cursor += 950
      }

      if (actor.frozen) {
        actor.frozen = false
        timeline.push({
          id: nextId(),
          atMs: cursor,
          kind: 'frozen_skip',
          slotId: actor.slot.id,
          slotHp: actor.hp,
          bossHp,
          ticker: `❄ ${labelOf(actor)} on jäätynyt — vuoro ohitettu`,
        })
        cursor += 1450
        continue
      }

      if (actor.stunned) {
        actor.stunned = false
        timeline.push({
          id: nextId(),
          atMs: cursor,
          kind: 'stun_skip',
          slotId: actor.slot.id,
          slotHp: actor.hp,
          bossHp,
          ticker: `★ ${labelOf(actor)} on tainnutettu — vuoro ohitettu`,
        })
        cursor += 1350
        continue
      }

      const useUlt = actor.ult >= ultMax
      timeline.push({
        id: nextId(),
        atMs: cursor,
        kind: 'charge',
        slotId: actor.slot.id,
        weapon: actor.slot.draft.weapon,
        ultimate: useUlt,
        slotHp: actor.hp,
        bossHp,
      })
      cursor += 1150

      if (useUlt) {
        const ultBefore = actor.ult
        actor.ult = 0
        const ultDef = heroUltimateOf(actor.hero.name)
        if (ultDef.kind === 'buff' || ultDef.kind === 'heal_buff') {
          const livingAllies = sim.filter((s) => s.hp > 0)
          const allyHits = []
          for (const ally of livingAllies) {
            if (ultDef.buffAttack) ally.buffAtk += ultDef.buffAttack
            if (ultDef.buffShield) ally.buffShield += ultDef.buffShield
            if (ultDef.buffCrit) ally.buffCrit += ultDef.buffCrit
            if (ultDef.cleanse) {
              ally.frozen = false
              ally.stunned = false
              ally.webbedTurns = 0
              ally.burningTurns = 0
            }
            let healedAmt = 0
            if (ultDef.healAll) {
              healedAmt = Math.min(ultDef.healAll, ally.maxHp - ally.hp)
              ally.hp += healedAmt
            }
            allyHits.push({ targetId: ally.slot.id, damage: -healedAmt, slotHp: ally.hp, ultAfter: ally.ult })
          }
          timeline.push({
            id: nextId(),
            atMs: cursor,
            kind: 'buff_ultimate',
            slotId: actor.slot.id,
            weapon: actor.slot.draft.weapon,
            ultName: ultDef.name,
            buffText: ultDef.buffText,
            healed: ultDef.healAll ?? 0,
            ultBefore,
            ultAfter: 0,
            ultGain: 0,
            slotHp: actor.hp,
            bossHp,
            hits: allyHits,
            ticker: `⚡ ${labelOf(actor)} käytti: ${ultDef.name}!`,
          })
        } else {
          const effAtk = actor.stats.attack + actor.buffAtk
          const raw = Math.round(effAtk * (ultDef.damageMult ?? 2.25) + actor.hero.tier * 4 + (actor.hero.skill === 'nova' ? 14 : 0))
          const damage = Math.min(bossHp, raw)
          bossHp -= damage
          timeline.push({
            id: nextId(),
            atMs: cursor,
            kind: 'ultimate',
            slotId: actor.slot.id,
            weapon: actor.slot.draft.weapon,
            ultName: ultDef.name,
            damage,
            critical: true,
            ultBefore,
            ultAfter: 0,
            ultGain: 0,
            slotHp: actor.hp,
            bossHp,
            ticker: `⚡ ${labelOf(actor)}: ${ultDef.name} → -${damage} HP!`,
          })
          if (actor.slot.draft.weapon === 'relic' && actor.stats.heal > 0) {
            const patient = [...sim].filter((s) => s.hp > 0).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]
            if (patient) {
              const healed = Math.min(Math.round(actor.stats.heal * 1.4), patient.maxHp - patient.hp)
              if (healed > 0) {
                patient.hp += healed
                timeline.push({
                  id: nextId(),
                  atMs: cursor + 340,
                  kind: 'heal',
                  slotId: actor.slot.id,
                  targetId: patient.slot.id,
                  healed,
                  slotHp: patient.hp,
                  bossHp,
                })
              }
            }
          }
        }
      } else {
        const effCrit = Math.min(95, actor.stats.critical + actor.buffCrit)
        const critical = Math.random() * 100 < effCrit
        const nova = actor.hero.skill === 'nova' && (actor.hits + 1) % 3 === 0
        actor.hits += 1
        const webbedNow = actor.webbedTurns > 0
        const webMult = webbedNow ? 0.6 : 1
        if (webbedNow) actor.webbedTurns = Math.max(0, actor.webbedTurns - 1)
        const base = Math.max(2, Math.round((actor.stats.attack + actor.buffAtk + (nova ? 12 + actor.hero.tier * 2 : 0)) * webMult))
        const damage = Math.min(bossHp, critical ? Math.round(base * 1.5) : base)
        bossHp -= damage
        const ultBefore = actor.ult
        const ultGain = critical ? ultGainCrit : ultGainHit
        actor.ult = Math.min(ultMax, actor.ult + ultGain)
        timeline.push({
          id: nextId(),
          atMs: cursor,
          kind: 'attack',
          slotId: actor.slot.id,
          weapon: actor.slot.draft.weapon,
          damage,
          critical,
          nova,
          webbed: webbedNow,
          webbedTurns: actor.webbedTurns,
          ultBefore,
          ultAfter: actor.ult,
          ultGain,
          slotHp: actor.hp,
          bossHp,
          ticker: critical ? `💥 ${labelOf(actor)} KRIITTINEN isku (-${damage} HP)!` : undefined,
        })
        if (actor.slot.draft.weapon === 'relic' && actor.stats.heal > 0) {
          const patient = [...sim].filter((s) => s.hp > 0).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]
          if (patient) {
            const healed = Math.min(actor.stats.heal, patient.maxHp - patient.hp)
            if (healed > 0) {
              patient.hp += healed
              timeline.push({
                id: nextId(),
                atMs: cursor + 340,
                kind: 'heal',
                slotId: actor.slot.id,
                targetId: patient.slot.id,
                healed,
                slotHp: patient.hp,
                bossHp,
                ticker: `💚 ${labelOf(actor)} paransi: ${labelOf(patient)} +${healed} HP`,
              })
            }
          }
        }
      }

      cursor += 1600
      if (bossHp <= 0) {
        winner = 'party'
        timeline.push({
          id: nextId(),
          atMs: cursor,
          kind: 'boss_down',
          bossHp: 0,
          ticker: `🏆 ${round.bossName} kukistettu!`,
        })
        break
      }

      const counterStep = sim.length <= 2 ? 1 : 2
      if (idx % counterStep === 0 || idx === order.length - 1) {
        const living = sim.filter((s) => s.hp > 0)
        if (living.length) {
          bossTurnCount += 1
          const pattern = bossTurnCount % 3

          if (round.bossId === 'ember') {
            if (pattern === 1) {
              const fallback = [...living].sort((a, b) => b.hp - a.hp)[0]
              const { target, taunted } = pickTankOr(living, fallback)
              const raw = 28 + sim.length * 3.2
              const { dmg, guarded } = mitigateBossHit(target, raw)
              target.hp = Math.max(0, target.hp - dmg)
              const ultBefore = target.ult
              target.ult = Math.min(ultMax, target.ult + ultGainDamaged + (guarded ? 8 : 0))
              timeline.push({
                id: nextId(),
                atMs: cursor,
                kind: 'ember_cleave',
                targetId: target.slot.id,
                damage: dmg,
                guarded,
                taunted,
                ultBefore,
                ultAfter: target.ult,
                ultGain: target.ult - ultBefore,
                slotHp: target.hp,
                bossHp,
                ticker: guarded
                  ? `🛡 ${labelOf(target)} torjui Tuhkakuninkaan Laavamurskan (-${dmg} HP)!`
                  : `⚔ Tuhkakuningas: Laavamurska → ${labelOf(target)} (-${dmg} HP)!`,
              })
              if (target.hp === 0) {
                timeline.push({ id: nextId(), atMs: cursor + 540, kind: 'card_down', targetId: target.slot.id, slotHp: 0, bossHp })
              }
              cursor += 2050
            } else if (pattern === 2) {
              const unburned = living.filter((s) => s.burningTurns === 0)
              const target = unburned[bossTurnCount % unburned.length] ?? living[idx % living.length]
              const { dmg, guarded } = mitigateBossHit(target, 14 + sim.length * 1.4)
              target.hp = Math.max(0, target.hp - dmg)
              const ultBefore = target.ult
              target.ult = Math.min(ultMax, target.ult + ultGainDamaged)
              if (target.hp > 0) target.burningTurns = 2
              timeline.push({
                id: nextId(),
                atMs: cursor,
                kind: 'ember_burn',
                targetId: target.slot.id,
                damage: dmg,
                guarded,
                burning: target.hp > 0,
                burningTurns: target.burningTurns,
                ultBefore,
                ultAfter: target.ult,
                ultGain: target.ult - ultBefore,
                slotHp: target.hp,
                bossHp,
                ticker: `🔥 Tuhkakuningas polttomerkitsi: ${labelOf(target)} palaa 2 vuoroa!`,
              })
              if (target.hp === 0) {
                timeline.push({ id: nextId(), atMs: cursor + 520, kind: 'card_down', targetId: target.slot.id, slotHp: 0, bossHp })
              }
              cursor += 2050
            } else {
              const novaHits = []
              for (let rIdx = 0; rIdx < living.length; rIdx++) {
                const target = living[rIdx]
                const { dmg, guarded } = mitigateBossHit(target, 16 + sim.length * 1.3)
                target.hp = Math.max(0, target.hp - dmg)
                target.ult = Math.min(ultMax, target.ult + ultGainDamaged)
                const ignited = target.hp > 0 && rIdx === 0
                if (ignited) target.burningTurns = Math.max(target.burningTurns, 2)
                novaHits.push({ targetId: target.slot.id, damage: dmg, slotHp: target.hp, ultAfter: target.ult, burning: ignited, guarded })
              }
              timeline.push({
                id: nextId(),
                atMs: cursor,
                kind: 'ember_nova',
                hits: novaHits,
                bossHp,
                ticker: `🌋 Tuhkakuningas laukaisi Tulimyrskyn koko areenalle!`,
              })
              for (const h of novaHits) {
                if (h.slotHp === 0) {
                  timeline.push({ id: nextId(), atMs: cursor + 600, kind: 'card_down', targetId: h.targetId, slotHp: 0, bossHp })
                }
              }
              cursor += 2250
            }
          } else if (round.bossId === 'spider') {
            if (pattern === 1) {
              const unwebbed = living.filter((s) => s.webbedTurns === 0)
              const target = unwebbed[bossTurnCount % unwebbed.length] ?? living[idx % living.length]
              const { dmg, guarded } = mitigateBossHit(target, 12 + sim.length * 1.3)
              target.hp = Math.max(0, target.hp - dmg)
              const ultBefore = target.ult
              target.ult = Math.min(ultMax, target.ult + ultGainDamaged)
              if (target.hp > 0) target.webbedTurns = 2
              timeline.push({
                id: nextId(),
                atMs: cursor,
                kind: 'spider_web',
                targetId: target.slot.id,
                damage: dmg,
                guarded,
                webbed: target.hp > 0,
                webbedTurns: target.webbedTurns,
                ultBefore,
                ultAfter: target.ult,
                ultGain: target.ult - ultBefore,
                slotHp: target.hp,
                bossHp,
                ticker: `🕸 Varjolukki: Seittilaukaus → ${labelOf(target)} (-40% isku)`,
              })
              if (target.hp === 0) {
                timeline.push({ id: nextId(), atMs: cursor + 520, kind: 'card_down', targetId: target.slot.id, slotHp: 0, bossHp })
              }
              cursor += 2050
            } else if (pattern === 2) {
              const fallback = actor.hp > 0 ? actor : living[idx % living.length]
              const { target, taunted } = pickTankOr(living, fallback)
              const { dmg, guarded } = mitigateBossHit(target, 20 + sim.length * 2.0)
              target.hp = Math.max(0, target.hp - dmg)
              const ultBefore = target.ult
              target.ult = Math.min(ultMax, target.ult + ultGainDamaged)
              timeline.push({
                id: nextId(),
                atMs: cursor,
                kind: 'spider_bite',
                targetId: target.slot.id,
                damage: dmg,
                guarded,
                taunted,
                ultBefore,
                ultAfter: target.ult,
                ultGain: target.ult - ultBefore,
                slotHp: target.hp,
                bossHp,
                ticker: guarded
                  ? `🛡 ${labelOf(target)} torjui Varjolukin Myrkkypureman (-${dmg} HP)!`
                  : `🕷 Varjolukki: Myrkkypurema → ${labelOf(target)} (-${dmg} HP)!`,
              })
              if (target.hp === 0) {
                timeline.push({ id: nextId(), atMs: cursor + 520, kind: 'card_down', targetId: target.slot.id, slotHp: 0, bossHp })
              }
              cursor += 1950
            } else {
              const rainHits = []
              for (let rIdx = 0; rIdx < living.length; rIdx++) {
                const target = living[rIdx]
                const { dmg, guarded } = mitigateBossHit(target, 13.5 + sim.length * 1.2)
                target.hp = Math.max(0, target.hp - dmg)
                target.ult = Math.min(ultMax, target.ult + ultGainDamaged)
                const gotWebbed = target.hp > 0 && rIdx === 0
                if (gotWebbed) target.webbedTurns = Math.max(target.webbedTurns, 2)
                rainHits.push({ targetId: target.slot.id, damage: dmg, slotHp: target.hp, ultAfter: target.ult, webbed: gotWebbed, guarded })
              }
              timeline.push({
                id: nextId(),
                atMs: cursor,
                kind: 'web_rain',
                hits: rainHits,
                bossHp,
                ticker: `🕸 Varjolukki kutsui Seittisateen koko areenalle!`,
              })
              for (const h of rainHits) {
                if (h.slotHp === 0) {
                  timeline.push({ id: nextId(), atMs: cursor + 600, kind: 'card_down', targetId: h.targetId, slotHp: 0, bossHp })
                }
              }
              cursor += 2200
            }
          } else if (pattern === 2) {
            const sweepHits = []
            for (const target of living) {
              const { dmg, guarded } = mitigateBossHit(target, 13 + sim.length * 1.2)
              target.hp = Math.max(0, target.hp - dmg)
              target.ult = Math.min(ultMax, target.ult + ultGainDamaged)
              sweepHits.push({ targetId: target.slot.id, damage: dmg, slotHp: target.hp, ultAfter: target.ult, guarded })
            }
            timeline.push({
              id: nextId(),
              atMs: cursor,
              kind: 'boss_sweep',
              arm: 'right',
              hits: sweepHits,
              bossHp,
              ticker: `💀 Luuvartija raapaisi koko areenan läpi!`,
            })
            for (const h of sweepHits) {
              if (h.slotHp === 0) {
                timeline.push({
                  id: nextId(),
                  atMs: cursor + 560,
                  kind: 'card_down',
                  targetId: h.targetId,
                  slotHp: 0,
                  bossHp,
                })
              }
            }
            cursor += 2050
          } else {
            const unfrozen = living.filter((s) => !s.frozen)
            const useFrostBreath = pattern === 0 && unfrozen.length > 0
            const fallback = useFrostBreath
              ? unfrozen[bossTurnCount % unfrozen.length]
              : actor.hp > 0
                ? actor
                : living[idx % living.length]
            const picked = useFrostBreath ? { target: fallback, taunted: false } : pickTankOr(living, fallback)
            const target = picked.target
            const rawDmg = useFrostBreath ? 12 + sim.length * 1.1 : 19 + sim.length * 1.9
            const { dmg: bossDmg, guarded } = mitigateBossHit(target, rawDmg)
            target.hp = Math.max(0, target.hp - bossDmg)
            const ultBefore = target.ult
            target.ult = Math.min(ultMax, target.ult + ultGainDamaged)
            if (useFrostBreath && target.hp > 0) target.frozen = true
            const isSlam = !useFrostBreath
            const stunned = isSlam && target.hp > 0 && !target.frozen && (!guarded && (bossTurnCount === 1 || Math.random() < 0.45))
            if (stunned) target.stunned = true
            timeline.push({
              id: nextId(),
              atMs: cursor,
              kind: useFrostBreath ? 'frost_breath' : 'boss_slam',
              targetId: target.slot.id,
              arm: 'left',
              knockdown: isSlam && !guarded && target.hp > 0,
              stunned,
              guarded,
              taunted: picked.taunted,
              frozen: useFrostBreath && target.hp > 0,
              damage: bossDmg,
              ultBefore,
              ultAfter: target.ult,
              ultGain: target.ult - ultBefore,
              slotHp: target.hp,
              bossHp,
              ticker: useFrostBreath
                ? `❄ Luuvartija jäädytti: ${labelOf(target)} (-${bossDmg} HP)!`
                : guarded
                  ? `🛡 ${labelOf(target)} torjui Luuvartijan murskaiskun (-${bossDmg} HP)!`
                  : `💀 Luuvartijan murskaisku → ${labelOf(target)} (-${bossDmg} HP)!`,
            })
            if (target.hp === 0) {
              timeline.push({
                id: nextId(),
                atMs: cursor + 520,
                kind: 'card_down',
                targetId: target.slot.id,
                slotHp: 0,
                bossHp,
              })
            }
            cursor += useFrostBreath ? 2250 : 1950
          }
        }
      }
    }

    if (sim.every((s) => s.hp <= 0)) {
      winner = 'boss'
      break
    }
  }

  if (!winner) winner = bossHp <= 0 ? 'party' : 'boss'
  const durationMs = cursor + 1400
  const outcomes = Object.fromEntries(sim.map((s) => [s.slot.id, { hp: s.hp, ult: s.ult }]))
  return { timeline, durationMs, winner, bossHp, outcomes }
}

/**
 * Runtime-agnostic workshop engine backed by an async storage adapter.
 * Works identically in Node.js (local dev/OBS), Cloudflare Workers + D1, and browser localStorage.
 * @param {{ storage: any, playWindowMs?: number, rewardWindowMs?: number, onBroadcast?: ((pub: any) => void) | null }} options
 */
export function createWorkshopEngine({
  storage,
  playWindowMs = 18000,
  rewardWindowMs = 5500,
  onBroadcast = null,
}) {
  async function loadTable() {
    const saved = await storage.getTable()
    if (saved && saved.version === 6 && saved.round) {
      return { pendingOutcomes: {}, ...saved }
    }
    const fresh = makeInitialTableState()
    await storage.setTable(fresh)
    return fresh
  }

  async function saveTable(next, bump = true) {
    const updated = bump ? { ...next, revision: (next.revision ?? 0) + 1 } : next
    await storage.setTable(updated)
    if (bump && onBroadcast) onBroadcast(publicTableState(updated))
    return updated
  }

  async function getProfile(key) {
    return normalizeProfile(await storage.getProfile(key))
  }

  async function beginBattle(state, now) {
    if (!state.round.slots.length) {
      return saveTable({ ...state, round: makeIdleRound(state.bossId), pendingOutcomes: {} }, true)
    }
    const { timeline, durationMs, winner, bossHp, outcomes } = resolveBattle(state.round)
    const next = {
      ...state,
      pendingOutcomes: outcomes,
      round: {
        ...state.round,
        phase: 'REVEAL_AND_BATTLE',
        startedAt: now,
        phaseEndsAt: now + durationMs,
        winner,
        bossHp,
        timeline,
      },
    }
    return saveTable(next, true)
  }

  async function settleBattle(state, now) {
    const round = state.round
    if (round.phase !== 'REVEAL_AND_BATTLE') return state
    let nextState = state
    const outcomes = state.pendingOutcomes ?? {}

    for (const slot of round.slots) {
      if (slot.bot || !isKey(slot.profile)) continue
      const profile = await getProfile(slot.profile)
      const heroId = slot.draft.hero?.id ?? 'starter'
      const row = profile.heroes.find((r) => r.hero.id === heroId)
      if (!row) continue
      const outcome = outcomes[slot.id] ?? { hp: slot.startHp, ult: slot.startUlt }
      const nextCondition = {
        ...row.condition,
        wounds: Math.max(0, slot.maxHp - outcome.hp),
        spent: Math.min(maxUses, (row.condition.spent ?? 0) + 1),
        fallen: outcome.hp === 0,
        ult: outcome.ult,
      }
      const nextProfile = {
        ...profile,
        packs: profile.packs + Number(round.winner === 'party'),
        condition: profile.active === heroId ? nextCondition : profile.condition,
        heroes: profile.heroes.map((r) => (r.hero.id === heroId ? { ...r, condition: nextCondition } : r)),
      }
      await storage.setProfile(slot.profile, nextProfile)
      if (nextState.draft?.hero?.id === heroId || (heroId === 'starter' && !nextState.draft?.hero)) {
        nextState = { ...nextState, condition: nextCondition }
      }
    }

    return saveTable(
      {
        ...nextState,
        pendingOutcomes: {},
        round: {
          ...round,
          phase: 'REWARD',
          phaseEndsAt: now + rewardWindowMs,
        },
      },
      true,
    )
  }

  async function reconcile(now = Date.now()) {
    let state = await loadTable()
    if (state.round.phase === 'PLAY_CARD' && state.round.phaseEndsAt > 0 && now >= state.round.phaseEndsAt) {
      state = await beginBattle(state, now)
    }
    if (state.round.phase === 'REVEAL_AND_BATTLE' && state.round.phaseEndsAt > 0 && now >= state.round.phaseEndsAt) {
      state = await settleBattle(state, now)
    }
    if (state.round.phase === 'REWARD' && state.round.phaseEndsAt > 0 && now >= state.round.phaseEndsAt) {
      state = await saveTable({ ...state, pendingOutcomes: {}, round: makeIdleRound(state.bossId) }, true)
    }
    return state
  }

  /**
   * Handles a single API request to `/api/workshop/table`.
   * Returns `{ status, headers?, body? }`.
   */
  async function handleRequest({ method, query, input }) {
    const now = Date.now()
    let state = await reconcile(now)
    const respond = (privateState = {}) => ({
      status: 200,
      body: { ...publicTableState(state), ...privateState },
    })

    if (method === 'GET') {
      const key = query.get('profile')
      if (isKey(key)) {
        const profile = await getProfile(key)
        return respond(privateData(profile))
      }
      return respond()
    }

    if (method !== 'POST' && method !== 'PUT') {
      return { status: 405, headers: { Allow: 'GET, POST, PUT' } }
    }

    const key = input?.profile

    // Switch boss (warden | spider | ember)
    if (method === 'POST' && query.has('boss')) {
      const nextBoss = bosses[input?.bossId] ? input.bossId : 'warden'
      const boss = bosses[nextBoss]
      const nextMaxHp = bossHpFor(boss.id, Math.max(1, state.round.slots.length))
      state = await saveTable(
        {
          ...state,
          bossId: boss.id,
          round:
            state.round.phase === 'IDLE' || state.round.phase === 'PLAY_CARD'
              ? { ...state.round, bossId: boss.id, bossName: boss.name, bossMaxHp: nextMaxHp, bossHp: nextMaxHp }
              : state.round,
        },
        true,
      )
      return respond(isKey(key) ? privateData(await getProfile(key)) : {})
    }

    // Sacrifice a same-tier spare hero card to restore target hero durability
    if (method === 'POST' && query.has('repair')) {
      if (!isKey(key) || typeof input?.targetId !== 'string' || typeof input?.sacrificeId !== 'string') {
        return { status: 400 }
      }
      if (input.targetId === input.sacrificeId) return { status: 409 }
      const profile = await getProfile(key)
      const target = profile.heroes.find((r) => r.hero.id === input.targetId)
      const sacrifice = profile.heroes.find((r) => r.hero.id === input.sacrificeId)
      if (!target || !sacrifice) return { status: 409 }
      if (target.hero.tier !== sacrifice.hero.tier) return { status: 409 }
      const restored = { ...target.condition, wounds: 0, spent: 0, fallen: false }
      const remainingHeroes = profile.heroes
        .filter((r) => r.hero.id !== input.sacrificeId)
        .map((r) => (r.hero.id === input.targetId ? { ...r, condition: restored } : r))
      const nextActive = profile.active === input.sacrificeId ? input.targetId : profile.active
      const activeRow = remainingHeroes.find((r) => r.hero.id === nextActive) ?? remainingHeroes[0]
      const nextProfile = {
        ...profile,
        active: activeRow.hero.id,
        condition: activeRow.condition,
        heroes: remainingHeroes,
      }
      await storage.setProfile(key, nextProfile)
      if (nextActive === input.targetId) {
        state = await saveTable({ ...state, condition: restored }, true)
      }
      return respond(privateData(nextProfile))
    }

    // Trigger 5-card automated demo raid
    if (method === 'POST' && query.has('demoRaid')) {
      const nextBossId = input?.bossId && bosses[input.bossId] ? input.bossId : state.bossId
      const boss = bosses[nextBossId] ?? bosses.warden
      const slots = []
      if (isKey(key)) {
        const profile = await getProfile(key)
        const row = selected(profile)
        const incoming = readDraft(input) ?? row.draft
        const cond = row.condition
        if (!cond.fallen && (cond.spent ?? 0) < maxUses) {
          const draft = { ...incoming, hero: row.hero }
          const view = conditionOf(draft, cond)
          slots.push({
            id: nextId(),
            profile: key,
            bot: false,
            draft,
            condition: cond,
            maxHp: view.maximum,
            startHp: view.hp,
            startUlt: view.ult,
          })
        }
      }
      for (let i = 0; slots.length < 5 && i < botTemplates.length; i++) {
        const bot = botTemplates[i]
        const cond = { ...freshCondition, ult: i === 1 || i === 3 ? 75 : 25 }
        const view = conditionOf(bot, cond)
        slots.push({
          id: nextId(),
          profile: `bot-${i + 1}`,
          bot: true,
          draft: bot,
          condition: cond,
          maxHp: view.maximum,
          startHp: view.hp,
          startUlt: view.ult,
        })
      }
      const bossMaxHp = bossHpFor(boss.id, slots.length)
      const prepared = {
        ...state,
        bossId: boss.id,
        round: {
          id: nextId(),
          phase: 'PLAY_CARD',
          bossId: boss.id,
          bossName: boss.name,
          bossMaxHp,
          bossHp: bossMaxHp,
          startedAt: now,
          phaseEndsAt: now,
          winner: null,
          slots,
          timeline: [],
        },
      }
      state = await beginBattle(prepared, now)
      return respond(isKey(key) ? privateData(await getProfile(key)) : {})
    }

    // Immediately start battle for current PLAY_CARD round
    if (method === 'POST' && query.has('start')) {
      if (state.round.phase !== 'PLAY_CARD' || !state.round.slots.length) {
        return { status: 409 }
      }
      state = await beginBattle(state, now)
      return respond(isKey(key) ? privateData(await getProfile(key)) : {})
    }

    // Join shared PLAY_CARD round
    if (method === 'POST' && query.has('join')) {
      if (!isKey(key)) return { status: 400 }
      let draft = readDraft(input)
      if (!draft) return { status: 400 }
      if (state.round.phase === 'REVEAL_AND_BATTLE' || state.round.phase === 'REWARD') {
        return { status: 409 }
      }
      const profile = await getProfile(key)
      const row = selected(profile)
      if ((draft.hero?.id ?? 'starter') !== profile.active) return { status: 409 }
      const condition = row.condition
      if (condition.fallen || (condition.spent ?? 0) >= maxUses) return { status: 409 }
      if ((input.generation ?? 1) !== condition.generation) return { status: 409 }
      draft = { ...draft, hero: row.hero }
      const savedProfile = withCard(profile, draft, condition)
      await storage.setProfile(key, savedProfile)

      let round = state.round
      if (round.phase === 'IDLE') {
        const boss = bosses[state.bossId] ?? bosses.warden
        round = {
          id: nextId(),
          phase: 'PLAY_CARD',
          bossId: boss.id,
          bossName: boss.name,
          bossMaxHp: practiceMaxHealth,
          bossHp: practiceMaxHealth,
          startedAt: now,
          phaseEndsAt: now + playWindowMs,
          winner: null,
          slots: [],
          timeline: [],
        }
      }

      const view = conditionOf(draft, condition)
      const entry = {
        id: nextId(),
        profile: key,
        bot: false,
        draft,
        condition,
        maxHp: view.maximum,
        startHp: view.hp,
        startUlt: view.ult,
      }
      const existingIndex = round.slots.findIndex((s) => s.profile === key)
      const nextSlots =
        existingIndex >= 0
          ? round.slots.map((s, i) => (i === existingIndex ? { ...entry, id: s.id } : s))
          : round.slots.length < 8
            ? [...round.slots, entry]
            : null
      if (!nextSlots) return { status: 409 }

      const bossMaxHp = bossHpFor(round.bossId, nextSlots.length)
      state = await saveTable(
        {
          ...state,
          draft,
          condition,
          round: {
            ...round,
            bossMaxHp,
            bossHp: bossMaxHp,
            slots: nextSlots,
          },
        },
        true,
      )
      return respond(privateData(savedProfile))
    }

    if (method === 'POST' && (query.has('attendance') || query.has('character') || query.has('select'))) {
      if (!isKey(key)) return { status: 400 }
      const profile = await getProfile(key)
      if (query.has('attendance')) {
        const last = await storage.getAttendance(key)
        if (last !== null && now - last < 15000) return respond(privateData(profile))
        await storage.setAttendance(key, now)
        if (last === null || now - last > 90000) return respond(privateData(profile))
        const total = (profile.watchMs ?? 0) + now - last
        const earned = Math.floor(total / 3600000) - Math.floor((profile.watchMs ?? 0) / 3600000)
        const next = { ...profile, watchMs: total, characterPacks: profile.characterPacks + earned }
        await storage.setProfile(key, next)
        return respond(privateData(next))
      }
      if (query.has('character')) {
        if (!isKey(input.action)) return { status: 400 }
        if (profile.lastHeroPack?.action === input.action) {
          return respond({ ...privateData(profile), characterLoot: profile.lastHeroPack.hero })
        }
        if (profile.characterPacks < 1) return { status: 409 }
        const hero = drawHero(nextId())
        const next = {
          ...profile,
          characterPacks: profile.characterPacks - 1,
          lastHeroPack: { action: input.action, hero },
          heroes: [...profile.heroes, { hero, draft: { ...starterDraft, hero }, condition: { ...freshCondition } }],
        }
        await storage.setProfile(key, next)
        if (hero.tier >= 4) {
          state = await saveTable(
            {
              ...state,
              opening: {
                id: input.action,
                player: selected(profile).draft.player || 'Katsoja',
                rare: [],
                kind: 'character',
                character: hero.name,
                characterTier: tiers[hero.tier].label,
              },
            },
            true,
          )
        }
        return respond({ ...privateData(next), characterLoot: hero })
      }
      const target = profile.heroes.find((row) => row.hero.id === input.select)
      if (!target || input.active !== profile.active) return { status: 409 }
      const old = selected(profile)
      const outgoing = readDraft(input)
      if (!outgoing || (outgoing.hero?.id ?? 'starter') !== old.hero.id || input.generation !== old.condition.generation) {
        return { status: 409 }
      }
      const next = {
        ...withCard(profile, { ...outgoing, hero: old.hero }, old.condition),
        active: target.hero.id,
        condition: target.condition,
      }
      await storage.setProfile(key, next)
      state = await saveTable({ ...state, draft: { ...target.draft, hero: target.hero }, condition: target.condition }, true)
      return respond(privateData(next))
    }

    if (method === 'POST' && query.has('open')) {
      if (!isKey(key) || !isKey(input.action)) return { status: 400 }
      const profile = await getProfile(key)
      if (profile.lastPack?.id === input.action) return respond({ packs: profile.packs, loot: profile.lastPack.loot })
      if (!profile.packs) return { status: 409 }
      const loot = drawPack(profile.unique)
      const packs = profile.packs - 1
      await storage.setProfile(key, {
        ...profile,
        packs,
        unique: [...profile.unique, ...loot.filter((id) => rarity(id) === 'unique')],
        lastPack: { id: input.action, loot },
      })
      const player = readDraft(input)?.player || 'Katsoja'
      const opening = { id: input.action, player, rare: loot.filter((id) => rarity(id) !== 'regular') }
      if (opening.rare.length) {
        state = await saveTable({ ...state, opening }, true)
      }
      return respond({ packs, loot })
    }

    let draft = readDraft(input)
    if (!draft) return { status: 400 }
    let hit = state.hit
    if (!isKey(key)) return { status: 400 }
    const profile = await getProfile(key)
    const row = selected(profile)
    if ((draft.hero?.id ?? 'starter') !== profile.active) return { status: 409 }
    draft = { ...draft, hero: row.hero }
    let condition = row.condition
    if ((input.generation ?? 1) !== condition.generation) return { status: 409 }

    let nextPacks = profile.packs
    if (method === 'POST' && query.has('new')) {
      if (!condition.fallen && condition.spent < maxUses) return { status: 409 }
      if (profile.active !== 'starter') return { status: 409 }
      draft = { ...starterDraft, hero: row.hero, player: draft.player, background: draft.background }
      condition = { ...freshCondition, generation: condition.generation + 1 }
      await storage.setProfile(key, withCard(profile, draft, condition))
    } else if (method === 'POST') {
      if (condition.fallen || condition.spent >= maxUses || input.spent !== condition.spent) return { status: 409 }
      const stats = cardStats(draft)
      const critical = Math.random() * 100 < stats.critical
      const bossBefore = hit?.health || practiceMaxHealth
      const currentUlt = condition.ult ?? 0
      const ultFired = currentUlt >= ultMax
      const ultimate = ultFired || (row.hero.skill === 'nova' && (condition.spent + 1) % 3 === 0)
      const base = ultFired ? Math.round(stats.attack * 2.1 + row.hero.tier * 4) : stats.attack + (ultimate ? 12 + row.hero.tier * 2 : 0)
      const damage = Math.min(bossBefore, critical ? Math.round(base * 1.5) : base)
      const health = bossBefore - damage
      const previousHero = conditionOf(draft, condition).hp
      const afterCounter = Math.max(0, previousHero - (health > 0 ? Math.max(1, 13 - stats.shield) : 0))
      const healed = afterCounter > 0 ? Math.min(stats.heal, stats.vitality - afterCounter) : 0
      const id = nextId()
      const heroHealth = afterCounter + healed
      const ultGain = ultFired ? 0 : (critical ? ultGainCrit : ultGainHit) + (previousHero - afterCounter > 0 ? ultGainDamaged : 0)
      const nextUlt = ultFired ? 0 : Math.min(ultMax, currentUlt + ultGain)
      condition = { ...condition, wounds: stats.vitality - heroHealth, spent: condition.spent + 1, fallen: heroHealth === 0, ult: nextUlt }
      nextPacks = profile.packs + Number(health === 0)
      await storage.setProfile(key, { ...withCard(profile, draft, condition), packs: nextPacks })
      hit = { id, draft, condition, damage, counter: previousHero - afterCounter, health, heroHealth, healed, critical, ultimate }
    } else if (JSON.stringify(row.draft) !== JSON.stringify(draft)) {
      await storage.setProfile(key, withCard(profile, draft, condition))
    }

    state = await saveTable({ ...state, draft, condition, hit }, true)
    return respond({ packs: nextPacks, ownCondition: condition })
  }

  return {
    handleRequest,
    reconcile,
    getPublicState: async () => publicTableState(await reconcile(Date.now())),
  }
}
