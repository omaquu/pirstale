import { kelaCombat } from '../cards/kelaCombat.mjs'
import { findBossSkill } from './raidHudOrder.mjs'
import { artPath, elements, type BossKind } from '../cards/card'
import { cardTearSeed, cardTearX } from '../cards/cardTear'
import { faceSize, imageWindow, landscapeWindow } from '../cards/face'
import { raidBosses } from '../cards/raidBosses.mjs'
import { stockTile } from '../cards/stock'
import { paintWearOverlay } from '../cards/wear'


export type BossSkillEntry = {
  name: string
  summary: string
  matchKeys: string[]
}

export type BossCardSpec = {
  id: BossKind
  name: string
  role: string
  elementId: keyof typeof elements
  tint: string
  attack: number
  shield?: number
  speed?: number
  critical?: number
  combatStrip?: [string, string][]
  gold: number
  dropMult: number
  difficultyStars: number
  background: string
  portraitUrl?: string

  emblem: string
  artAccent: [string, string, string]
  lore: string
  skills: BossSkillEntry[]
}

const baseUrl = import.meta.env.BASE_URL

export const BOSS_INTRO_DURATION_MS: Partial<Record<BossKind, number>> = {
  kela: kelaCombat.intro.durationMs,
  kitt: 6400,
  sandworm: 6800,
  gunslinger: 5600,
  lilith: 5800,
  godzilla: 5900,
  muumipappa: 5200,
  'wow-player': 5000,
  mimic: 6200,
  'iki-turso': 2200,
  spider: 2400,
  kalma: 2400,
  minotaur: 2200,
}

const ELEMENT_SHORT: Record<string, string> = {
  shadow: 'Varjo',
  ice: 'Jää',
  gold: 'Kulta',
  fire: 'Tuli',
  water: 'Vesi',
  lightning: 'Salama',
  poison: 'Myrkky',
}

export const BOSS_CARD_SPECS: Record<string, BossCardSpec> = {
  kela: {
    id: 'kela', name: raidBosses.kela.name, role: 'Päätöstehdas', elementId: 'gold',
    tint: '#e63946', attack: kelaCombat.hylkays.baseDamage,
    combatStrip: [
      ['PÄÄTÖS', String(kelaCombat.hylkays.baseDamage)],
      ['LOMAKE', String(kelaCombat.hakemusrumba.baseDamage)],
      ['LEIMA', String(kelaCombat.karenssi.baseDamage)],
      ['VAROITUS', `${(kelaCombat.karenssi.impactMs / 1000).toLocaleString('fi-FI')} s`],
      ['SAALIS', `${raidBosses.kela.equipDropMult.toFixed(2)}×`],
    ],
    gold: raidBosses.kela.goldReward, dropMult: raidBosses.kela.equipDropMult, difficultyStars: 4,
    background: 'cyber', emblem: '✕', artAccent: ['#0c182f', '#224571', '#ff5964'],
    lore: 'Loputon jono, puuttuva liite ja punainen leimasin — yksikään sankari ei selviä ilman kolmea selvityspyyntöä.',
    skills: [
      { name: kelaCombat.hylkays.label, summary: `Yksi kohde · ${kelaCombat.hylkays.baseDamage} perusvahinkoa`, matchKeys: ['hylkays', 'hylätty'] },
      { name: kelaCombat.hakemusrumba.label, summary: `Kaikki · seuraavan vuoron vahinko −${Math.round(100 * (1 - kelaCombat.hakemusrumba.damageFactor))} %`, matchKeys: ['hakemusrumba', 'liite puuttuu'] },
      { name: kelaCombat.karenssi.label, summary: `Jättileima · ${kelaCombat.karenssi.baseDamage} perusvahinkoa yhdelle`, matchKeys: ['karenssi'] },
    ],
  },
  'iki-turso': {
    id: 'iki-turso',
    name: 'Iki-Turso',
    role: 'Merihirviö',
    elementId: 'water',
    tint: '#e63946',
    attack: 30,
    shield: 18,
    speed: 14,
    critical: 18,
    gold: 1,
    dropMult: 1.45,
    difficultyStars: 5,
    background: 'sea',

    emblem: '🐙',
    artAccent: ['#2b070e', '#6d1222', '#ff5964'],
    lore: 'Muinaisten myrskyjen meripeto, joka nousee syvyyksistä vasta kun laivat ovat unohtaneet pelätä pimeää vettä.',
    skills: [
      { name: 'Vesisuihku', summary: 'Suuntautunut painesuihku kohteeseen', matchKeys: ['attack', 'vesisuihku', 'suihku'] },
      { name: 'Purema', summary: 'Raskas lähihyökkäys eturivin pelaajaan', matchKeys: ['bite', 'purema'] },
      { name: 'Sukellus', summary: 'Sukeltaa ja iskee takaisin pintaan', matchKeys: ['dive', 'sukellus', 'paluuisku'] },
      { name: 'Pyyhkäisy', summary: 'Laaja alueisku pelaajapaikkojen yli', matchKeys: ['sweep', 'pyyhkäisy', 'pyyhkaisy'] },
    ],
  },
  spider: {
    id: 'spider',
    name: 'Varjolukki',
    role: 'Luolapeto',
    elementId: 'poison',
    tint: '#e63946',
    attack: 24,
    shield: 14,
    speed: 19,
    critical: 20,
    gold: 1,
    dropMult: 1.35,
    difficultyStars: 4,
    background: 'goth',

    emblem: '🕷',
    artAccent: ['#2b070e', '#681122', '#ff5964'],
    lore: 'Kehrää varjoista seittiä, josta ei kuulu huutoa — vain hiljainen rapina ennen myrkkypuremaa.',
    skills: [
      { name: 'Seittilaukaus', summary: 'Sitoo seittiin · iskuvahinko −40% (2k)', matchKeys: ['shot', 'spider_web', 'seittilaukaus', 'seitti'] },
      { name: 'Myrkkypurema', summary: 'Raskas purema + myrkky (2k)', matchKeys: ['bite', 'spider_bite', 'myrkkypurema', 'purema'] },
      { name: 'Seittisade', summary: 'Alueisku kaikille + seittiriski', matchKeys: ['rain', 'web_rain', 'seittisade'] },
    ],
  },
  kalma: {
    id: 'kalma',
    name: 'Kalma',
    role: 'Luurankokuningas',
    elementId: 'shadow',
    tint: '#e63946',
    attack: 26,
    shield: 24,
    speed: 13,
    critical: 15,
    gold: 1,
    dropMult: 1.4,
    difficultyStars: 4,
    background: 'goth',

    emblem: '💀',
    artAccent: ['#28070d', '#5c101e', '#ff5964'],
    lore: 'Unohdetun valtakunnan luurankokuningas, joka kantaa kaatuneiden sotureiden kilpiä omana haarniskanaan.',
    skills: [
      { name: 'Kiertävät pääkallot', summary: 'Kallot kiertävät kohteita ja osuvat', matchKeys: ['skulls', 'pääkallot', 'kallo'] },
      { name: 'Kilpiluusto', summary: 'Saa 33% max-HP imukilven', matchKeys: ['shield', 'kilpiluusto'] },
      { name: 'Luupyörremyrsky', summary: 'Pyörreisku vahingoittaa kohteita', matchKeys: ['vortex', 'luupyörre', 'pyörre'] },
      { name: 'Luurangon raapaisu', summary: 'Nopea syöksyisku lähikohteeseen', matchKeys: ['scratch', 'claw', 'raapaisu', 'swipe'] },
    ],
  },
  kitt: {
    id: 'kitt',
    name: 'K.I.T.T.',
    role: 'Kyberauto',
    elementId: 'fire',
    tint: '#e63946',
    attack: 29,
    shield: 20,
    speed: 24,
    critical: 20,
    gold: 1,
    dropMult: 1.42,
    difficultyStars: 4,
    background: 'cyber',
    emblem: '🏎',
    artAccent: ['#2d0610', '#780e24', '#ff3b5c'],
    lore: 'Punainen skanneri vilkkuu pimeässä, renkaat ulvovat asvaltilla ja tekoäly on laskenut tappiosi jo kolme kierrosta etukäteen.',
    skills: [
      { name: 'Kaksoisrynnäkkö', summary: 'Osuu 2 vierekkäiseen + tainnutus', matchKeys: ['ram', 'rynnäkkö', 'kaksois'] },
      { name: 'Droonin savupommi', summary: 'Sokeuttaa 3 hahmoa (30% huti)', matchKeys: ['smoke', 'savupommi', 'drooni'] },
      { name: 'EMP Neon Pulse', summary: 'AoE · pelaajien vahinko −15% (1k)', matchKeys: ['emp', 'pulse', 'neon'] },
      { name: 'Suditus-pyörähdys', summary: 'AoE-aluevahinko + poltto kaikille', matchKeys: ['donut', 'drift', 'suditus', 'turbo'] },
    ],
  },
  sandworm: {
    id: 'sandworm',
    name: 'Hiekkamato',
    role: 'Aavikkotitaani',
    elementId: 'fire',
    tint: '#e63946',
    attack: 31,
    shield: 22,
    speed: 12,
    critical: 16,
    gold: 1,
    dropMult: 1.44,
    difficultyStars: 5,
    background: 'sunset',
    emblem: '🪱',
    artAccent: ['#2f090b', '#7a1919', '#ff5952'],
    lore: 'Dyynien alla liukuva muinainen kolossi. Jos maa alkaa täristä jalkojesi alla, on jo liian myöhäistä juosta.',
    skills: [
      { name: 'Maanjäristys (3× AoE)', summary: 'Sukeltaa ja tärisyttää 3× koko ryhmää', matchKeys: ['burrow_quake', 'maanjäristys', 'järistys'] },
      { name: 'Ilmasyöksy (4 kohd.)', summary: 'Pidentyy ja lässähtää 4 pelaajan päälle', matchKeys: ['sky_dive', 'dive', 'ilmasyöksy', 'syöksy'] },
      { name: 'Kivisylky (3 kiveä)', summary: 'Sylkee 3 kivenpalaa yhteen kohteeseen', matchKeys: ['rock_spit', 'spit', 'kivisylky', 'kivi'] },
    ],
  },
  gunslinger: {
    id: 'gunslinger',
    name: 'Billy the Kid',
    role: 'Pyssysankari',
    elementId: 'fire',
    tint: '#e63946',
    attack: 28,
    shield: 12,
    speed: 26,
    critical: 28,
    gold: 1,
    dropMult: 1.44,
    difficultyStars: 4,
    background: 'sunset',
    emblem: '🤠',
    artAccent: ['#2c080b', '#75151c', '#ff5959'],
    lore: 'Hattu silmillä, sormi liipaisimella — legenda kertoo, että varjo kaatuu vasta sen jälkeen kun kuusi laukausta on jo ammuttu.',
    skills: [
      { name: 'Pikaveto (3 laukausta)', summary: 'Ampuu nopeasti 3 pelaajaa peräkkäin', matchKeys: ['quick_draw', 'pikaveto'] },
      { name: 'Tuplalaukaus (2 · Stun)', summary: 'Kaksi revolveria + stun 2 kierrosta', matchKeys: ['twin_stun', 'tuplalaukaus'] },
      { name: 'Tuijotus (Pelko −30%)', summary: 'Pelaajien vahinko −30% (5 kierrosta)', matchKeys: ['stare_down', 'tuijotus', 'pelko'] },
      { name: 'Tuplarevolverit (Ult)', summary: 'Tulittaa kaikkia elossa olevia', matchKeys: ['dual_barrage', 'revolver', 'ultimate', 'tuplarevolver'] },
    ],
  },
  lilith: {
    id: 'lilith',
    name: 'Lilith',
    role: 'Veridemoni',
    elementId: 'shadow',
    tint: '#e63946',
    attack: 33,
    shield: 18,
    speed: 20,
    critical: 24,
    gold: 1,
    dropMult: 1.48,
    difficultyStars: 5,
    background: 'goth',

    emblem: '🦇',
    artAccent: ['#290509', '#6e0d19', '#ff4757'],
    lore: 'Karmiininpunaisen yön valtiatar, jonka terälehdet lupaavat ikuista voimaa mutta sitovat jokaisen uhrin verikahleisiin.',
    skills: [
      { name: 'Veriterälehdet (AoE)', summary: 'Veriset terälehdet satavat kaikille', matchKeys: ['petals', 'veriterälehdet', 'terälehd'] },
      { name: 'Verikahleet (Linkki)', summary: '2 pelaajaa jakavat 50% vahingosta', matchKeys: ['chains', 'verikahleet', 'kahle'] },
      { name: 'Veripyörremyrsky', summary: 'Kauhu (−25% dmg) + 30% huti', matchKeys: ['blood_tornado', 'veripyörre', 'pyörremyrsky'] },
      { name: 'Verilätäkkö & Raapaisu', summary: 'Krit −50% (2k) · tuplaraapaisu', matchKeys: ['blood_blight', 'puddle', 'claw', 'lätäkkö', 'raapaisu'] },
    ],
  },
  godzilla: {
    id: 'godzilla',
    name: 'Godzilla',
    role: 'Titaanihirviö',
    elementId: 'lightning',
    tint: '#e63946',
    attack: 36,
    shield: 28,
    speed: 11,
    critical: 20,
    gold: 1,
    dropMult: 1.5,
    difficultyStars: 5,
    background: 'cyber',
    emblem: '🦖',
    artAccent: ['#2b070e', '#6d1220', '#ff5464'],
    lore: 'Sinisen atomihehkun ympäröimä hirviöiden kuningas — sen karjaisu repii taivaan auki ennen kuin yksikään sankari ehtii väistää.',
    skills: [
      { name: 'Atomisäde (4 kohd.)', summary: 'Sininen atomilaser 4 pelaajan yli', matchKeys: ['atomic_breath', 'laser', 'atomisäde'] },
      { name: 'Jättitallaus (3 · Stun)', summary: 'Asfalttiaalto tainnuttaa 3 pelaajaa', matchKeys: ['stomp', 'tallaus', 'jättitallaus'] },
      { name: 'Kerrostalon Heitto', summary: 'Repii betonipalan 2 pelaajaan', matchKeys: ['building_throw', 'kerrostalo', 'heitto'] },
      { name: 'Titaanikarjaisu (AoE)', summary: 'Pelaajien vahinko −30% (3 kierrosta)', matchKeys: ['roar', 'karjaisu', 'titaanikarjaisu'] },
    ],
  },
  muumipappa: {
    id: 'muumipappa',
    name: 'Muumipappa',
    role: 'Muumilaakson Isä',
    elementId: 'ice',
    tint: '#e63946',
    attack: 29,
    shield: 19,
    speed: 17,
    critical: 22,
    gold: 1,
    dropMult: 1.48,
    difficultyStars: 5,
    background: 'forest',
    emblem: '🎩',
    artAccent: ['#2b080e', '#6f1322', '#ff5964'],
    lore: 'Silinteri vinossa, piippu sauhuten ja haulikko olalla — seikkailunhaluinen laakson isä ei peräänny edes Mörön edessä.',
    skills: [
      { name: 'Haulikon Laukaus (3)', summary: 'Leveä hauliparvi enintään 3 pelaajaan', matchKeys: ['shotgun', 'haulikko', 'haulikon'] },
      { name: 'Mörön Tulo (AoE · Jää)', summary: 'Mörkö liukuu pöydän halki jäädyttäen', matchKeys: ['groke', 'mörkö', 'mörön'] },
      { name: 'Piippusavu (3 · Sokeus)', summary: 'Savupilvi sokeuttaa 3 pelaajaa (30%)', matchKeys: ['pipe', 'piippu', 'savu'] },
      { name: 'Tuplapiippu (2 · Stun)', summary: 'Kaksipiippuinen tainnuttaa 2 pelaajaa', matchKeys: ['double_barrel', 'tuplapiippu'] },
    ],
  },
  'wow-player': {
    id: 'wow-player',
    name: 'WoW-pelaaja',
    role: 'Raidinörtti',
    elementId: 'poison',
    tint: '#e63946',
    attack: 31,
    shield: 16,
    speed: 21,
    critical: 25,
    gold: 1,
    dropMult: 1.5,
    difficultyStars: 5,
    background: 'cyber',
    emblem: '⌨',
    artAccent: ['#2a070d', '#6e121f', '#ff5464'],
    lore: 'Kolme päivää unta vailla, energiajuomatölkit pinossa ja raidijohtajan mikrofoni punaisella — älä koskaan seiso tulessa.',
    skills: [
      { name: 'Näppäimistömurska (3)', summary: 'RGB-näppäimistö tainnuttaa 3 pelaajaa', matchKeys: ['keyboard', 'näppäimistö', 'smash'] },
      { name: 'Energiajuomalätäkkö', summary: 'AoE-lätäkkö · vahinko −25% (2k)', matchKeys: ['energy_spill', 'energia', 'lätäkkö'] },
      { name: 'Mikrofoniraivo (AoE)', summary: 'Aiheuttaa kauhua ja sokeutta ryhmälle', matchKeys: ['mic_rage', 'mikkiraivo', 'mikrofoni', 'raivo'] },
      { name: 'Kuumat Pizzapalat (2)', summary: 'Sinkoaa 2 kohteeseen + poltto (2k)', matchKeys: ['hot_pocket', 'pizza', 'pizzapalat'] },
    ],
  },
  minotaur: {
    id: 'minotaur',
    name: 'Minotaurus',
    role: 'Labyrintin Peto',
    elementId: 'fire',
    tint: '#e63946',
    attack: 30,
    shield: 21,
    speed: 16,
    critical: 18,
    gold: 1,
    dropMult: 1.44,
    difficultyStars: 4,
    background: 'sunset',

    emblem: '🐂',
    artAccent: ['#2c080c', '#6e141c', '#ff5959'],
    lore: 'Kivisen labyrintin ikuinen vartija, joka ei tunne armoa — vain raskaan kaviotöminän ja sarvien murskaavan voiman.',
    skills: [
      { name: 'Sarvirynnäkkö', summary: 'Ryntää kohteeseen sarvet edellä', matchKeys: ['gore', 'sarvi', 'rynnäkkö'] },
      { name: 'Raskas Nyrkinisku', summary: 'Syöksyy eteen ja murskaa kohteen', matchKeys: ['strike', 'nyrkki', 'isku'] },
    ],
  },
  mimic: {
    id: 'mimic',
    name: 'Mimic',
    role: 'Aarrepeto',
    elementId: 'gold',
    tint: '#e63946',
    attack: 32,
    shield: 20,
    speed: 18,
    critical: 22,
    gold: 1,
    dropMult: 1.46,
    difficultyStars: 5,
    background: 'goth',
    emblem: '🎰',
    artAccent: ['#2d0711', '#751128', '#ff4764'],
    lore: 'Kiiltävä kulta houkuttelee ahneimmat lähelle, kunnes kansi napsahtaa auki ja paljastaa terävät hampaat — kukaan ei voita ilmaiseksi.',
    skills: [
      { name: 'Paljastus & Peilikosto', summary: 'Palauttaa jokaisen pelaajan 1. iskun', matchKeys: ['reveal', 'mirror', 'kukaan ei voita', 'ota omasi', 'paljastus', 'peilikosto'] },
      { name: 'Kielenisku (Stun)', summary: 'Pitkä kieli tainnuttaa 1 kierrokseksi', matchKeys: ['tongue', 'tule lähemmäs', 'kielenisku', 'kieli'] },
      { name: 'Ahmaisu (2 · Myrkky)', summary: 'Haukkaa 2 pelaajaa + myrkky (2k)', matchKeys: ['chomp', 'nami nami', 'ahmaisu', 'bite'] },
      { name: 'Kelamyrsky (AoE)', summary: 'Sokeuttaa koko ryhmän (50% ohi)', matchKeys: ['reel_storm', 'pyöräytetään', 'kelamyrsky', 'kela'] },
    ],
  },
}

export function getBossCardSpec(bossId: BossKind, fallbackName?: string): BossCardSpec {
  const existing = BOSS_CARD_SPECS[bossId]
  if (existing) {
    return { ...existing, portraitUrl: `${baseUrl}cards/boss-art/${existing.id}.webp` }
  }
  const raw = (raidBosses as Record<string, { name?: string; element?: string; goldReward?: number; equipDropMult?: number }>)[bossId]
  const elKey = (raw?.element && raw.element in elements ? raw.element : 'shadow') as keyof typeof elements
  return {
    id: bossId,
    name: fallbackName || raw?.name || bossId,
    role: 'Raidibossi',
    elementId: elKey,
    tint: '#e63946',
    attack: 28,
    shield: 18,
    speed: 16,
    critical: 18,
    gold: raw?.goldReward ?? 1,
    dropMult: raw?.equipDropMult ?? 1.4,
    difficultyStars: 4,
    background: 'goth',
    emblem: '👑',
    artAccent: ['#2a070d', '#6e121f', '#ff5464'],
    lore: 'Pirstalen areenan pelätty vartija, joka testaa jokaisen korttiryhmän kestävyyden loppuun saakka.',
    skills: [
      { name: 'Pääisku', summary: 'Raskas kohdehyökkäys eturiviin', matchKeys: ['attack', 'isku', 'counter'] },
      { name: 'Alueisku', summary: 'Vahingoittaa koko ryhmää', matchKeys: ['sweep', 'aoe', 'nova', 'breath'] },
    ],
  }
}

export function bossBgImageUrl(background: string): string {
  const known = new Set(['cyber', 'forest', 'goth', 'sea', 'sunset', 'vapor'])
  const key = known.has(background) ? background : 'goth'
  return `${artPath}/bg-${key}.png`
}

export function matchActiveBossSkillIndex(spec: BossCardSpec, activeHint?: string): number {
  return findBossSkill(spec.skills, activeHint)
}

function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, color: string | CanvasGradient) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fillStyle = color
  ctx.fill()
}

/**
 * Paints the rich Crimson-Red Pirstale Boss Cardstock Surface (identical 512×720 geometry to HeroCard).
 */
function paintRedBossSurface(ctx: CanvasRenderingContext2D, angle = 0, alive = true) {
  const { width, height } = faceSize
  ctx.clearRect(0, 0, width, height)
  ctx.save()

  // Metallic crimson-ruby outer border
  const rimGrad = ctx.createLinearGradient(0, 0, width, height)
  if (alive) {
    rimGrad.addColorStop(0, '#ff6b78')
    rimGrad.addColorStop(0.28, '#d91e36')
    rimGrad.addColorStop(0.55, '#8f0d1e')
    rimGrad.addColorStop(0.82, '#ef2d44')
    rimGrad.addColorStop(1, '#ff848e')
  } else {
    rimGrad.addColorStop(0, '#8f3038')
    rimGrad.addColorStop(0.5, '#59161e')
    rimGrad.addColorStop(1, '#7a252d')
  }
  panel(ctx, 2, 2, 508, 716, 25, rimGrad)
  panel(ctx, 10, 10, 492, 700, 19, '#2b080e')
  panel(ctx, 17, 17, 478, 686, 14, '#471019')
  panel(ctx, 22, 21, 468, 402, 10, '#2a070d')

  // Cardstock grain & crimson guilloche wave lines
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(2, 2, 508, 716, 25)
  ctx.clip()
  const grain = ctx.createPattern(stockTile('legendary', angle, 'epic'), 'repeat')
  if (grain) {
    ctx.fillStyle = grain
    ctx.globalAlpha = 0.58
    ctx.fillRect(0, 0, width, height)
  }
  // Subtle ruby diagonal sheen across card body
  const wash = ctx.createLinearGradient(0, 0, width, height)
  wash.addColorStop(0, 'rgba(255, 68, 88, 0.24)')
  wash.addColorStop(0.45, 'rgba(130, 12, 28, 0.08)')
  wash.addColorStop(1, 'rgba(255, 58, 76, 0.22)')
  ctx.globalAlpha = 1
  ctx.fillStyle = wash
  ctx.fillRect(0, 0, width, height)

  ctx.globalAlpha = 0.26
  ctx.strokeStyle = '#ff6b78'
  ctx.lineWidth = 0.9
  for (let line = 0; line < 16; line++) {
    ctx.beginPath()
    for (let x = 0; x <= width; x += 3) {
      const y = 653 + line * 2 + 5 * Math.sin(x / 16 + line * 0.48) + 4 * Math.sin(x / 39)
      if (x === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  ctx.restore()

  // Crisp glowing red inner frame stroke
  ctx.beginPath()
  ctx.roundRect(5, 5, 502, 710, 23)
  ctx.strokeStyle = alive ? 'rgba(255, 166, 172, 0.72)' : 'rgba(180, 96, 104, 0.45)'
  ctx.lineWidth = 2
  ctx.stroke()

  // Transparent art aperture cutout (exact `imageWindow` from HeroCard)
  const { x, y: top, width: w, height: h } = imageWindow
  panel(ctx, x - 5, top - 5, w + 10, h + 10, 8, alive ? '#e63946' : '#7d262e')
  panel(ctx, x - 3, top - 3, w + 6, h + 6, 6, '#1a0509')
  ctx.globalCompositeOperation = 'destination-out'
  panel(ctx, x, top, w, h, 5, '#000')
  ctx.restore()
}

/**
 * Renders the Red 512×720 Pirstale Boss Playing Card frame, including:
 * - Always `0/maxHp HP` when defeated (never replaced by text)
 * - Exact 5-column stat strip matching HeroCard
 * - Glowing radiant highlight on `activeSkillIndex` whenever the boss uses a skill!
 */
export function paintBossCardFace(
  ctx: CanvasRenderingContext2D,
  spec: BossCardSpec,
  liveHp: number,
  maxHp: number,
  resistances: string[],
  weaknesses: string[],
  activeSkillIndex = -1,
  angle = 0,
) {
  const hpVal = Math.max(0, Math.round(liveHp))
  const maxVal = Math.max(1, Math.round(maxHp))
  const alive = hpVal > 0
  const el = elements[spec.elementId] ?? elements.shadow

  paintRedBossSurface(ctx, angle, alive)

  ctx.save()
  const text = (
    value: string,
    x: number,
    y: number,
    font: string,
    color: string,
    align: CanvasTextAlign = 'left',
    maxWidth?: number,
  ) => {
    ctx.font = font
    ctx.textAlign = align
    ctx.fillStyle = color
    if (maxWidth !== undefined) ctx.fillText(value, x, y, maxWidth)
    else ctx.fillText(value, x, y)
  }

  // Top-left element finish tag
  text(`RAIDIBOSSI · ${el.label.toLocaleUpperCase('fi')}`, 35, 54, 'bold 18px sans-serif', '#ff8c96', 'left', 300)

  // Top-right 5 crimson ruby difficulty gems
  const stars = Math.max(1, Math.min(5, spec.difficultyStars))
  for (let i = 0; i < 5; i++) {
    const sx = 362 + i * 24
    const sy = 33
    const active = i < stars
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(sx, sy, 19, 19, 4)
    if (active) {
      ctx.shadowColor = '#ff3b52'
      ctx.shadowBlur = 10
      ctx.fillStyle = '#ff384e'
      ctx.fill()
      ctx.shadowBlur = 0
      ctx.fillStyle = 'rgba(255,225,228,0.52)'
      ctx.fillRect(sx + 3, sy + 3, 13, 4)
      ctx.strokeStyle = '#ffdce0'
      ctx.lineWidth = 1.4
      ctx.stroke()
    } else {
      ctx.fillStyle = 'rgba(24, 6, 10, 0.78)'
      ctx.fill()
      ctx.strokeStyle = 'rgba(156, 72, 84, 0.45)'
      ctx.lineWidth = 1.2
      ctx.stroke()
    }
    ctx.restore()
  }

  // Boss Name & Live HP (ALWAYS `0/maxHp HP` when dead!)
  text(spec.name, 32, 102, 'bold 45px Georgia', '#fff2f0', 'left', 248)
  const hpText = `${hpVal}/${maxVal} HP`
  text(hpText, 476, 90, 'bold 28px Georgia', alive ? '#ffd4d0' : '#ff7b89', 'right', 184)

  // Role · Element + Resist/Weakness summary
  const roleLine = `${spec.role}  ·  ${el.label}`
  text(roleLine, 32, 451, 'bold 21px Georgia', '#ffeceb', 'left', 246)

  const resStr = resistances.map((r) => ELEMENT_SHORT[r] ?? r).join('/')
  const weakStr = weaknesses.map((w) => ELEMENT_SHORT[w] ?? w).join('/')
  if (resStr || weakStr) {
    const badgeText = [resStr ? `🛡 ${resStr}` : '', weakStr ? `⚡ ${weakStr}` : ''].filter(Boolean).join('  ')
    text(badgeText, 476, 450, 'bold 14px sans-serif', '#ffd2d6', 'right', 210)
  }

  // Exact 5-column stat strip (identical geometry to HeroCard)
  const stats: [string, string][] = spec.combatStrip ?? [
    ['HYÖKK.', String(spec.attack)],
    ['SUOJA', String(spec.shield)],
    ['NOP.', String(spec.speed)],
    ['KRIT.', `${spec.critical}%`],
    ['SAALIS', `${spec.dropMult.toFixed(2)}×`],
  ]
  stats.forEach(([label, value], i) => {
    const colX = 33 + i * 91
    text(label, colX, 480, 'bold 15px sans-serif', '#e3b8be')
    const glowAtk = i === (spec.combatStrip ? activeSkillIndex : 0) && activeSkillIndex >= 0
    if (glowAtk) {
      ctx.save()
      ctx.shadowColor = '#ffaa44'
      ctx.shadowBlur = 16
      text(value, colX, 507, 'bold 28px Georgia', '#fff7cc')
      ctx.restore()
    } else {
      text(value, colX, 507, i === 4 ? 'bold 23px Georgia' : 'bold 27px Georgia', i === 4 ? '#ffe08c' : '#fff5f2')
    }
  })

  // Crimson divider line
  ctx.fillStyle = '#ff6b78'
  ctx.globalAlpha = 0.52
  ctx.fillRect(33, 520, 446, 1.4)
  ctx.globalAlpha = 1

  // Word-wrap helper for compact skill tiles & lore prose
  const wrapLines = (str: string, maxW: number, font: string, maxLines: number): string[] => {
    ctx.font = font
    const words = str.split(/\s+/).filter(Boolean)
    const lines: string[] = []
    let cur = ''
    for (const word of words) {
      const test = cur ? `${cur} ${word}` : word
      if (ctx.measureText(test).width <= maxW || !cur) {
        cur = test
      } else {
        lines.push(cur)
        cur = word
        if (lines.length >= maxLines - 1) break
      }
    }
    if (cur && lines.length < maxLines) lines.push(cur)
    if (lines.length === maxLines) {
      let last = lines[maxLines - 1]
      while (last.length > 3 && ctx.measureText(last).width > maxW) last = last.slice(0, -2) + '…'
      lines[maxLines - 1] = last
    }
    return lines
  }

  // Printed Boss Skills in a clean horizontal side-by-side row — active skill glows brightly!
  const maxSkills = spec.skills.slice(0, 4)
  const skillCount = Math.max(1, maxSkills.length)
  const rowX = 30
  const rowW = 452
  const gap = 7
  const tileW = (rowW - gap * (skillCount - 1)) / skillCount
  const tileY = 528
  const tileH = 88
  const titleFont = skillCount >= 4 ? 'bold 12.5px Georgia' : 'bold 13.5px Georgia'
  const summaryFont = skillCount >= 4 ? '11px Georgia' : '12px Georgia'

  maxSkills.forEach((skill, idx) => {
    const x = rowX + idx * (tileW + gap)
    const isActiveSkill = idx === activeSkillIndex

    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x, tileY, tileW, tileH, 7)
    if (isActiveSkill) {
      const grad = ctx.createLinearGradient(x, tileY, x + tileW, tileY + tileH)
      grad.addColorStop(0, 'rgba(255, 92, 52, 0.56)')
      grad.addColorStop(0.5, 'rgba(255, 206, 78, 0.42)')
      grad.addColorStop(1, 'rgba(255, 76, 56, 0.52)')
      ctx.fillStyle = grad
      ctx.shadowColor = '#ff9438'
      ctx.shadowBlur = 16
      ctx.fill()
      ctx.shadowBlur = 0
      ctx.lineWidth = 1.8
      ctx.strokeStyle = '#ffeb9c'
      ctx.stroke()
    } else {
      ctx.fillStyle = 'rgba(24, 5, 10, 0.58)'
      ctx.fill()
      ctx.lineWidth = 1
      ctx.strokeStyle = 'rgba(255, 118, 130, 0.32)'
      ctx.stroke()
    }

    const innerW = tileW - 10
    const titleLines = wrapLines(`✦ ${skill.name}`, innerW, titleFont, 2)
    titleLines.forEach((line, li) => {
      if (isActiveSkill) {
        ctx.shadowColor = '#ffcf54'
        ctx.shadowBlur = 10
      }
      text(line, x + 5, tileY + 17 + li * 14, titleFont, isActiveSkill ? '#fffbe0' : '#ffd8b0', 'left', innerW)
    })
    ctx.shadowBlur = 0

    const sumStartY = tileY + 17 + titleLines.length * 14 + 4
    const maxSumLines = titleLines.length > 1 ? 2 : 3
    const sumLines = wrapLines(skill.summary, innerW, summaryFont, maxSumLines)
    sumLines.forEach((line, li) => {
      text(line, x + 5, sumStartY + li * 13, summaryFont, isActiveSkill ? '#fff3cc' : '#efd0d6', 'left', innerW)
    })
    ctx.restore()
  })

  // Crimson divider + Boss Lore (Tarinateksti) cleanly below the skills row!
  ctx.fillStyle = '#ff6b78'
  ctx.globalAlpha = 0.42
  ctx.fillRect(33, 624, 446, 1)
  ctx.globalAlpha = 1

  const loreText = spec.lore || 'Pirstalen areenan pelätty vartija.'
  const loreFont = 'italic 13.5px Georgia'
  const loreLines = wrapLines(loreText, 446, loreFont, 3)
  loreLines.forEach((line, li) => {
    text(line, 33, 642 + li * 16, loreFont, '#f4d5da', 'left', 446)
  })

  // Footer (always visible since the bottom HP slider bar has been removed!)
  ctx.fillStyle = '#ff6b78'
  ctx.globalAlpha = 0.36
  ctx.fillRect(33, 684, 446, 1)
  ctx.globalAlpha = 1
  text(`RAIDIBOSSI · ${spec.gold} KULTAA`, 33, 701, 'bold 13.5px sans-serif', '#f0bec6', 'left', 230)
  text(`VASTUS −40% · HEIKKOUS +30%`, 477, 701, 'bold 12.5px sans-serif', '#ffd9b0', 'right', 240)

  ctx.restore()
}

const TORN_SCALE = 0.79

function clamp01(v: number) {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = clamp01((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

/**
 * Renders a realistic slow progressive tear down the jagged `cardTearX` seam (`progress`: 0 → 1):
 * - 0.00..0.16: Card pinches & bends slightly at the top center corner with fold crease shading
 * - 0.16..0.86: Rip frontier travels slowly from top to bottom, peeling & bending the two torn upper
 *   flaps apart around the live rip pivot while the lower un-torn cardstock stays joined and flexes,
 *   shedding tiny paper fibers from the rip point
 * - 0.86..1.00: Final fiber snaps free and both halves settle smoothly into the classic separated torn pose!
 */
export function paintProgressiveCardTear(
  output: CanvasRenderingContext2D,
  sheet: HTMLCanvasElement,
  seed: number,
  progress: number,
) {
  const { width, height } = faceSize
  const p = clamp01(progress)
  const samples = 192
  const seam = Array.from({ length: samples + 1 }, (_, i) => {
    const y = i / samples
    const x = cardTearX(1 - y, seed)
    return [x * width, y * height] as const
  })

  output.clearRect(0, 0, width, height)

  // Phase 3 (0.86..1.0): Full tear reached bottom — blend smoothly into final resting separated halves
  if (p >= 0.86) {
    const settle = smoothstep(0.86, 1.0, p)
    const pop = Math.sin(settle * Math.PI) * 0.035
    const scale = 0.90 + (TORN_SCALE - 0.90) * settle + pop
    const sepX = 24 + (34 - 24) * settle
    const sepY = -6 + (-10 - -6) * settle
    const angDeg = 4.6 + ((0.1 * 180) / Math.PI - 4.6) * settle

    for (const direction of [-1, 1]) {
      const cut = new Path2D()
      seam.forEach(([x, y], i) => {
        if (i) cut.lineTo(x, y)
        else cut.moveTo(x, y)
      })
      const clip = new Path2D(cut)
      const edge = direction < 0 ? 0 : width
      clip.lineTo(edge, height)
      clip.lineTo(edge, 0)
      clip.closePath()

      output.save()
      const m = new DOMMatrix()
        .translate(width / 2 + direction * sepX, height / 2 + direction * sepY)
        .scale(scale)
        .rotate(direction * angDeg)
        .translate(-width / 2, -height / 2)
      output.transform(m.a, m.b, m.c, m.d, m.e, m.f)
      output.clip(clip, 'evenodd')
      output.drawImage(sheet, 0, 0)
      // Frayed paper edge
      output.strokeStyle = '#efe2ca'
      output.lineWidth = 5.5
      output.stroke(cut)
      output.strokeStyle = '#c8b396'
      output.lineWidth = 2.2
      output.stroke(cut)
      output.restore()
    }
    return
  }

  // Phase 1 & 2 (0.00..0.86): Slow tactile rip from top edge downward with bending/folding top flaps!
  const bendIn = smoothstep(0.0, 0.18, p)
  // Rip frontier travels downward with subtle organic paper-fiber hesitation
  const rawRip = clamp01((p - 0.10) / 0.76)
  const organicRip = clamp01(rawRip + Math.sin(rawRip * Math.PI * 5) * 0.018 * (1 - rawRip))
  const ripIndex = Math.max(1, Math.min(samples, Math.round(organicRip * samples)))
  const [ripX, ripY] = seam[ripIndex]

  // Keep slight inset margin so peeling corners never clip out of the 512×720 canvas
  const baseScale = 0.96 - bendIn * 0.055
  const flapOpen = Math.pow(organicRip, 0.72) * 0.85 + bendIn * 0.15

  output.save()
  output.translate(width / 2, height / 2)
  output.scale(baseScale, baseScale)
  output.translate(-width / 2, -height / 2)

  // A. Lower un-torn section (y >= ripY): stays joined together while gently flexing with tension crease!
  if (ripIndex < samples) {
    output.save()
    const lowerClip = new Path2D()
    lowerClip.rect(-12, ripY - 1, width + 24, height - ripY + 14)
    output.clip(lowerClip)
    output.drawImage(sheet, 0, 0)

    // Subtle paper-fold tension crease & shadow running just below the live tear tip
    const creaseH = Math.min(height - ripY, 160)
    if (creaseH > 6) {
      const creaseGrad = output.createLinearGradient(ripX - 42, ripY, ripX + 42, ripY)
      creaseGrad.addColorStop(0, 'rgba(0,0,0,0)')
      creaseGrad.addColorStop(0.38, `rgba(12, 4, 8, ${(0.28 * bendIn).toFixed(3)})`)
      creaseGrad.addColorStop(0.5, `rgba(255, 240, 218, ${(0.34 * bendIn).toFixed(3)})`)
      creaseGrad.addColorStop(0.62, `rgba(12, 4, 8, ${(0.28 * bendIn).toFixed(3)})`)
      creaseGrad.addColorStop(1, 'rgba(0,0,0,0)')
      output.fillStyle = creaseGrad
      output.fillRect(ripX - 42, ripY, 84, creaseH)
    }
    output.restore()
  }

  // B. Upper torn flaps (y <= ripY): pivot around the live rip tip (ripX, ripY), bending & folding apart!
  for (const direction of [-1, 1]) {
    const cut = new Path2D()
    for (let i = 0; i <= ripIndex; i++) {
      const [sx, sy] = seam[i]
      if (i === 0) cut.moveTo(sx, sy)
      else cut.lineTo(sx, sy)
    }
    const flapClip = new Path2D(cut)
    const edge = direction < 0 ? 0 : width
    flapClip.lineTo(edge, ripY + 1)
    flapClip.lineTo(edge, 0)
    flapClip.closePath()

    // Left flap peels slightly back-left, right flap bends forward-right (real hand-tearing fold!)
    const peelAngleDeg = direction * (1.8 * bendIn + 9.2 * flapOpen)
    const pullX = direction * (1.5 * bendIn + 15.5 * flapOpen)
    const pullY = direction < 0 ? -4.5 * flapOpen : 5.5 * flapOpen
    // Subtle 3D paper-bend foreshortening + shear so the torn top corner visibly folds!
    const bendScaleX = 1 - (direction > 0 ? 0.055 : 0.032) * flapOpen
    const bendSkewY = direction * (0.045 * bendIn + 0.085 * flapOpen)

    output.save()
    output.translate(ripX + pullX, ripY + pullY)
    output.rotate((peelAngleDeg * Math.PI) / 180)
    output.transform(bendScaleX, bendSkewY, 0, 1, 0, 0)
    output.translate(-ripX, -ripY)

    // Cast soft drop-shadow behind the bent right flap as it folds forward over the tear!
    if (direction > 0) {
      output.shadowColor = 'rgba(0, 0, 0, 0.58)'
      output.shadowBlur = 14
      output.shadowOffsetX = -6
      output.shadowOffsetY = 6
    }

    output.save()
    output.clip(flapClip, 'evenodd')
    output.drawImage(sheet, 0, 0)
    output.shadowColor = 'transparent'

    // Realistic paper-bend lighting gradient across the folded flap
    const shadeGrad = output.createLinearGradient(
      ripX,
      0,
      direction < 0 ? 0 : width,
      ripY,
    )
    if (direction > 0) {
      shadeGrad.addColorStop(0, `rgba(255, 245, 224, ${(0.26 * flapOpen).toFixed(3)})`)
      shadeGrad.addColorStop(0.28, 'rgba(255, 245, 224, 0.04)')
      shadeGrad.addColorStop(1, `rgba(10, 2, 6, ${(0.24 * flapOpen).toFixed(3)})`)
    } else {
      shadeGrad.addColorStop(0, `rgba(12, 3, 8, ${(0.34 * flapOpen).toFixed(3)})`)
      shadeGrad.addColorStop(0.32, 'rgba(12, 3, 8, 0.06)')
      shadeGrad.addColorStop(1, 'rgba(0, 0, 0, 0)')
    }
    output.fillStyle = shadeGrad
    output.fillRect(0, 0, width, ripY + 4)

    // Frayed cream paper fiber edge along the torn seam
    output.strokeStyle = '#f2e6cf'
    output.lineWidth = 6
    output.stroke(cut)
    output.strokeStyle = '#bda687'
    output.lineWidth = 2.2
    output.stroke(cut)
    output.restore()
    output.restore()
  }

  // C. Tiny paper fibers & crimson flecks popping right off the active rip tip (ripX, ripY)!
  if (organicRip > 0.03 && organicRip < 0.99) {
    output.save()
    for (let k = 0; k < 7; k++) {
      const phase = (organicRip * 9 + k * 0.37) % 1
      const ang = (k % 2 === 0 ? -1 : 1) * (0.45 + (k * 0.31) % 1.1) - Math.PI * 0.5
      const dist = phase * (24 + (k % 3) * 14)
      const px = ripX + Math.cos(ang) * dist
      const py = ripY + Math.sin(ang) * dist + phase * phase * 22
      const alpha = (1 - phase) * 0.88
      output.globalAlpha = alpha
      output.fillStyle = k % 3 === 0 ? '#f6ebd4' : '#e65a66'
      output.translate(px, py)
      output.rotate(phase * 4.2 + k)
      output.fillRect(-3.5, -1.5, 7, 3)
      output.setTransform(baseScale, 0, 0, baseScale, (width * (1 - baseScale)) / 2, (height * (1 - baseScale)) / 2)
    }
    output.restore()
  }

  output.restore()
}

/**
 * Builds the offscreen 512×720 Boss Card sheet (art + red `0/maxHp HP` frame + worn texture)
 * and renders it through `paintProgressiveCardTear` at the requested tear `progress` (0 → 1).
 */
export function buildTornBossCardSheet(
  spec: BossCardSpec,
  maxHp: number,
  resistances: string[],
  weaknesses: string[],
  bgImg: HTMLImageElement | null,
  portraitImg: HTMLImageElement | null,
): HTMLCanvasElement {
  const { width, height } = faceSize
  const sheet = document.createElement('canvas')
  sheet.width = width
  sheet.height = height
  const print = sheet.getContext('2d')
  const face = document.createElement('canvas')
  face.width = width
  face.height = height
  const frame = face.getContext('2d')
  if (!print || !frame) return sheet

  print.save()
  print.beginPath()
  print.roundRect(imageWindow.x, imageWindow.y, imageWindow.width, imageWindow.height, 4)
  print.clip()
  const bgGrad = print.createRadialGradient(256, 250, 20, 256, 260, 260)
  bgGrad.addColorStop(0, spec.artAccent[1])
  bgGrad.addColorStop(1, spec.artAccent[0])
  print.fillStyle = bgGrad
  print.fillRect(imageWindow.x, imageWindow.y, imageWindow.width, imageWindow.height)
  if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
    print.drawImage(bgImg, landscapeWindow.x, landscapeWindow.y, landscapeWindow.width, landscapeWindow.height)
  }
  if (portraitImg && portraitImg.complete && portraitImg.naturalWidth > 0) {
    const scale = Math.max(imageWindow.width / portraitImg.naturalWidth, imageWindow.height / portraitImg.naturalHeight)
    const dw = portraitImg.naturalWidth * scale
    const dh = portraitImg.naturalHeight * scale
    const dx = imageWindow.x + (imageWindow.width - dw) / 2
    const dy = imageWindow.y + (imageWindow.height - dh) * 0.22
    print.drawImage(portraitImg, dx, dy, dw, dh)
  } else {
    print.font = '112px sans-serif'
    print.textAlign = 'center'
    print.textBaseline = 'middle'
    print.fillText(spec.emblem, imageWindow.x + imageWindow.width / 2, imageWindow.y + imageWindow.height / 2)
  }
  print.restore()

  paintBossCardFace(frame, spec, 0, maxHp, resistances, weaknesses, -1, 0)
  print.drawImage(face, 0, 0)

  const seed = cardTearSeed(spec.name)
  paintWearOverlay(print, 0.92, Math.max(1, Math.round(seed * 97)), false, 0, true, true)
  return sheet
}

export function paintTornBossCard(
  output: CanvasRenderingContext2D,
  spec: BossCardSpec,
  maxHp: number,
  resistances: string[],
  weaknesses: string[],
  bgImg: HTMLImageElement | null,
  portraitImg: HTMLImageElement | null,
  progress = 1,
) {
  const sheet = buildTornBossCardSheet(spec, maxHp, resistances, weaknesses, bgImg, portraitImg)
  paintProgressiveCardTear(output, sheet, cardTearSeed(spec.name), progress)
}

export function cardRectPlacement(
  rect: { x: number; y: number; width: number; height: number },
  frame: { x: number; y: number; width: number; height: number } = { x: 0, y: 0, width: faceSize.width, height: faceSize.height },
) {
  return {
    left: `${((rect.x - frame.x) / frame.width) * 100}%`,
    top: `${((rect.y - frame.y) / frame.height) * 100}%`,
    width: `${(rect.width / frame.width) * 100}%`,
    height: `${(rect.height / frame.height) * 100}%`,
  }
}
