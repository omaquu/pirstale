import { drawHero, heroUltimateOf, lilithHero, starterHero, tiers } from '../src/cards/heroes.mjs'
import { randomUUID } from 'node:crypto'
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  allConsumables,
  cardStats,
  collection,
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

const progressPath = process.env.RAID_WORKSHOP_SAVE ?? fileURLToPath(new URL('../workshop-progress.local', import.meta.url))
const playWindowMs = Math.max(200, Number(process.env.RAID_PLAY_MS ?? 18000))
const rewardWindowMs = Math.max(200, Number(process.env.RAID_REWARD_MS ?? 5500))
const isKey = (value) => typeof value === 'string' && /^[a-f\d-]{36}$/i.test(value)

const bosses = {
  warden: { id: 'warden', name: 'Luuvartija', baseHp: 115, perSlotHp: 72 },
  spider: { id: 'spider', name: 'Varjolukki', baseHp: 125, perSlotHp: 78 },
  ember: { id: 'ember', name: 'Tuhkakuningas', baseHp: 145, perSlotHp: 88 },
}

function bossHpFor(bossId, slotCount) {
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

function readProgress() {
  try {
    return new Map(JSON.parse(readFileSync(progressPath, 'utf8')))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    return new Map()
  }
}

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

function makeIdleRound(bossId = 'warden') {
  const boss = bosses[bossId] ?? bosses.warden
  return {
    id: randomUUID(),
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

function resolveBattle(round) {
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
      id: randomUUID(),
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

      // Polttomerkki (Burn DoT from Tuhkakuningas) ticks at start of hero's turn!
      if (actor.burningTurns > 0) {
        actor.burningTurns = Math.max(0, actor.burningTurns - 1)
        const burnDmg = actor.stats.role === 'Tankki' ? 5 : 7
        actor.hp = Math.max(0, actor.hp - burnDmg)
        timeline.push({
          id: randomUUID(),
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
          timeline.push({ id: randomUUID(), atMs: cursor + 460, kind: 'card_down', targetId: actor.slot.id, slotHp: 0, bossHp })
          cursor += 1100
          continue
        }
        cursor += 950
      }

      // Frozen hero skips 1 turn while ice cracks and thaws!
      if (actor.frozen) {
        actor.frozen = false
        timeline.push({
          id: randomUUID(),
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

      // Stunned hero (from boss hand slam knockdown) skips 1 turn!
      if (actor.stunned) {
        actor.stunned = false
        timeline.push({
          id: randomUUID(),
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
      // Phase 1: Charge-up! Card ignites with flames & hero winds up before firing!
      timeline.push({
        id: randomUUID(),
        atMs: cursor,
        kind: 'charge',
        slotId: actor.slot.id,
        weapon: actor.slot.draft.weapon,
        ultimate: useUlt,
        slotHp: actor.hp,
        bossHp,
      })
      cursor += 1150

      // Phase 2: Release! Flames extinguish and hero fires signature Ultimate or attack!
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
            id: randomUUID(),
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
            id: randomUUID(),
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
                  id: randomUUID(),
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
          id: randomUUID(),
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
                id: randomUUID(),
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
          id: randomUUID(),
          atMs: cursor,
          kind: 'boss_down',
          bossHp: 0,
          ticker: `🏆 ${round.bossName} kukistettu!`,
        })
        break
      }

      // Boss movesets (with Tankki aggro + Kilpimuuri guard!):
      // - Luuvartija (warden): 1) Hand Slam (aggros Tank!) -> 2) Claw Sweep (AoE!) -> 3) Frost Breath (freeze skip!)
      // - Varjolukki (spider): 1) Seittilaukaus (-40% atk web!) -> 2) Myrkkypurema (aggros Tank!) -> 3) Seittisade (sky AoE!)
      // - Tuhkakuningas (ember): 1) Laavamurska (devastating Tank-Buster!) -> 2) Polttomerkki (2-turn Burn DoT!) -> 3) Tulimyrsky (Volcanic AoE!)
      const counterStep = sim.length <= 2 ? 1 : 2
      if (idx % counterStep === 0 || idx === order.length - 1) {
        const living = sim.filter((s) => s.hp > 0)
        if (living.length) {
          bossTurnCount += 1
          const pattern = bossTurnCount % 3

          if (round.bossId === 'ember') {
            if (pattern === 1) {
              // Skill 1: Laavamurska — Heavy Tank-Buster Greatsword Cleave! Aggros Tankki if alive!
              const fallback = [...living].sort((a, b) => b.hp - a.hp)[0]
              const { target, taunted } = pickTankOr(living, fallback)
              const raw = 28 + sim.length * 3.2
              const { dmg, guarded } = mitigateBossHit(target, raw)
              target.hp = Math.max(0, target.hp - dmg)
              const ultBefore = target.ult
              target.ult = Math.min(ultMax, target.ult + ultGainDamaged + (guarded ? 8 : 0))
              timeline.push({
                id: randomUUID(),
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
                timeline.push({ id: randomUUID(), atMs: cursor + 540, kind: 'card_down', targetId: target.slot.id, slotHp: 0, bossHp })
              }
              cursor += 2050
            } else if (pattern === 2) {
              // Skill 2: Polttomerkki — Brands hero with 2-turn burning DoT!
              const unburned = living.filter((s) => s.burningTurns === 0)
              const target = unburned[bossTurnCount % unburned.length] ?? living[idx % living.length]
              const { dmg, guarded } = mitigateBossHit(target, 14 + sim.length * 1.4)
              target.hp = Math.max(0, target.hp - dmg)
              const ultBefore = target.ult
              target.ult = Math.min(ultMax, target.ult + ultGainDamaged)
              if (target.hp > 0) target.burningTurns = 2
              timeline.push({
                id: randomUUID(),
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
                timeline.push({ id: randomUUID(), atMs: cursor + 520, kind: 'card_down', targetId: target.slot.id, slotHp: 0, bossHp })
              }
              cursor += 2050
            } else {
              // Special 3: Tulimyrsky — Arena-wide volcanic nova hitting ALL heroes & igniting lead hero!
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
                id: randomUUID(),
                atMs: cursor,
                kind: 'ember_nova',
                hits: novaHits,
                bossHp,
                ticker: `🌋 Tuhkakuningas laukaisi Tulimyrskyn koko areenalle!`,
              })
              for (const h of novaHits) {
                if (h.slotHp === 0) {
                  timeline.push({ id: randomUUID(), atMs: cursor + 600, kind: 'card_down', targetId: h.targetId, slotHp: 0, bossHp })
                }
              }
              cursor += 2250
            }
          } else if (round.bossId === 'spider') {
            if (pattern === 1) {
              // Skill 1: Seittilaukaus — spins around and shoots sticky web weakening attack -40% for 2 turns!
              const unwebbed = living.filter((s) => s.webbedTurns === 0)
              const target = unwebbed[bossTurnCount % unwebbed.length] ?? living[idx % living.length]
              const { dmg, guarded } = mitigateBossHit(target, 12 + sim.length * 1.3)
              target.hp = Math.max(0, target.hp - dmg)
              const ultBefore = target.ult
              target.ult = Math.min(ultMax, target.ult + ultGainDamaged)
              if (target.hp > 0) target.webbedTurns = 2
              timeline.push({
                id: randomUUID(),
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
                timeline.push({ id: randomUUID(), atMs: cursor + 520, kind: 'card_down', targetId: target.slot.id, slotHp: 0, bossHp })
              }
              cursor += 2050
            } else if (pattern === 2) {
              // Skill 2: Myrkkypurema — lunges onto Tankki (or active hero) and venom-bites for heavy damage!
              const fallback = actor.hp > 0 ? actor : living[idx % living.length]
              const { target, taunted } = pickTankOr(living, fallback)
              const { dmg, guarded } = mitigateBossHit(target, 20 + sim.length * 2.0)
              target.hp = Math.max(0, target.hp - dmg)
              const ultBefore = target.ult
              target.ult = Math.min(ultMax, target.ult + ultGainDamaged)
              timeline.push({
                id: randomUUID(),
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
                timeline.push({ id: randomUUID(), atMs: cursor + 520, kind: 'card_down', targetId: target.slot.id, slotHp: 0, bossHp })
              }
              cursor += 1950
            } else {
              // Special 3: Seittisade — webs & venom rain down from the sky across ALL heroes!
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
                id: randomUUID(),
                atMs: cursor,
                kind: 'web_rain',
                hits: rainHits,
                bossHp,
                ticker: `🕸 Varjolukki kutsui Seittisateen koko areenalle!`,
              })
              for (const h of rainHits) {
                if (h.slotHp === 0) {
                  timeline.push({ id: randomUUID(), atMs: cursor + 600, kind: 'card_down', targetId: h.targetId, slotHp: 0, bossHp })
                }
              }
              cursor += 2200
            }
          } else if (pattern === 2) {
            // Luuvartija Attack 2: Giant Right-Hand Arena-Wide Claw Sweep hitting ALL living players!
            const sweepHits = []
            for (const target of living) {
              const { dmg, guarded } = mitigateBossHit(target, 13 + sim.length * 1.2)
              target.hp = Math.max(0, target.hp - dmg)
              target.ult = Math.min(ultMax, target.ult + ultGainDamaged)
              sweepHits.push({ targetId: target.slot.id, damage: dmg, slotHp: target.hp, ultAfter: target.ult, guarded })
            }
            timeline.push({
              id: randomUUID(),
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
                  id: randomUUID(),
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
            // Left-hand ground slam knocks target down with a stun chance (Tankki resists knockdown stun half as often!)
            const isSlam = !useFrostBreath
            const stunned = isSlam && target.hp > 0 && !target.frozen && (!guarded && (bossTurnCount === 1 || Math.random() < 0.45))
            if (stunned) target.stunned = true
            timeline.push({
              id: randomUUID(),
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
                id: randomUUID(),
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
  const outcomes = new Map(sim.map((s) => [s.slot.id, { hp: s.hp, ult: s.ult }]))
  return { timeline, durationMs, winner, bossHp, outcomes }
}

// Local workshop + shared round coordinator.
export function createWorkshopHandler() {
  let state = {
    version: 6,
    run: randomUUID(),
    revision: 0,
    bossId: 'warden',
    round: makeIdleRound('warden'),
    draft: null,
    condition: freshCondition,
    hit: null,
    opening: null,
  }
  const listeners = new Set()
  const ledger = readProgress()
  const attendance = new Map()
  let playTimer = null
  let battleTimer = null
  let rewardTimer = null
  let pendingOutcomes = new Map()

  function clearRoundTimers() {
    if (playTimer) clearTimeout(playTimer)
    if (battleTimer) clearTimeout(battleTimer)
    if (rewardTimer) clearTimeout(rewardTimer)
    playTimer = null
    battleTimer = null
    rewardTimer = null
  }

  function broadcast() {
    state = { ...state, revision: state.revision + 1 }
    const payload = 'data: ' + JSON.stringify(state) + '\n\n'
    for (const listener of listeners) listener.write(payload)
  }

  function getProfile(key) {
    const saved = ledger.get(key) ?? { packs: 1, unique: [], lastPack: null }
    const baseCondition = { ...freshCondition, ...(saved.condition ?? {}) }
    const baseHeroes = Array.isArray(saved.heroes)
      ? saved.heroes.map((row) => ({ ...row, condition: { ...freshCondition, ...(row.condition ?? {}) } }))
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
      ...saved,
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

  function saveProfile(key, value) {
    const updated = new Map(ledger)
    updated.set(key, value)
    const temporary = progressPath + '.tmp.local'
    writeFileSync(temporary, JSON.stringify([...updated]), 'utf8')
    renameSync(temporary, progressPath)
    ledger.set(key, value)
  }

  function startBattle() {
    if (playTimer) {
      clearTimeout(playTimer)
      playTimer = null
    }
    if (!state.round.slots.length) {
      state = { ...state, round: makeIdleRound(state.bossId) }
      broadcast()
      return
    }
    const { timeline, durationMs, winner, bossHp, outcomes } = resolveBattle(state.round)
    pendingOutcomes = outcomes
    const now = Date.now()
    state = {
      ...state,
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
    broadcast()
    if (battleTimer) clearTimeout(battleTimer)
    battleTimer = setTimeout(finishBattle, durationMs)
  }

  function finishBattle() {
    battleTimer = null
    const round = state.round
    if (round.phase !== 'REVEAL_AND_BATTLE') return

    for (const slot of round.slots) {
      if (slot.bot || !isKey(slot.profile)) continue
      const profile = getProfile(slot.profile)
      const heroId = slot.draft.hero?.id ?? 'starter'
      const row = profile.heroes.find((r) => r.hero.id === heroId)
      if (!row) continue
      const outcome = pendingOutcomes.get(slot.id) ?? { hp: slot.startHp, ult: slot.startUlt }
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
      saveProfile(slot.profile, nextProfile)
      if (state.draft?.hero?.id === heroId || (heroId === 'starter' && !state.draft?.hero)) {
        state = { ...state, condition: nextCondition }
      }
    }

    const now = Date.now()
    state = {
      ...state,
      round: {
        ...round,
        phase: 'REWARD',
        phaseEndsAt: now + rewardWindowMs,
      },
    }
    broadcast()
    if (rewardTimer) clearTimeout(rewardTimer)
    rewardTimer = setTimeout(resetRound, rewardWindowMs)
  }

  function resetRound() {
    rewardTimer = null
    pendingOutcomes = new Map()
    state = {
      ...state,
      round: makeIdleRound(state.bossId),
    }
    broadcast()
  }

  const event = () => 'data: ' + JSON.stringify(state) + '\n\n'
  const json = (res, privateState = {}) =>
    res
      .writeHead(200, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      })
      .end(JSON.stringify({ ...state, ...privateState }))

  return async function workshop(req, res, next) {
    if (req.url?.split('?')[0] !== '/api/workshop/table') return next()
    const query = new URLSearchParams(req.url.split('?')[1])

    if (req.method === 'GET') {
      const key = query.get('profile')
      if (isKey(key)) {
        const profile = getProfile(key)
        return json(res, privateData(profile))
      }
      if (query.has('snapshot')) return json(res)
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      })
      res.write(event())
      listeners.add(res)
      res.once('close', () => listeners.delete(res))
      return
    }

    if (req.method !== 'POST' && req.method !== 'PUT') {
      res.writeHead(405, { Allow: 'GET, POST, PUT' }).end()
      return
    }
    if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
      res.writeHead(415).end()
      return
    }

    try {
      const chunks = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > 4096) {
          res.writeHead(413).end()
          return
        }
        chunks.push(chunk)
      }
      const input = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      const key = input?.profile

      // Switch boss (warden | spider | ember)
      if (req.method === 'POST' && query.has('boss')) {
        const nextBoss = bosses[input?.bossId] ? input.bossId : 'warden'
        const boss = bosses[nextBoss]
        const nextMaxHp = bossHpFor(boss.id, Math.max(1, state.round.slots.length))
        state = {
          ...state,
          bossId: boss.id,
          round:
            state.round.phase === 'IDLE' || state.round.phase === 'PLAY_CARD'
              ? { ...state.round, bossId: boss.id, bossName: boss.name, bossMaxHp: nextMaxHp, bossHp: nextMaxHp }
              : state.round,
        }
        broadcast()
        return json(res, isKey(key) ? privateData(getProfile(key)) : {})
      }

      // Sacrifice a same-tier spare hero card to restore target hero durability (kesto -> 8/8 & full HP!)
      if (req.method === 'POST' && query.has('repair')) {
        if (!isKey(key) || typeof input?.targetId !== 'string' || typeof input?.sacrificeId !== 'string') {
          return res.writeHead(400).end()
        }
        if (input.targetId === input.sacrificeId) return res.writeHead(409).end()
        const profile = getProfile(key)
        const target = profile.heroes.find((r) => r.hero.id === input.targetId)
        const sacrifice = profile.heroes.find((r) => r.hero.id === input.sacrificeId)
        if (!target || !sacrifice) return res.writeHead(409).end()
        if (target.hero.tier !== sacrifice.hero.tier) return res.writeHead(409).end()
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
        saveProfile(key, nextProfile)
        if (nextActive === input.targetId) {
          state = { ...state, condition: restored }
          broadcast()
        }
        return json(res, privateData(nextProfile))
      }

      // Trigger 5-card automated demo raid matching Image 1
      if (req.method === 'POST' && query.has('demoRaid')) {
        clearRoundTimers()
        if (input?.bossId && bosses[input.bossId]) state.bossId = input.bossId
        const boss = bosses[state.bossId] ?? bosses.warden
        const slots = []
        if (isKey(key)) {
          const profile = getProfile(key)
          const row = selected(profile)
          const incoming = readDraft(input) ?? row.draft
          const cond = row.condition
          if (!cond.fallen && (cond.spent ?? 0) < maxUses) {
            const draft = { ...incoming, hero: row.hero }
            const view = conditionOf(draft, cond)
            slots.push({
              id: randomUUID(),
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
            id: randomUUID(),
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
        state = {
          ...state,
          round: {
            id: randomUUID(),
            phase: 'PLAY_CARD',
            bossId: boss.id,
            bossName: boss.name,
            bossMaxHp,
            bossHp: bossMaxHp,
            startedAt: Date.now(),
            phaseEndsAt: Date.now(),
            winner: null,
            slots,
            timeline: [],
          },
        }
        startBattle()
        return json(res, isKey(key) ? privateData(getProfile(key)) : {})
      }

      // Immediately start battle for current PLAY_CARD round
      if (req.method === 'POST' && query.has('start')) {
        if (state.round.phase !== 'PLAY_CARD' || !state.round.slots.length) {
          return res.writeHead(409).end()
        }
        startBattle()
        return json(res, isKey(key) ? privateData(getProfile(key)) : {})
      }

      // Join shared PLAY_CARD round
      if (req.method === 'POST' && query.has('join')) {
        if (!isKey(key)) return res.writeHead(400).end()
        let draft = readDraft(input)
        if (!draft) return res.writeHead(400).end()
        if (state.round.phase === 'REVEAL_AND_BATTLE' || state.round.phase === 'REWARD') {
          return res.writeHead(409).end()
        }
        const profile = getProfile(key)
        const row = selected(profile)
        if ((draft.hero?.id ?? 'starter') !== profile.active) return res.writeHead(409).end()
        const condition = row.condition
        if (condition.fallen || (condition.spent ?? 0) >= maxUses) return res.writeHead(409).end()
        if ((input.generation ?? 1) !== condition.generation) return res.writeHead(409).end()
        draft = { ...draft, hero: row.hero }
        const savedProfile = withCard(profile, draft, condition)
        saveProfile(key, savedProfile)

        const now = Date.now()
        let round = state.round
        if (round.phase === 'IDLE') {
          const boss = bosses[state.bossId] ?? bosses.warden
          round = {
            id: randomUUID(),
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
          if (playTimer) clearTimeout(playTimer)
          playTimer = setTimeout(startBattle, playWindowMs)
        }

        const view = conditionOf(draft, condition)
        const entry = {
          id: randomUUID(),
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
        if (!nextSlots) return res.writeHead(409).end()

        const bossMaxHp = bossHpFor(round.bossId, nextSlots.length)
        state = {
          ...state,
          draft,
          condition,
          round: {
            ...round,
            bossMaxHp,
            bossHp: bossMaxHp,
            slots: nextSlots,
          },
        }
        broadcast()
        return json(res, privateData(savedProfile))
      }

      if (req.method === 'POST' && (query.has('attendance') || query.has('character') || query.has('select'))) {
        if (!isKey(key)) return res.writeHead(400).end()
        const profile = getProfile(key)
        if (query.has('attendance')) {
          const now = Date.now()
          const last = attendance.get(key)
          if (last !== undefined && now - last < 15000) return json(res, privateData(profile))
          attendance.set(key, now)
          if (last === undefined || now - last > 90000) return json(res, privateData(profile))
          const total = (profile.watchMs ?? 0) + now - last
          const earned = Math.floor(total / 3600000) - Math.floor((profile.watchMs ?? 0) / 3600000)
          const next = { ...profile, watchMs: total, characterPacks: profile.characterPacks + earned }
          saveProfile(key, next)
          return json(res, privateData(next))
        }
        if (query.has('character')) {
          if (!isKey(input.action)) return res.writeHead(400).end()
          if (profile.lastHeroPack?.action === input.action) return json(res, { ...privateData(profile), characterLoot: profile.lastHeroPack.hero })
          if (profile.characterPacks < 1) return res.writeHead(409).end()
          const hero = drawHero(randomUUID())
          const next = {
            ...profile,
            characterPacks: profile.characterPacks - 1,
            lastHeroPack: { action: input.action, hero },
            heroes: [...profile.heroes, { hero, draft: { ...starterDraft, hero }, condition: { ...freshCondition } }],
          }
          saveProfile(key, next)
          if (hero.tier >= 4) {
            state = {
              ...state,
              opening: {
                id: input.action,
                player: selected(profile).draft.player || 'Katsoja',
                rare: [],
                kind: 'character',
                character: hero.name,
                characterTier: tiers[hero.tier].label,
              },
            }
            broadcast()
          }
          return json(res, { ...privateData(next), characterLoot: hero })
        }
        const target = profile.heroes.find((row) => row.hero.id === input.select)
        if (!target || input.active !== profile.active) return res.writeHead(409).end()
        const old = selected(profile)
        const outgoing = readDraft(input)
        if (!outgoing || (outgoing.hero?.id ?? 'starter') !== old.hero.id || input.generation !== old.condition.generation) {
          return res.writeHead(409).end()
        }
        const next = {
          ...withCard(profile, { ...outgoing, hero: old.hero }, old.condition),
          active: target.hero.id,
          condition: target.condition,
        }
        saveProfile(key, next)
        state = { ...state, draft: { ...target.draft, hero: target.hero }, condition: target.condition }
        broadcast()
        return json(res, privateData(next))
      }

      if (req.method === 'POST' && query.has('open')) {
        if (!isKey(key) || !isKey(input.action)) return res.writeHead(400).end()
        const profile = getProfile(key)
        if (profile.lastPack?.id === input.action) return json(res, { packs: profile.packs, loot: profile.lastPack.loot })
        if (!profile.packs) return res.writeHead(409).end()
        const loot = drawPack(profile.unique)
        const packs = profile.packs - 1
        saveProfile(key, {
          ...profile,
          packs,
          unique: [...profile.unique, ...loot.filter((id) => rarity(id) === 'unique')],
          lastPack: { id: input.action, loot },
        })
        const player = readDraft(input)?.player || 'Katsoja'
        const opening = { id: input.action, player, rare: loot.filter((id) => rarity(id) !== 'regular') }
        if (opening.rare.length) {
          state = { ...state, opening }
          broadcast()
        }
        return json(res, { packs, loot })
      }

      let draft = readDraft(input)
      if (!draft) {
        res.writeHead(400).end()
        return
      }
      let hit = state.hit
      if (!isKey(key)) return res.writeHead(400).end()
      const profile = getProfile(key)
      const row = selected(profile)
      if ((draft.hero?.id ?? 'starter') !== profile.active) return res.writeHead(409).end()
      draft = { ...draft, hero: row.hero }
      let condition = row.condition
      if ((input.generation ?? 1) !== condition.generation) return res.writeHead(409).end()
      if (req.method === 'POST' && query.has('new')) {
        if (!condition.fallen && condition.spent < maxUses) return res.writeHead(409).end()
        if (profile.active !== 'starter') return res.writeHead(409).end()
        draft = { ...starterDraft, hero: row.hero, player: draft.player, background: draft.background }
        condition = { ...freshCondition, generation: condition.generation + 1 }
        saveProfile(key, withCard(profile, draft, condition))
      } else if (req.method === 'POST') {
        if (condition.fallen || condition.spent >= maxUses || input.spent !== condition.spent) return res.writeHead(409).end()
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
        const id = randomUUID()
        const heroHealth = afterCounter + healed
        const ultGain = ultFired ? 0 : (critical ? ultGainCrit : ultGainHit) + (previousHero - afterCounter > 0 ? ultGainDamaged : 0)
        const nextUlt = ultFired ? 0 : Math.min(ultMax, currentUlt + ultGain)
        condition = { ...condition, wounds: stats.vitality - heroHealth, spent: condition.spent + 1, fallen: heroHealth === 0, ult: nextUlt }
        saveProfile(key, { ...withCard(profile, draft, condition), packs: profile.packs + Number(health === 0) })
        hit = { id, draft, condition, damage, counter: previousHero - afterCounter, health, heroHealth, healed, critical, ultimate }
      } else if (JSON.stringify(row.draft) !== JSON.stringify(draft)) {
        saveProfile(key, withCard(profile, draft, condition))
      }
      state = { ...state, draft, condition, hit }
      broadcast()
      json(res, { packs: getProfile(key).packs, ownCondition: condition })
    } catch {
      res.writeHead(400).end()
    }
  }
}
