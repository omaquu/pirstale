import { ArenaArtLayer } from './ArenaArtLayer'
import { SpiderCavern } from './scenes/SpiderCavern'
import { SpiderArrivalEffects, SpiderTreasureDrop, spiderChestPosition, spiderLootOrigin } from './scenes/SpiderCinematic'
import { spiderArrival, spiderCue, spiderDefeat, spiderDescent, spiderTremor } from '../cards/varjolukkiCinematic.mjs'
import { SeaFloatGroup, SeaFloatMotion } from './ikiTurso/SeaFloatMotion'
import { AdaptiveRaidResolution } from './AdaptiveRaidResolution'
import { Html, OrthographicCamera, PerspectiveCamera } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { EffectComposer } from '@react-three/postprocessing'
import { Suspense, useLayoutEffect, useMemo, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { HalfFloatType, MathUtils, Scene, Vector3, type Group, type OrthographicCamera as OrthoCamera, type PerspectiveCamera as SeaCamera } from 'three'
import type { BossKind, Card, ChestDrop, Draft, PackReveal, PracticeHit } from '../cards/card'
import { DamageNumber } from '../cards/DamageNumber'
import { BossFloorGauge } from './BossFloorGauge'
import { getDevRenderSettings, isObsOverlayMode, useRenderSetting } from './devRenderSettings'
import { FlyingGoldCoins, FlyingLootPacks, type GoldFlight } from './FlyingLootPacks'
import { actorTransform, BOSS_POS, bossTargetPos, CAMERA_POS, CAMERA_TARGET, cardTransform, slotIndexFor } from './formation'
import { HologramCard } from './HologramCard'
import { RaidCardComposite, RaidCardLayer } from './RaidCardLayer'
import { InkActors, type ActorSlot } from './InkActors'
import { PlayerGaussian, usesPlayerGaussian } from './PlayerGaussian'
import { raidUnit } from '../katko-actors/units.mjs'
import { OverlayBloom } from './OverlayBloom'
import { ForegroundCrt } from './ForegroundCrt'
import { ForegroundVhs } from './ForegroundVhs'
import { PixelStrike } from './PixelStrike'
import { RaidPack } from './RaidPack'
import { RainField } from './RainField'
import { RitualTable } from './RitualTable'
import { clips, cue, fallTiming, filmCamera } from './ikiTurso/cinematic.js'
import { BEACON_REACH } from './ikiTurso/beaconOcclusion.js'
import { lootFlightStart } from '../cards/raidResults.mjs'
import type { KalmaCombat } from './kalma/kalmaTrial'
import KalmaArena, { type KalmaTrial } from './kalma/KalmaArena'
import { kelaCombat, kelaChestOpenMs } from '../cards/kelaCombat.mjs'
import type { KelaTrial } from './kela/KelaArena'
import type { KittTrial } from './kitt/KittArena'
import { KittTreasureDrop, kittChestTiming, kittHoodChestPos, kittLootOrigin } from './kitt/KittTreasureDrop'
import { KITT_BASE_Z, kittCombat } from '../cards/kittCombat.mjs'
import type { SandwormTrial } from './sandworm/SandwormArena'
import { SandwormTreasureDrop, sandwormChestTiming, sandwormCraterChestPos, sandwormLootOrigin } from './sandworm/SandwormTreasureDrop'
import { SANDWORM_BASE_Z, sandwormCombat } from '../cards/sandwormCombat.mjs'
import type { GunslingerTrial } from './gunslinger/GunslingerArena'
import { GunslingerTreasureDrop, gunslingerChestTiming, gunslingerChestPos, gunslingerLootOrigin } from './gunslinger/GunslingerTreasureDrop'
import { GUNSLINGER_BASE_Z, gunslingerCombat } from '../cards/gunslingerCombat.mjs'
import type { LilithTrial } from './lilith/LilithArena'
import { LilithTreasureDrop, lilithChestTiming, lilithChestPos, lilithLootOrigin } from './lilith/LilithTreasureDrop'
import { LILITH_BASE_Z, lilithCombat } from '../cards/lilithCombat.mjs'
import type { GodzillaTrial } from './godzilla/GodzillaArena'
import { GodzillaTreasureDrop, godzillaChestTiming, godzillaChestPos, godzillaLootOrigin } from './godzilla/GodzillaTreasureDrop'
import { GODZILLA_BASE_Z, godzillaCombat } from '../cards/godzillaCombat.mjs'
import { IkiTursoV2TreasureDrop, ikiV2ChestTiming, ikiV2ChestPos, ikiV2LootOrigin } from './ikiTursoV2/IkiTursoV2TreasureDrop'
import { IKI_V2_BASE_Z } from './ikiTursoV2/ikiV2SceneData'
import { ikiTursoCombat } from '../cards/ikiTursoCombat.mjs'
import type { MuumipappaTrial } from './muumipappa/MuumipappaArena'
import { MuumipappaTreasureDrop, muumipappaChestTiming, muumipappaChestPos, muumipappaLootOrigin } from './muumipappa/MuumipappaTreasureDrop'
import { MUUMIPAPPA_BASE_Z, muumipappaCombat } from '../cards/muumipappaCombat.mjs'
import type { WowPlayerTrial } from './wowPlayer/WowPlayerArena'
import { WowPlayerTreasureDrop, wowPlayerChestTiming, wowPlayerChestPos, wowPlayerLootOrigin } from './wowPlayer/WowPlayerTreasureDrop'
import { WOW_PLAYER_BASE_Z, wowPlayerCombat } from '../cards/wowPlayerCombat.mjs'
import { lazy } from 'react'
import type { JackpotShow } from './jackpot/JackpotArena'
import type { MinotaurSceneMove } from './minotaur/MinotaurRaidPreview'
import { jackpotLootOrigin } from '../cards/jackpotRaid.mjs'
import { playbackAges as jackpotPlaybackAges } from './jackpot/jackpotPlayback'
import { currentAction as mimicCurrentAction, deathAge as mimicDeathAge, mimicLootOrigin, revealAge as mimicRevealAge, type MimicShow } from './mimic/mimicPlayback'
import { mimicCombat, mimicDeath } from '../cards/mimicCombat.mjs'

const KelaArena = lazy(() => import('./kela/KelaArena'))
const kelaLootOrigin: [number, number, number] = [0, .30, -1.55]
const KittArena = lazy(() => import('./kitt/KittArena'))
const SandwormArena = lazy(() => import('./sandworm/SandwormArena'))
const GunslingerArena = lazy(() => import('./gunslinger/GunslingerArena'))
const LilithArena = lazy(() => import('./lilith/LilithArena'))
const GodzillaArena = lazy(() => import('./godzilla/GodzillaArena'))
const IkiTursoV2Arena = lazy(() => import('./ikiTursoV2/IkiTursoV2Arena'))
const MuumipappaArena = lazy(() => import('./muumipappa/MuumipappaArena'))
const WowPlayerArena = lazy(() => import('./wowPlayer/WowPlayerArena'))
const RaidUnit = lazy(() => import('../katko-actors/RaidUnit'))
const JackpotArena = lazy(() => import('./jackpot/JackpotArena'))
const MinotaurLiveArena = lazy(() => import('./minotaur/MinotaurRaidPreview').then(m => ({ default: m.MinotaurLiveArena })))
import IkiTursoActor, { IkiTreasure } from './ikiTurso/IkiTursoActor'
import { ikiWorld, seaActorTransform, type IkiTrial } from './ikiTurso/rig'
import { ActorShadowProxies, DynamicShadowLight } from './ShadowProxies'
import { SplatFxList } from './SplatFx'
import { SpiderSilkBinding } from './scenes/SpiderPlayerEffects'
import { useSpiderOrbit } from './scenes/useSpiderOrbit'
import type { PatchFxSpec } from '../cards/skillEffects'

export type TableCardSlot = {
  id: string
  card: Card
  draft: Draft
  hp: number
  maxHp: number
  shieldHp?: number
  ult: number
  wear: number
  faceDown?: boolean
  burning?: boolean
  charging?: boolean
  chargingSkillName?: string
  frozen?: boolean
  stunned?: boolean
  knockedDown?: boolean
  webbed?: boolean
  poisoned?: boolean
  feared?: boolean
  poisonTickAt?: number
  guarded?: boolean
  buffs?: { atk?: boolean; shield?: boolean; crit?: boolean; doubleAtk?: boolean; loot?: boolean }
  activeTurn?: boolean
  fallen?: boolean
  keepVisible?: boolean
  flyIn?: boolean
  attackAt?: number
  followup?: boolean
  shieldBash?: boolean
  hitAt?: number
  guardAt?: number
  dodgeAt?: number
  ultAt?: number
  fireAt?: number
  destroyAt?: number
  cheerAt?: number
  lootWon?: 'equipment' | 'hero' | null
  seed: number
}

export type StrikeSignal = {
  id: string
  clock: RefObject<number>
  weapon: string | null
  from: [number, number, number]
  to: [number, number, number]
}

export type DamagePopup = {
  id: string
  damage: number
  critical?: boolean
  delay?: number
  target?: string
  ultGain?: number
  statusText?: string
  position: [number, number, number]
  isCounter?: boolean
  isHeal?: boolean
}

const CAM_DX = CAMERA_POS[0] - CAMERA_TARGET[0]
const CAM_DY = CAMERA_POS[1] - CAMERA_TARGET[1]
const CAM_DZ = CAMERA_POS[2] - CAMERA_TARGET[2]
const CAM_RADIUS = Math.hypot(CAM_DX, CAM_DY, CAM_DZ)
const CAM_BASE_YAW = Math.atan2(CAM_DX, CAM_DZ)
const CAM_BASE_PITCH = Math.asin(CAM_DY / CAM_RADIUS)
const MERIPOYTA_FOV = 38
const MERIPOYTA_RADIUS = 25.2 * .54
const MERIPOYTA_FOCUS_Y = -.10 + (1.12 + .18) * .54
const FALL_FOCUS = ikiWorld([-.25, 3.64, .48])
const CHEST_FOCUS = ikiWorld([0, 1.49, .18])
const DEATH_CAMERA_END = fallTiming.duration + 2.8

function StageCamera({
  shakeAt = -Infinity,
  focusX = 0,
  focusZ = 0,
  focusIntensity = 0,
  reducedMotion,
  sea = false,
  openSea = false,
  previewFrame = false,
  ikiTrial,
  deathAt,
  spider = false,
  kela = false,
  kelaTrial,
  kitt = false,
  kittTrial,
  sandworm = false,
  sandwormTrial,
  gunslinger = false,
  gunslingerTrial,
  lilith = false,
  lilithTrial,
  godzilla = false,
  godzillaTrial,
  ikiV2 = false,
  muumipappa = false,
  muumipappaTrial,
  wowPlayer = false,
  wowPlayerTrial,
  jackpotShow,
  mimicShow,
  minotaur: _minotaur = false,
  spiderArrivalAt = -Infinity,
  spiderChestAt = -Infinity,
}: {
  shakeAt?: number
  focusX?: number
  focusZ?: number
  focusIntensity?: number
  reducedMotion: boolean
  sea?: boolean
  openSea?: boolean
  previewFrame?: boolean
  ikiTrial?: IkiTrial
  deathAt?: number
  spider?: boolean
  kela?: boolean
  kelaTrial?: KelaTrial
  kitt?: boolean
  kittTrial?: KittTrial
  sandworm?: boolean
  sandwormTrial?: SandwormTrial
  gunslinger?: boolean
  gunslingerTrial?: GunslingerTrial
  lilith?: boolean
  lilithTrial?: LilithTrial
  godzilla?: boolean
  godzillaTrial?: GodzillaTrial
  ikiV2?: boolean
  muumipappa?: boolean
  muumipappaTrial?: MuumipappaTrial
  wowPlayer?: boolean
  wowPlayerTrial?: WowPlayerTrial
  jackpotShow?: JackpotShow
  mimicShow?: MimicShow
  minotaur?: boolean
  spiderArrivalAt?: number
  spiderChestAt?: number
}) {
  const orthoCamera = useRef<OrthoCamera>(null)
  const seaCamera = useRef<SeaCamera>(null)
  const perspective = sea && !openSea
  const orbit = useSpiderOrbit(!isObsOverlayMode())
  const { width, height } = useThree((state) => state.size)
  const cineClock = useRef(0)
  const lastZoom = useRef(0)
  const cameraInput = useRef<{ yaw: number; pitch: number; zoom: number } | undefined>(undefined)

  const smoothFocusX = useRef(0)
  const smoothFocusZ = useRef(0)
  const smoothFocusInt = useRef(0)
  const pose = useMemo(() => ({
    focus: new Vector3(), position: new Vector3(), lastFocus: new Vector3(), goal: new Vector3(),
    openingFocus: new Vector3(), openingPosition: new Vector3(), dollyPosition: new Vector3(),
  }), [])
  const deathShot = useRef<{ at: number; firstAge: number; zoom: number } | undefined>(undefined)
  const previousCamera = useRef<OrthoCamera | SeaCamera | null>(null)

  useLayoutEffect(() => {
    const camera = perspective ? seaCamera.current : orthoCamera.current
    camera?.lookAt(...CAMERA_TARGET)
    if (perspective && width > 0 && height > 0) {
      if (previewFrame) seaCamera.current?.setViewOffset(width, height, width * .035, -height * .047, width, height)
      else seaCamera.current?.clearViewOffset()
    }
  }, [perspective, previewFrame, width, height])

  useFrame((_, rawDt) => {
    const camera = perspective ? seaCamera.current : orthoCamera.current
    if (!camera) return
    const cfg = getDevRenderSettings()
    const dt = Math.min(0.1, rawDt)
    const input = cameraInput.current ??= { yaw: cfg.cameraYaw, pitch: cfg.cameraPitch, zoom: cfg.cameraZoom }
    input.yaw = MathUtils.damp(input.yaw, cfg.cameraYaw, 13, dt)
    input.pitch = MathUtils.damp(input.pitch, cfg.cameraPitch, 13, dt)
    input.zoom = MathUtils.damp(input.zoom, cfg.cameraZoom, 13, dt)
    orbit.current.yaw = MathUtils.damp(orbit.current.yaw, orbit.current.targetYaw, 18, dt)
    orbit.current.pitch = MathUtils.damp(orbit.current.pitch, orbit.current.targetPitch, 18, dt)
    orbit.current.zoom = MathUtils.damp(orbit.current.zoom, orbit.current.targetZoom, 16, dt)
    if (cfg.cinematicCamera && !reducedMotion && !orbit.current.dragging) {
      cineClock.current += dt
    }

    // Slow, graceful cinematic drift that subtly reacts to combat focus (hero attack, boss telegraph, ultimate, treasure chest)!
    smoothFocusX.current = MathUtils.damp(smoothFocusX.current, cfg.cinematicCamera ? focusX : 0, 1.35, dt)
    smoothFocusZ.current = MathUtils.damp(smoothFocusZ.current, cfg.cinematicCamera ? focusZ : 0, 1.35, dt)
    smoothFocusInt.current = MathUtils.damp(smoothFocusInt.current, cfg.cinematicCamera ? focusIntensity : 0, 1.45, dt)

    const obsUnified = isObsOverlayMode() && !previewFrame
    const cineYaw =
      cfg.cinematicCamera && !reducedMotion
        ? Math.sin(cineClock.current * 0.095) * (obsUnified ? 0.22 : 0.30) + smoothFocusX.current * (obsUnified ? 0.05 : 0.085)
        : 0
    const cinePitch =
      cfg.cinematicCamera && !reducedMotion
        ? Math.sin(cineClock.current * 0.072 + 0.6) * (obsUnified ? 0.036 : 0.048) - smoothFocusInt.current * (obsUnified ? 0.02 : 0.035)
        : 0
    const cineZoom =
      cfg.cinematicCamera && !reducedMotion && !obsUnified
        ? 1.02 + Math.sin(cineClock.current * 0.11) * 0.03 + smoothFocusInt.current * 0.09
        : 1.0

    const now = performance.now()
    const filmAge = ikiTrial ? (now - ikiTrial.at) / 1000 : -1
    const clip = ikiTrial && clips[ikiTrial.move]
    const film = clip && sea && !reducedMotion && (cfg.cinematicCamera || ikiTrial.move==='intro') &&
      filmAge >= 0 && filmAge < clip.duration ? filmCamera(filmAge * clip.shots.at(-1)!.time / clip.duration, ikiTrial.move) : undefined
    const filmWeight = film && clip ? MathUtils.smoothstep(filmAge,0,.65)*(1-MathUtils.smoothstep(filmAge,clip.duration*.77,clip.duration)) : 0
    const filmTarget = film ? ikiWorld(film.focus) : [0, 0, 0]

    // Dynamic sweeping 3D orbit/pitch cinematic camera angles for Sandworm intro & death!
    let wormOrbitYaw = 0
    let wormOrbitPitch = 0
    if (sandworm && !reducedMotion) {
      if (deathAt !== undefined) {
        const wDeathAge = (now - deathAt) / 1000
        const wDeathEnd = sandwormChestTiming.openEnd + 2.4
        if (wDeathAge >= 0 && wDeathAge < wDeathEnd) {
          const env = cue(wDeathAge, 0, 0.45) * (1 - cue(wDeathAge, sandwormChestTiming.openEnd + 0.9, wDeathEnd))
          // Sweeps from dramatic side profile (-0.54 rad) watching the worm fall backward ->
          // arcs smoothly across (+0.28 rad) as it slides into the smoking sand hole ->
          // centers smoothly (0 rad) framing the chest slowly rising out of the sand!
          const fallArc = cue(wDeathAge, 0.05, 1.45)
          const drainArc = cue(wDeathAge, 1.35, 3.05)
          const chestCenter = cue(wDeathAge, 2.95, 4.35)
          wormOrbitYaw = (-0.54 * fallArc + 0.82 * drainArc - 0.28 * chestCenter) * env
          wormOrbitPitch = (-0.16 * fallArc + 0.08 * drainArc + 0.06 * chestCenter) * env
        }
      } else if (sandwormTrial && (cfg.cinematicCamera || sandwormTrial.move === 'intro')) {
        const wAge = (now - sandwormTrial.at) / 1000
        const dur = (sandwormCombat[sandwormTrial.move]?.durationMs ?? 4600) / 1000
        if (wAge >= 0 && wAge < dur) {
          const env = cue(wAge, 0, 0.45) * (1 - cue(wAge, dur - 1.1, dur))
          if (sandwormTrial.move === 'intro') {
            // Sweeps from low right-side crater angle (+0.44 rad) -> swings smoothly across left (-0.34 rad)
            // tilting low to look UP at the towering Shai-Hulud breach -> glides back to center battle framing!
            const sweepAcross = cue(wAge, 1.55, 3.65)
            const returnHome = cue(wAge, 4.35, 6.45)
            wormOrbitYaw = (0.44 - 0.78 * sweepAcross + 0.34 * returnHome) * env
            wormOrbitPitch = (-0.19 * (1 - 0.55 * returnHome)) * env
          } else if (sandwormTrial.move === 'sky_dive') {
            const swing = Math.sin(cue(wAge, 0.1, dur - 0.4) * Math.PI)
            wormOrbitYaw = -0.26 * swing * env
            wormOrbitPitch = -0.10 * swing * env
          } else if (sandwormTrial.move === 'burrow_quake') {
            const dip = Math.sin(cue(wAge, 0.1, dur - 0.3) * Math.PI)
            wormOrbitYaw = 0.22 * dip * env
          }
        }
      }
    }
    if (gunslinger && !reducedMotion) {
      if (deathAt !== undefined) {
        const gDeathAge = (now - deathAt) / 1000
        const gDeathEnd = gunslingerChestTiming.openEnd + 2.4
        if (gDeathAge >= 0 && gDeathAge < gDeathEnd) {
          const env = cue(gDeathAge, 0, 0.4) * (1 - cue(gDeathAge, gunslingerChestTiming.openEnd + 0.85, gDeathEnd))
          const collapseArc = cue(gDeathAge, 0.15, 2.05)
          const chestCenter = cue(gDeathAge, gunslingerChestTiming.launch, gunslingerChestTiming.land + 0.5)
          wormOrbitYaw = (-0.42 + 0.68 * collapseArc - 0.26 * chestCenter) * env
          wormOrbitPitch = (-0.14 * (1 - chestCenter) + 0.05 * chestCenter) * env
        }
      } else if (gunslingerTrial && (cfg.cinematicCamera || gunslingerTrial.move === 'intro')) {
        const gAge = (now - gunslingerTrial.at) / 1000
        const dur = (gunslingerCombat[gunslingerTrial.move]?.durationMs ?? 3600) / 1000
        if (gAge >= 0 && gAge < dur) {
          const env = cue(gAge, 0, 0.4) * (1 - cue(gAge, dur - 0.9, dur))
          if (gunslingerTrial.move === 'intro') {
            // Spaghetti-western standoff sweep from right porch flank across dusty street!
            const sweepAcross = cue(gAge, 0.9, 3.2)
            const returnHome = cue(gAge, 3.8, 5.2)
            wormOrbitYaw = (0.42 - 0.72 * sweepAcross + 0.30 * returnHome) * env
            wormOrbitPitch = -0.15 * (1 - 0.5 * returnHome) * env
          } else if (gunslingerTrial.move === 'stare_down') {
            const lock = Math.sin(cue(gAge, 0.08, dur - 0.2) * Math.PI)
            wormOrbitYaw = -0.22 * lock * env
            wormOrbitPitch = -0.16 * lock * env
          } else if (gunslingerTrial.move === 'dual_barrage') {
            const swing = Math.sin(cue(gAge, 0.1, dur - 0.25) * Math.PI)
            wormOrbitYaw = 0.28 * swing * env
            wormOrbitPitch = -0.10 * swing * env
          }
        }
      }
    }
    if (lilith && !reducedMotion) {
      if (deathAt !== undefined) {
        const lDeathAge = (now - deathAt) / 1000
        const lDeathEnd = lilithChestTiming.openEnd + 2.4
        if (lDeathAge >= 0 && lDeathAge < lDeathEnd) {
          const env = cue(lDeathAge, 0, 0.4) * (1 - cue(lDeathAge, lilithChestTiming.openEnd + 0.85, lDeathEnd))
          const dissArc = cue(lDeathAge, 0.15, 2.2)
          const chestCenter = cue(lDeathAge, lilithChestTiming.launch, lilithChestTiming.land + 0.5)
          wormOrbitYaw = (0.36 - 0.64 * dissArc + 0.28 * chestCenter) * env
          wormOrbitPitch = (-0.15 * (1 - chestCenter) + 0.05 * chestCenter) * env
        }
      } else if (lilithTrial && (cfg.cinematicCamera || lilithTrial.move === 'intro')) {
        const lAge = (now - lilithTrial.at) / 1000
        const dur = (lilithCombat[lilithTrial.move]?.durationMs ?? 3600) / 1000
        if (lAge >= 0 && lAge < dur) {
          const env = cue(lAge, 0, 0.4) * (1 - cue(lAge, dur - 0.9, dur))
          if (lilithTrial.move === 'intro') {
            const sweep = cue(lAge, 0.9, 3.4)
            const home = cue(lAge, 3.9, 5.3)
            wormOrbitYaw = (-0.36 + 0.64 * sweep - 0.28 * home) * env
            wormOrbitPitch = -0.16 * (1 - 0.45 * home) * env
          } else if (lilithTrial.move === 'blood_tornado') {
            const lift = Math.sin(cue(lAge, 0.1, dur - 0.2) * Math.PI)
            wormOrbitYaw = 0.22 * lift * env
            wormOrbitPitch = -0.18 * lift * env
          } else if (lilithTrial.move === 'claw_slash') {
            const rush = Math.sin(cue(lAge, 0.08, dur - 0.2) * Math.PI)
            wormOrbitPitch = -0.14 * rush * env
          }
        }
      }
    }
    if (godzilla && !reducedMotion) {
      if (deathAt !== undefined) {
        const zDeathAge = (now - deathAt) / 1000
        const zDeathEnd = godzillaChestTiming.openEnd + 2.4
        if (zDeathAge >= 0 && zDeathAge < zDeathEnd) {
          const env = cue(zDeathAge, 0, 0.4) * (1 - cue(zDeathAge, godzillaChestTiming.openEnd + 0.85, zDeathEnd))
          const fallArc = cue(zDeathAge, 0.15, 2.1)
          const chestCenter = cue(zDeathAge, godzillaChestTiming.launch, godzillaChestTiming.land + 0.5)
          wormOrbitYaw = (-0.42 + 0.72 * fallArc - 0.30 * chestCenter) * env
          wormOrbitPitch = (-0.16 * (1 - chestCenter) + 0.05 * chestCenter) * env
        }
      } else if (godzillaTrial && (cfg.cinematicCamera || godzillaTrial.move === 'intro')) {
        const zAge = (now - godzillaTrial.at) / 1000
        const dur = (godzillaCombat[godzillaTrial.move]?.durationMs ?? 3800) / 1000
        if (zAge >= 0 && zAge < dur) {
          const env = cue(zAge, 0, 0.4) * (1 - cue(zAge, dur - 0.9, dur))
          if (godzillaTrial.move === 'intro') {
            const sweep = cue(zAge, 1.0, 3.6)
            const home = cue(zAge, 4.2, 5.5)
            // Dramatic earth-shaking camera rumble as skyscrapers collapse during Godzilla's intro walk!
            const quake = zAge > 0.4 && zAge < 2.9 ? Math.sin(zAge * 38) * 0.012 : 0
            wormOrbitYaw = (0.40 - 0.72 * sweep + 0.32 * home) * env + quake
            wormOrbitPitch = -0.18 * (1 - 0.45 * home) * env + quake * 0.7
          } else if (godzillaTrial.move === 'atomic_breath') {
            const beam = Math.sin(cue(zAge, 0.1, dur - 0.2) * Math.PI)
            wormOrbitYaw = -0.26 * beam * env
            wormOrbitPitch = -0.12 * beam * env
          } else if (godzillaTrial.move === 'building_throw') {
            const swing = Math.sin(cue(zAge, 0.12, dur - 0.25) * Math.PI)
            wormOrbitYaw = 0.30 * swing * env
            wormOrbitPitch = -0.12 * swing * env
          }
        }
      }
    }

    const obsYawScale = obsUnified ? 0.22 : 1
    const yaw = obsUnified
      ? cineYaw + orbit.current.yaw + wormOrbitYaw * obsYawScale
      : MathUtils.lerp(sea ? -.16 : kela ? .18 : CAM_BASE_YAW, film?.yaw ?? 0, filmWeight)
        + input.yaw * Math.PI / 180 + cineYaw + orbit.current.yaw + wormOrbitYaw
    const basePitch = obsUnified
      ? 0.56
      : MathUtils.lerp(openSea ? .48 : sea ? .61 : kela ? .64 : CAM_BASE_PITCH, film ? film.elevation + .21 : 0, filmWeight)
    const pitch = MathUtils.clamp(basePitch + (obsUnified ? 0 : (input.pitch - 40) * Math.PI / 180) + cinePitch + orbit.current.pitch + wormOrbitPitch * obsYawScale, .24, 1.26)
    // In OBS overlay mode, lock EVERY boss arena (perspective & ortho) to the exact same center origin,
    // front-centered angle, and px/unit scale so ALL bosses appear identically sized & aligned in the OBS frame!
    const targetX = obsUnified
      ? smoothFocusX.current * .12
      : MathUtils.lerp(sea ? 0 : CAMERA_TARGET[0], filmTarget[0], filmWeight) + smoothFocusX.current * .34
    const targetY = obsUnified
      ? .85
      : MathUtils.lerp(perspective ? MERIPOYTA_FOCUS_Y : sea ? .79 : kela && previewFrame ? 1.32 : CAMERA_TARGET[1], filmTarget[1], filmWeight)
    const targetZ = obsUnified
      ? smoothFocusZ.current * .12
      : MathUtils.lerp(sea ? 0 : CAMERA_TARGET[2], filmTarget[2], filmWeight) + smoothFocusZ.current * .38

    const radius = perspective ? MERIPOYTA_RADIUS : CAM_RADIUS
    const horiz = Math.cos(pitch) * radius
    const cx = targetX + Math.sin(yaw) * horiz
    const cy = targetY + Math.sin(pitch) * radius
    const cz = targetZ + Math.cos(yaw) * horiz

    const filmZoom = obsUnified ? 1 : MathUtils.lerp(1, film ? 19 / film.distance : 1, filmWeight)
    const perspectiveDensity = height / (2 * radius * Math.tan(MathUtils.degToRad(MERIPOYTA_FOV / 2)))
    const obsPxPerUnit = Math.min(width / 13.8, height / 9.2)
    let baseZoom = obsUnified
      ? obsPxPerUnit
      : perspective
        ? Math.min(perspectiveDensity, width / 9.2)
        : Math.min(width / (openSea ? 15.5 : 18.2), height / (openSea ? 8.7 : sea ? 9.9 : 11.6))
    if (perspective && previewFrame) baseZoom *= .81
    if (kela && previewFrame) baseZoom = Math.min(width / 10.1, height / 10.5)
    baseZoom *= (obsUnified ? 1.0 : input.zoom) * cineZoom * filmZoom * orbit.current.zoom
    if (film && !obsUnified) {
      // Fit the elliptical table, the rim below it and the lighthouse above it in the ortho viewport.
      const boundsX = 3.75, boundsZ = 4.70
      const side = Math.hypot(boundsX * Math.cos(yaw), boundsZ * Math.sin(yaw))
      const depth = Math.hypot(boundsX * Math.sin(yaw), boundsZ * Math.cos(yaw))
      const centerSide = targetX * Math.cos(yaw) - targetZ * Math.sin(yaw)
      const centerUp = targetY * Math.cos(pitch) - (targetX * Math.sin(yaw) + targetZ * Math.cos(yaw)) * Math.sin(pitch)
      const bottom = -.76 * Math.cos(pitch) - depth * Math.sin(pitch)
      const top = 3.2 * Math.cos(pitch) + depth * Math.sin(pitch)
      baseZoom = Math.min(baseZoom, width * .46 / (side + Math.abs(centerSide)),
        height * .46 / Math.max(top - centerUp, centerUp - bottom))
    }
    if (perspective) baseZoom /= perspectiveDensity

    pose.position.set(cx, cy, cz)
    pose.focus.set(targetX, targetY, targetZ)
    const preBossFocusX = pose.focus.x
    const preBossFocusY = pose.focus.y
    const preBossFocusZ = pose.focus.z
    const preBossZoom = baseZoom
    if (spider && !reducedMotion) {
      const age = (now - spiderArrivalAt) / 1000
      if (age >= 0 && age < spiderArrival.end && deathAt === undefined) {
        const weight = spiderCue(age, 0, .35) * (1 - spiderCue(age, 3.02, spiderArrival.end))
        const follow = Math.max(spiderDescent(age) * .68,
          spiderCue(age, spiderArrival.cast, spiderArrival.cast + .68) * 1.26)
        pose.focus.lerp(pose.goal.set(0, .96 + follow, -1.60), weight * .58)
        baseZoom *= 1 + .10 * weight
      }
      const groundShake = spiderTremor(age - spiderArrival.land)
        + spiderTremor((now - spiderChestAt) / 1000 - spiderDefeat.chestLand) * .64
      pose.position.x += groundShake * .13
      pose.focus.y += groundShake * .06
    }
    if (kela && cfg.cinematicCamera && !reducedMotion) {
      if (deathAt !== undefined) {
        const t = now - deathAt
        const weight = cue(t, 0, 1000) * (1 - cue(t, kelaChestOpenMs, kelaChestOpenMs + 1350))
        pose.focus.lerp(pose.goal.set(0, .38, kelaLootOrigin[2]), weight * .6)
        baseZoom *= 1 + .14 * weight
      } else if (kelaTrial) {
        const t = now - kelaTrial.at
        const { durationMs, impactMs } = kelaCombat[kelaTrial.move]
        const weight = cue(t, 0, 650) * (1 - cue(t, impactMs + 120, durationMs))
        const track = kelaTrial.move === 'intro' ? 0 : cue(t, impactMs * .42, impactMs)
        pose.focus.lerp(pose.goal.set(focusX * track, 1.4 - .7 * track, MathUtils.lerp(-1.65, focusZ, track)), weight * .38)
        baseZoom *= 1 + .065 * weight
      }
    }
    if (jackpotShow && !reducedMotion) {
      // Onnenpotti: push in on the reveal, lean towards the reels while they spin, punch in on a win.
      // In OBS unified mode, keep the casino tabletop anchored cleanly inside the Raidipöytä frame.
      const { introAge, spinAge, resultAge, turn, finaleAge } = jackpotPlaybackAges(jackpotShow, now)
      const reveal = cue(introAge, .3, 1.4) * (1 - cue(introAge, 4.6, 6.2))
      const reels = turn ? cue(spinAge, 0, .6) * (1 - cue(resultAge, .6, 1.6)) * .55 : 0
      const won = turn !== undefined && turn.prize !== 'loss'
      const punch = won ? cue(resultAge, 0, .3) * (1 - cue(resultAge, 1.2, 2)) : 0
      const finale = jackpotShow.finaleWon ? cue(finaleAge, 0, .4) * (1 - cue(finaleAge, 2.4, 3.4)) : 0
      const weight = Math.max(reveal, reels, finale * .6)
      if (weight > 0) {
        const obsFocus = obsUnified ? 0.14 : 1
        const obsZoom = obsUnified ? 0.35 : 1
        pose.focus.lerp(pose.goal.set(0, 1.45 + .55 * reveal, -1.55), weight * .6 * obsFocus)
        baseZoom *= 1 + (.16 * weight + .1 * punch + .08 * finale) * obsZoom
      }
      if (won && resultAge > 0 && resultAge < .6) {
        const kick = Math.sin(resultAge * 50) * (1 - resultAge / .6) * .04
        pose.position.x += kick
        pose.focus.y += kick * .5
      }
    }
    if (mimicShow && !reducedMotion) {
      // Mimic: slam in on the reveal, follow the bite towards its targets, then watch it sink.
      // In OBS unified mode, keep the tabletop aligned with the Raidipöytä frame instead of drifting off-center.
      const rAge = mimicRevealAge(mimicShow, now)
      const dAge = mimicDeathAge(mimicShow, now)
      const reveal = cue(rAge, 0.2, 1.2) * (1 - cue(rAge, 5.6, 6.8))
      const roar = spiderTremor(rAge - mimicCombat.reveal.impactMs / 1000)
      const death = cue(dAge, 0, 0.5) * (1 - cue(dAge, mimicDeath.settle + 2.4, mimicDeath.settle + 3.6))
      const action = mimicCurrentAction(mimicShow, now)
      const actionEnv = action ? cue(action.age, 0, 0.4) * (1 - cue(action.age, mimicCombat[action.action.move].durationMs / 1000 - 0.8, mimicCombat[action.action.move].durationMs / 1000)) : 0
      const obsFocus = obsUnified ? 0.14 : 1
      const obsZoom = obsUnified ? 0.35 : 1
      if (reveal > 0) {
        pose.focus.lerp(pose.goal.set(0, 1.35, -1.6), reveal * 0.7 * obsFocus)
        baseZoom *= 1 + 0.26 * reveal * obsZoom
      }
      if (action && actionEnv > 0 && dAge < 0) {
        const heavy = action.action.move === 'mirror' || action.action.move === 'reel_storm'
        pose.focus.lerp(pose.goal.set(focusX * 0.4, 1.05, heavy ? -1.2 : MathUtils.lerp(-1.6, focusZ, 0.35)), actionEnv * 0.5 * obsFocus)
        baseZoom *= 1 + (heavy ? 0.06 : 0.12) * actionEnv * obsZoom
      }
      if (death > 0) {
        const spit = cue(dAge, mimicDeath.gape, mimicDeath.spit + 0.6)
        pose.focus.lerp(pose.goal.set(0, MathUtils.lerp(1.25, 0.95, spit), MathUtils.lerp(-1.7, -1.3, spit)), death * 0.7 * obsFocus)
        baseZoom *= 1 + 0.22 * death * obsZoom
      }
      const shake = roar * 1.2 + (dAge > 0 && dAge < mimicDeath.gape ? 0.25 * Math.sin(dAge * 40) : 0) + spiderTremor(dAge - mimicDeath.spit) * 0.9
      pose.position.x += shake * 0.11
      pose.focus.y += shake * 0.05
    }
    if (kitt && !reducedMotion) {
      if (kittTrial && deathAt === undefined && (cfg.cinematicCamera || kittTrial.move === 'intro')) {
        const kAge = (now - kittTrial.at) / 1000
        const dur = (kittCombat[kittTrial.move]?.durationMs ?? 4000) / 1000
        if (kAge >= 0 && kAge < dur) {
          const env = cue(kAge, 0, 0.45) * (1 - cue(kAge, dur - 0.85, dur))
          if (kittTrial.move === 'intro') {
            const emerge = cue(kAge, 0.2, 2.75)
            const boost = cue(kAge, 3.15, 3.85) * (1 - cue(kAge, 5.2, dur))
            pose.focus.lerp(pose.goal.set(0, 0.58 + 0.16 * boost, MathUtils.lerp(-3.1, KITT_BASE_Z + 0.35, emerge)), env * 0.62)
            baseZoom *= 1 + (0.09 + 0.1 * boost) * env
          } else if (kittTrial.move === 'ram_charge') {
            const charge = cue(kAge, 0.7, 2.0) * (1 - cue(kAge, 2.9, dur))
            pose.focus.lerp(pose.goal.set(focusX * 0.55, 0.55, MathUtils.lerp(KITT_BASE_Z + 0.2, 0.55, charge)), env * 0.64)
            baseZoom *= 1 + (0.08 + 0.12 * charge) * env
          } else if (kittTrial.move === 'drone_smoke') {
            const drop = cue(kAge, 1.0, 2.1)
            pose.focus.lerp(pose.goal.set(0, MathUtils.lerp(1.55, 0.72, drop), MathUtils.lerp(-1.5, 0.45, drop)), env * 0.55)
            baseZoom *= 1 + 0.09 * env
          } else if (kittTrial.move === 'donut_sweep') {
            const spin = cue(kAge, 0.6, 1.9) * (1 - cue(kAge, 3.1, dur))
            pose.focus.lerp(pose.goal.set(Math.sin(kAge * 4.5) * 0.35 * spin, 0.52, MathUtils.lerp(KITT_BASE_Z, 0.18, spin)), env * 0.62)
            baseZoom *= 1 + (0.08 + 0.1 * spin) * env
          } else {
            pose.focus.lerp(pose.goal.set(0, 0.58, KITT_BASE_Z + 0.25), env * 0.54)
            baseZoom *= 1 + 0.1 * env
          }
        }
      }
      if (deathAt !== undefined) {
        const kAge = (now - deathAt) / 1000
        const kShake = spiderTremor(kAge - kittChestTiming.launch) * 1.15
          + spiderTremor(kAge - kittChestTiming.land) * .68
        pose.position.x += kShake * .14
        pose.focus.y += kShake * .07
      }
    }
    if (sandworm && !reducedMotion) {
      if (sandwormTrial && deathAt === undefined && (cfg.cinematicCamera || sandwormTrial.move === 'intro')) {
        const wAge = (now - sandwormTrial.at) / 1000
        const dur = (sandwormCombat[sandwormTrial.move]?.durationMs ?? 4600) / 1000
        if (wAge >= 0 && wAge < dur) {
          const env = cue(wAge, 0, 0.45) * (1 - cue(wAge, dur - 0.9, dur))
          if (sandwormTrial.move === 'intro') {
            // Phase 1 (0..1.85s): low crater rumble + heavy camera shake!
            // Phase 2 (1.85..3.45s): sweeps HIGH up to track Shai-Hulud towering breach!
            // Phase 3 (3.45..6.8s): settles back down & widens for rolling sand avalanches!
            const breachUp = cue(wAge, 1.75, 2.95)
            const settleDown = cue(wAge, 3.35, 4.85)
            const targetY = MathUtils.lerp(0.32, 2.38, breachUp) - 0.92 * settleDown
            pose.focus.lerp(pose.goal.set(0, targetY, SANDWORM_BASE_Z + 0.35 + settleDown * 0.45), env * 0.66)
            baseZoom *= 1 + (0.08 + 0.14 * breachUp - 0.11 * settleDown) * env
            const rumbleShake = wAge < 2.25
              ? Math.sin(wAge * 46) * 0.11 * cue(wAge, 0.1, 0.5) * (1 - cue(wAge, 1.85, 2.25))
              : 0
            const burstShake = spiderTremor(wAge - 1.85) * 1.15 + spiderTremor(wAge - 3.45) * 0.72
            pose.position.x += (rumbleShake + burstShake * 0.14)
            pose.focus.y += burstShake * 0.06
          } else if (sandwormTrial.move === 'burrow_quake') {
            const under = cue(wAge, 0.3, 1.1) * (1 - cue(wAge, 3.4, dur))
            pose.focus.lerp(pose.goal.set(0, 0.72, MathUtils.lerp(SANDWORM_BASE_Z, 0.35, under)), env * 0.58)
            baseZoom *= 1 + (0.06 + 0.08 * under) * env
            const qShake = sandwormCombat.burrow_quake.impactTimesMs.reduce(
              (acc: number, ms: number) => acc + spiderTremor(wAge - ms / 1000) * 1.1,
              0,
            )
            pose.position.x += qShake * 0.14
            pose.focus.y += qShake * 0.07
          } else if (sandwormTrial.move === 'sky_dive') {
            const stretch = cue(wAge, 0.15, 1.15) * (1 - cue(wAge, 2.75, dur))
            const crash = cue(wAge, 1.15, 1.85) * (1 - cue(wAge, 2.65, dur))
            pose.focus.lerp(
              pose.goal.set(focusX * 0.45 * crash, 1.05 + 1.15 * stretch - 0.85 * crash, MathUtils.lerp(SANDWORM_BASE_Z, 0.55, crash)),
              env * 0.64,
            )
            baseZoom *= 1 + (0.05 + 0.12 * crash - 0.06 * stretch) * env
            const diveShake = spiderTremor(wAge - 1.85) * 1.35
            pose.position.x += diveShake * 0.15
            pose.focus.y += diveShake * 0.08
          } else {
            // rock_spit — track circular maw spitting 3 sandstone boulders toward the target hero!
            const spit = cue(wAge, 0.25, 1.45) * (1 - cue(wAge, 2.2, dur))
            pose.focus.lerp(pose.goal.set(focusX * 0.45 * spit, 1.12, MathUtils.lerp(SANDWORM_BASE_Z + 0.3, 0.38, spit)), env * 0.56)
            baseZoom *= 1 + (0.06 + 0.09 * spit) * env
            const rockShake = sandwormCombat.rock_spit.impactTimesMs.reduce(
              (acc: number, ms: number) => acc + spiderTremor(wAge - ms / 1000) * 0.72,
              0,
            )
            pose.position.x += rockShake * 0.11
            pose.focus.y += rockShake * 0.05
          }
        }
      }
      if (deathAt !== undefined) {
        const wAge = (now - deathAt) / 1000
        const wShake = spiderTremor(wAge - 0.15) * 0.95
          + spiderTremor(wAge - 1.15) * 0.85
          + spiderTremor(wAge - sandwormChestTiming.riseStart) * 0.95
          + spiderTremor(wAge - sandwormChestTiming.riseEnd) * 0.65
        pose.position.x += wShake * 0.14
        pose.focus.y += wShake * 0.06
      }
    }
    if (gunslinger && !reducedMotion) {
      if (gunslingerTrial && deathAt === undefined && (cfg.cinematicCamera || gunslingerTrial.move === 'intro')) {
        const gAge = (now - gunslingerTrial.at) / 1000
        const dur = (gunslingerCombat[gunslingerTrial.move]?.durationMs ?? 3600) / 1000
        if (gAge >= 0 && gAge < dur) {
          const env = cue(gAge, 0, 0.42) * (1 - cue(gAge, dur - 0.85, dur))
          if (gunslingerTrial.move === 'intro') {
            const walk = cue(gAge, 0.2, 2.4)
            pose.focus.lerp(pose.goal.set(0, 1.18, MathUtils.lerp(GUNSLINGER_BASE_Z - 1.1, GUNSLINGER_BASE_Z + 0.35, walk)), env * 0.62)
            baseZoom *= 1 + (0.09 + 0.08 * walk) * env
          } else if (gunslingerTrial.move === 'quick_draw') {
            const draw = cue(gAge, 0.45, 1.55) * (1 - cue(gAge, 2.25, dur))
            pose.focus.lerp(pose.goal.set(focusX * 0.35 * draw, 1.12, MathUtils.lerp(GUNSLINGER_BASE_Z, 0.35, draw)), env * 0.56)
            baseZoom *= 1 + (0.08 + 0.09 * draw) * env
            const shotShake = gunslingerCombat.quick_draw.impactTimesMs.reduce(
              (acc: number, ms: number) => acc + spiderTremor(gAge - ms / 1000) * 0.58,
              0,
            )
            pose.position.x += shotShake * 0.11
            pose.focus.y += shotShake * 0.05
          } else if (gunslingerTrial.move === 'twin_stun') {
            const draw = cue(gAge, 0.28, 1.25) * (1 - cue(gAge, 2.35, dur))
            pose.focus.lerp(pose.goal.set(focusX * 0.30 * draw, 1.12, MathUtils.lerp(GUNSLINGER_BASE_Z, 0.25, draw)), env * 0.58)
            baseZoom *= 1 + (0.09 + 0.11 * draw) * env
            const twinShake = spiderTremor(gAge - gunslingerCombat.twin_stun.impactMs / 1000) * 0.92
            pose.position.x += twinShake * 0.12
            pose.focus.y += twinShake * 0.06
          } else if (gunslingerTrial.move === 'stare_down') {
            // Intense Leone western zoom-in on the gunslinger's eyes under the hat brim!
            const lock = cue(gAge, 0.15, 1.25) * (1 - cue(gAge, 2.25, dur))
            pose.focus.lerp(pose.goal.set(0, 1.62, GUNSLINGER_BASE_Z + 0.15), env * 0.68 * lock)
            baseZoom *= 1 + 0.22 * lock * env
            const dreadShake = spiderTremor(gAge - 1.42) * 0.85
            pose.position.x += dreadShake * 0.12
            pose.focus.y += dreadShake * 0.05
          } else {
            // dual_barrage — wide sweeping gunfight framing!
            const fire = cue(gAge, 0.5, 2.2) * (1 - cue(gAge, 2.8, dur))
            pose.focus.lerp(pose.goal.set(Math.sin(gAge * 5.2) * 0.32 * fire, 1.10, MathUtils.lerp(GUNSLINGER_BASE_Z + 0.15, 0.25, fire)), env * 0.60)
            baseZoom *= 1 + (0.07 + 0.09 * fire) * env
            const ultShake = spiderTremor(gAge - 1.35) * 0.95 + spiderTremor(gAge - 1.95) * 0.75
            pose.position.x += ultShake * 0.13
            pose.focus.y += ultShake * 0.06
          }
        }
      }
      if (deathAt !== undefined) {
        const gAge = (now - deathAt) / 1000
        const gShake = spiderTremor(gAge - 1.65) * 0.82 + spiderTremor(gAge - gunslingerChestTiming.land) * 0.78
        pose.position.x += gShake * 0.12
        pose.focus.y += gShake * 0.05
      }
    }
    if (lilith && !reducedMotion) {
      if (lilithTrial && deathAt === undefined && (cfg.cinematicCamera || lilithTrial.move === 'intro')) {
        const lAge = (now - lilithTrial.at) / 1000
        const dur = (lilithCombat[lilithTrial.move]?.durationMs ?? 3600) / 1000
        if (lAge >= 0 && lAge < dur) {
          const env = cue(lAge, 0, 0.42) * (1 - cue(lAge, dur - 0.85, dur))
          if (lilithTrial.move === 'intro') {
            const rise = cue(lAge, 0.3, 2.7)
            pose.focus.lerp(pose.goal.set(0, MathUtils.lerp(0.65, 1.48, rise), LILITH_BASE_Z + 0.25), env * 0.62)
            baseZoom *= 1 + (0.08 + 0.08 * rise) * env
          } else if (lilithTrial.move === 'blood_tornado') {
            const lift = cue(lAge, 0.2, 1.3) * (1 - cue(lAge, 2.9, dur))
            pose.focus.lerp(pose.goal.set(0, 1.72 * lift + 0.85, LILITH_BASE_Z + 0.45), env * 0.58)
            baseZoom *= 1 + 0.10 * lift * env
            const shake = spiderTremor(lAge - 1.52) * 1.15
            pose.position.x += shake * 0.14
            pose.focus.y += shake * 0.06
          } else {
            pose.focus.lerp(pose.goal.set(focusX * 0.3, 1.22, LILITH_BASE_Z + 0.45), env * 0.54)
            baseZoom *= 1 + 0.09 * env
            const shake = spiderTremor(lAge - (lilithCombat[lilithTrial.move]?.impactMs ?? 1200) / 1000) * 0.82
            pose.position.x += shake * 0.11
            pose.focus.y += shake * 0.05
          }
        }
      }
      if (deathAt !== undefined) {
        const lAge = (now - deathAt) / 1000
        const lShake = spiderTremor(lAge - lilithChestTiming.land) * 0.82
        pose.position.x += lShake * 0.12
        pose.focus.y += lShake * 0.05
      }
    }
    if (godzilla && !reducedMotion) {
      if (godzillaTrial && deathAt === undefined && (cfg.cinematicCamera || godzillaTrial.move === 'intro')) {
        const zAge = (now - godzillaTrial.at) / 1000
        const dur = (godzillaCombat[godzillaTrial.move]?.durationMs ?? 3800) / 1000
        if (zAge >= 0 && zAge < dur) {
          const env = cue(zAge, 0, 0.42) * (1 - cue(zAge, dur - 0.85, dur))
          if (godzillaTrial.move === 'intro') {
            const walk = cue(zAge, 0.2, 2.5)
            pose.focus.lerp(pose.goal.set(0, 1.48, MathUtils.lerp(GODZILLA_BASE_Z - 1.1, GODZILLA_BASE_Z + 0.3, walk)), env * 0.62)
            baseZoom *= 1 + (0.07 + 0.08 * walk) * env
            const walkQuake = zAge > 0.35 && zAge < 2.85 ? Math.sin(zAge * 40) * 0.10 : 0
            const roarShake = zAge > 2.65 && zAge < 4.55 ? Math.sin(zAge * 44) * 0.09 : 0
            pose.position.x += walkQuake + roarShake
            pose.focus.y += walkQuake * 0.45
          } else if (godzillaTrial.move === 'kaiju_stomp') {
            const slamShake = spiderTremor(zAge - godzillaCombat.kaiju_stomp.impactMs / 1000) * 1.45
            pose.focus.lerp(pose.goal.set(focusX * 0.35, 1.05, GODZILLA_BASE_Z + 0.65), env * 0.58)
            baseZoom *= 1 + 0.11 * env
            pose.position.x += slamShake * 0.16
            pose.focus.y += slamShake * 0.08
          } else if (godzillaTrial.move === 'building_throw') {
            const throwShake = spiderTremor(zAge - godzillaCombat.building_throw.impactMs / 1000) * 1.45
            pose.focus.lerp(pose.goal.set(focusX * 0.40 + 0.35, 1.32, 0.15), env * 0.58)
            baseZoom *= 1 + 0.10 * env
            pose.position.x += throwShake * 0.16
            pose.focus.y += throwShake * 0.08
          } else if (godzillaTrial.move === 'titan_roar') {
            const roarShake = zAge > 0.95 && zAge < 2.85 ? Math.sin(zAge * 48) * 0.13 * env : 0
            pose.focus.lerp(pose.goal.set(0, 1.55, GODZILLA_BASE_Z + 0.25), env * 0.62)
            baseZoom *= 1 + 0.14 * env
            pose.position.x += roarShake
            pose.focus.y += Math.cos(zAge * 42) * 0.06 * (zAge > 0.95 && zAge < 2.85 ? env : 0)
          } else {
            // atomic_breath
            const fireShake = zAge > 1.38 && zAge < 3.15 ? Math.sin(zAge * 52) * 0.08 * env : 0
            pose.focus.lerp(pose.goal.set(focusX * 0.35, 1.25, 0.05), env * 0.58)
            baseZoom *= 1 + 0.09 * env
            pose.position.x += fireShake
          }
        }
      }
      if (deathAt !== undefined) {
        const zAge = (now - deathAt) / 1000
        const zShake = spiderTremor(zAge - 1.75) * 1.25 + spiderTremor(zAge - godzillaChestTiming.land) * 0.85
        pose.position.x += zShake * 0.14
        pose.focus.y += zShake * 0.07
      }
    }
    if (ikiV2 && !reducedMotion) {
      if (ikiTrial && deathAt === undefined && (cfg.cinematicCamera || ikiTrial.move === 'intro')) {
        const iAge = (now - ikiTrial.at) / 1000
        const dur = ((ikiTursoCombat as Record<string, { durationMs?: number }>)[ikiTrial.move]?.durationMs ?? (ikiTrial.move === 'intro' ? 4800 : 3400)) / 1000
        if (iAge >= 0 && iAge < dur) {
          const env = cue(iAge, 0, 0.42) * (1 - cue(iAge, dur - 0.85, dur))
          if (ikiTrial.move === 'intro') {
            const rise = cue(iAge, 0.4, 2.2)
            pose.focus.lerp(pose.goal.set(0, MathUtils.lerp(0.65, 1.48, rise), IKI_V2_BASE_Z + 0.35), env * 0.62)
            baseZoom *= 1 + (0.07 + 0.11 * rise) * env
            const surgeShake = spiderTremor(iAge - 1.0) * 0.95
            pose.position.x += surgeShake * 0.12
          } else if (ikiTrial.move === 'dive') {
            const sub = cue(iAge, 0.25, 1.15) * (1 - cue(iAge, 2.5, dur))
            pose.focus.lerp(pose.goal.set(0, 1.12 - 0.32 * sub, MathUtils.lerp(IKI_V2_BASE_Z, 0.25, sub)), env * 0.60)
            baseZoom *= 1 + (0.05 + 0.09 * sub) * env
            const diveShake = spiderTremor(iAge - 1.65) * 1.15
            pose.position.x += diveShake * 0.13
            pose.focus.y += diveShake * 0.06
          } else {
            pose.focus.lerp(pose.goal.set(focusX * 0.35, 1.24, MathUtils.lerp(IKI_V2_BASE_Z + 0.35, 0.15, env)), env * 0.56)
            baseZoom *= 1 + 0.09 * env
          }
        }
      }
      if (deathAt !== undefined) {
        const iAge = (now - deathAt) / 1000
        const iShake = spiderTremor(iAge - 0.8) * 0.95 + spiderTremor(iAge - ikiV2ChestTiming.land) * 0.65
        pose.position.x += iShake * 0.12
        pose.focus.y += iShake * 0.05
      }
    }
    if (muumipappa && !reducedMotion) {
      if (muumipappaTrial && deathAt === undefined && (cfg.cinematicCamera || muumipappaTrial.move === 'intro')) {
        const mAge = (now - muumipappaTrial.at) / 1000
        const dur = (muumipappaCombat[muumipappaTrial.move]?.durationMs ?? 3800) / 1000
        if (mAge >= 0 && mAge < dur) {
          const env = cue(mAge, 0, 0.42) * (1 - cue(mAge, dur - 0.85, dur))
          if (muumipappaTrial.move === 'intro') {
            const march = cue(mAge, 0.75, 2.75)
            pose.focus.lerp(pose.goal.set(0, 1.28, MathUtils.lerp(-2.85, MUUMIPAPPA_BASE_Z + 0.25, march)), env * 0.62)
            baseZoom *= 1 + (0.12 - 0.04 * march) * env
          } else if (muumipappaTrial.move === 'groke_freeze') {
            const glide = cue(mAge, 0.65, 3.85)
            const grokeX = MathUtils.lerp(-2.2, 2.2, glide)
            pose.focus.lerp(pose.goal.set(grokeX * 0.36, 0.95, -0.15), env * 0.58)
            baseZoom *= 1 + 0.05 * env
            const chillShake = spiderTremor(mAge - muumipappaCombat.groke_freeze.impactMs / 1000) * 0.95
            pose.position.x += chillShake * 0.11
            pose.focus.y += chillShake * 0.05
          } else if (muumipappaTrial.move === 'double_barrel') {
            pose.focus.lerp(pose.goal.set(focusX * 0.35, 1.18, MUUMIPAPPA_BASE_Z + 0.65), env * 0.58)
            baseZoom *= 1 + 0.10 * env
            const blastShake = muumipappaCombat.double_barrel.impactTimesMs.reduce(
              (acc: number, ms: number) => acc + spiderTremor(mAge - ms / 1000) * 1.15,
              0,
            )
            pose.position.x += blastShake * 0.14
            pose.focus.y += blastShake * 0.06
          } else {
            pose.focus.lerp(pose.goal.set(focusX * 0.32, 1.16, MUUMIPAPPA_BASE_Z + 0.55), env * 0.56)
            baseZoom *= 1 + 0.09 * env
            const shotShake = spiderTremor(mAge - (muumipappaCombat[muumipappaTrial.move]?.impactMs ?? 1100) / 1000) * 0.95
            pose.position.x += shotShake * 0.12
          }
        }
      }
      if (deathAt !== undefined) {
        const mAge = (now - deathAt) / 1000
        const mShake = spiderTremor(mAge - 0.55) * 0.85 + spiderTremor(mAge - muumipappaChestTiming.land) * 0.85
        pose.position.x += mShake * 0.12
        pose.focus.y += mShake * 0.05
      }
    }
    if (wowPlayer && !reducedMotion) {
      if (wowPlayerTrial && deathAt === undefined && (cfg.cinematicCamera || wowPlayerTrial.move === 'intro')) {
        const wAge = (now - wowPlayerTrial.at) / 1000
        const dur = (wowPlayerCombat[wowPlayerTrial.move]?.durationMs ?? 3800) / 1000
        if (wAge >= 0 && wAge < dur) {
          const env = cue(wAge, 0, 0.40) * (1 - cue(wAge, dur - 0.85, dur))
          if (wowPlayerTrial.move === 'intro') {
            const spin = cue(wAge, 0.9, 2.45)
            pose.focus.lerp(pose.goal.set(0, 1.25, MathUtils.lerp(WOW_PLAYER_BASE_Z - 0.4, WOW_PLAYER_BASE_Z + 0.25, spin)), env * 0.62)
            baseZoom *= 1 + (0.08 + 0.10 * spin) * env
            const slamShake = spiderTremor(wAge - 2.45) * 1.15
            pose.position.x += slamShake * 0.12
          } else if (wowPlayerTrial.move === 'keyboard_smash') {
            pose.focus.lerp(pose.goal.set(focusX * 0.35, 1.12, WOW_PLAYER_BASE_Z + 0.72), env * 0.58)
            baseZoom *= 1 + 0.11 * env
            const kShake = spiderTremor(wAge - wowPlayerCombat.keyboard_smash.impactMs / 1000) * 1.35
            pose.position.x += kShake * 0.15
            pose.focus.y += kShake * 0.07
          } else if (wowPlayerTrial.move === 'mic_rage') {
            const scream = wAge > 0.85 && wAge < 2.65 ? Math.sin(wAge * 54) * 0.11 * env : 0
            pose.focus.lerp(pose.goal.set(0, 1.34, WOW_PLAYER_BASE_Z + 0.3), env * 0.60)
            baseZoom *= 1 + 0.13 * env
            pose.position.x += scream
            pose.focus.y += scream * 0.45
          } else {
            pose.focus.lerp(pose.goal.set(focusX * 0.35, 1.10, 0.05), env * 0.56)
            baseZoom *= 1 + 0.09 * env
            const hitShake = spiderTremor(wAge - (wowPlayerCombat[wowPlayerTrial.move]?.impactMs ?? 1320) / 1000) * 0.95
            pose.position.x += hitShake * 0.12
          }
        }
      }
      if (deathAt !== undefined) {
        const wAge = (now - deathAt) / 1000
        const wShake = spiderTremor(wAge - 0.25) * 1.1 + spiderTremor(wAge - wowPlayerChestTiming.land) * 0.85
        pose.position.x += wShake * 0.13
        pose.focus.y += wShake * 0.06
      }
    }
    // In OBS unified mode, lock focus & zoom strictly so every boss arena stays the exact same pixel size.
    if (obsUnified) {
      pose.focus.set(preBossFocusX, preBossFocusY, preBossFocusZ)
      baseZoom = preBossZoom
    }
    const age = (now - shakeAt) / 1000
    if (!reducedMotion && age >= 0 && age < 0.55) {
      const amp = Math.exp(-age * 7.5) * 0.22
      const ox = Math.sin(age * 64) * amp
      const oy = Math.cos(age * 78) * amp * 0.85
      pose.position.x += ox
      pose.position.y += oy
      pose.focus.x += ox * .3
      pose.focus.y += oy * .3
    }

    const deathAge = deathAt === undefined ? -1 : (now - deathAt) / 1000
    const deathCameraEnd = spider
      ? spiderDefeat.chestOpen + 1.35
      : kitt
        ? kittChestTiming.openEnd + 2.6
        : sandworm
          ? sandwormChestTiming.openEnd + 2.6
          : gunslinger
            ? gunslingerChestTiming.openEnd + 2.5
            : lilith
              ? lilithChestTiming.openEnd + 2.5
              : godzilla
                ? godzillaChestTiming.openEnd + 2.5
                : ikiV2
                  ? ikiV2ChestTiming.openEnd + 2.5
                  : muumipappa
                    ? muumipappaChestTiming.openEnd + 2.5
                    : wowPlayer
                      ? wowPlayerChestTiming.openEnd + 2.5
                      : DEATH_CAMERA_END
    if ((sea || ikiV2 || spider || kitt || sandworm || gunslinger || lilith || godzilla || muumipappa || wowPlayer) && !reducedMotion && deathAt !== undefined && deathAge >= 0 && deathAge < deathCameraEnd) {
      if (deathShot.current?.at !== deathAt || previousCamera.current !== camera) {
        const hasPose = previousCamera.current === camera
        pose.openingFocus.copy(hasPose ? pose.lastFocus : pose.focus)
        pose.openingPosition.copy(hasPose ? camera.position : pose.position)
        deathShot.current = { at: deathAt, firstAge: deathAge, zoom: hasPose ? camera.zoom : baseZoom }
      }
      const { firstAge, zoom } = deathShot.current
      const approach = cue(deathAge - firstAge, .05, spider ? 1.55 : (kitt || sandworm || gunslinger || lilith || godzilla || ikiV2 || muumipappa || wowPlayer) ? 1.05 : 2.1)
      const reveal = spider
        ? cue(deathAge, spiderDefeat.chestFall - .30, spiderDefeat.chestLand)
        : kitt
          ? cue(deathAge, kittChestTiming.launch, kittChestTiming.land)
          : sandworm
            ? cue(deathAge, sandwormChestTiming.launch, sandwormChestTiming.land)
            : gunslinger
              ? cue(deathAge, gunslingerChestTiming.launch, gunslingerChestTiming.land)
              : lilith
                ? cue(deathAge, lilithChestTiming.launch, lilithChestTiming.land)
                : godzilla
                  ? cue(deathAge, godzillaChestTiming.launch, godzillaChestTiming.land)
                  : ikiV2
                    ? cue(deathAge, ikiV2ChestTiming.launch, ikiV2ChestTiming.land)
                    : muumipappa
                      ? cue(deathAge, muumipappaChestTiming.launch, muumipappaChestTiming.land)
                      : wowPlayer
                        ? cue(deathAge, wowPlayerChestTiming.launch, wowPlayerChestTiming.land)
                        : cue(deathAge, fallTiming.fall + .55, fallTiming.treasure + .75)
      const resume = cue(
        deathAge,
        spider
          ? spiderDefeat.chestOpen
          : kitt
            ? kittChestTiming.openEnd + 1.25
            : sandworm
              ? sandwormChestTiming.openEnd + 1.25
              : gunslinger
                ? gunslingerChestTiming.openEnd + 1.2
                : lilith
                  ? lilithChestTiming.openEnd + 1.2
                  : godzilla
                    ? godzillaChestTiming.openEnd + 1.2
                    : ikiV2
                      ? ikiV2ChestTiming.openEnd + 1.2
                      : muumipappa
                        ? muumipappaChestTiming.openEnd + 1.2
                        : wowPlayer
                          ? wowPlayerChestTiming.openEnd + 1.2
                          : fallTiming.duration + .65,
        deathCameraEnd,
      )
      if (spider) {
        const fall = cue(deathAge, spiderDefeat.chestFall, spiderDefeat.chestLand)
        const trackY = MathUtils.lerp(1.16, .43, reveal) + 1.15 * reveal * (1 - fall)
        pose.goal.set(spiderChestPosition[0], trackY, MathUtils.lerp(-2.20, spiderChestPosition[2], reveal))
        pose.goal.y += spiderTremor(deathAge - spiderDefeat.chestLand) * .07
      } else if (kitt) {
        const flightArc = 4 * reveal * (1 - reveal)
        const trackY = MathUtils.lerp(0.55, kittHoodChestPos[1] + 0.34, reveal) + 1.45 * flightArc
        const trackZ = MathUtils.lerp(KITT_BASE_Z + 0.18, kittHoodChestPos[2], reveal)
        pose.goal.set(kittHoodChestPos[0], trackY, trackZ)
        pose.goal.y += spiderTremor(deathAge - kittChestTiming.land) * .08
      } else if (sandworm) {
        // Track Sandworm falling backward & slowly draining into the sand hole (0 -> 2.75s),
        // then smoothly dolly in to frame the treasure chest slowly rising flush onto the desert sand!
        const fallTrack = cue(deathAge, 0.1, sandwormChestTiming.riseStart)
        const trackY = MathUtils.lerp(1.52, 0.24, fallTrack) + reveal * 0.22
        const trackZ = MathUtils.lerp(SANDWORM_BASE_Z - 0.35, sandwormCraterChestPos[2], reveal)
        pose.goal.set(sandwormCraterChestPos[0], trackY, trackZ)
        pose.goal.y += spiderTremor(deathAge - sandwormChestTiming.riseEnd) * 0.05
      } else if (gunslinger) {
        const fallTrack = cue(deathAge, 0.15, gunslingerChestTiming.launch)
        const trackY = MathUtils.lerp(1.42, 0.36, fallTrack) + (1 - reveal) * 0.35 * cue(deathAge, gunslingerChestTiming.launch, gunslingerChestTiming.launch + 0.2)
        const trackZ = MathUtils.lerp(GUNSLINGER_BASE_Z - 0.2, gunslingerChestPos[2], reveal)
        pose.goal.set(gunslingerChestPos[0], trackY, trackZ)
        pose.goal.y += spiderTremor(deathAge - gunslingerChestTiming.land) * 0.06
      } else if (lilith) {
        const fallTrack = cue(deathAge, 0.15, lilithChestTiming.launch)
        const trackY = MathUtils.lerp(1.52, 0.38, fallTrack)
        const trackZ = MathUtils.lerp(LILITH_BASE_Z - 0.15, lilithChestPos[2], reveal)
        pose.goal.set(lilithChestPos[0], trackY, trackZ)
        pose.goal.y += spiderTremor(deathAge - lilithChestTiming.land) * 0.06
      } else if (godzilla) {
        const fallTrack = cue(deathAge, 0.15, godzillaChestTiming.launch)
        const trackY = MathUtils.lerp(1.65, 0.38, fallTrack)
        const trackZ = MathUtils.lerp(GODZILLA_BASE_Z - 0.2, godzillaChestPos[2], reveal)
        pose.goal.set(godzillaChestPos[0], trackY, trackZ)
        pose.goal.y += spiderTremor(deathAge - godzillaChestTiming.land) * 0.06
      } else if (ikiV2) {
        const fallTrack = cue(deathAge, 0.15, ikiV2ChestTiming.launch)
        const trackY = MathUtils.lerp(1.45, 0.36, fallTrack)
        const trackZ = MathUtils.lerp(IKI_V2_BASE_Z - 0.15, ikiV2ChestPos[2], reveal)
        pose.goal.set(ikiV2ChestPos[0], trackY, trackZ)
        pose.goal.y += spiderTremor(deathAge - ikiV2ChestTiming.land) * 0.05
      } else if (muumipappa) {
        const fallTrack = cue(deathAge, 0.15, muumipappaChestTiming.launch)
        const trackY = MathUtils.lerp(1.38, 0.36, fallTrack)
        const trackZ = MathUtils.lerp(MUUMIPAPPA_BASE_Z - 0.2, muumipappaChestPos[2], reveal)
        pose.goal.set(muumipappaChestPos[0], trackY, trackZ)
        pose.goal.y += spiderTremor(deathAge - muumipappaChestTiming.land) * 0.06
      } else if (wowPlayer) {
        const fallTrack = cue(deathAge, 0.15, wowPlayerChestTiming.launch)
        const trackY = MathUtils.lerp(1.35, 0.36, fallTrack)
        const trackZ = MathUtils.lerp(WOW_PLAYER_BASE_Z - 0.2, wowPlayerChestPos[2], reveal)
        pose.goal.set(wowPlayerChestPos[0], trackY, trackZ)
        pose.goal.y += spiderTremor(deathAge - wowPlayerChestTiming.land) * 0.06
      } else {
        pose.goal.set(
          MathUtils.lerp(FALL_FOCUS[0], CHEST_FOCUS[0], reveal),
          MathUtils.lerp(FALL_FOCUS[1], CHEST_FOCUS[1], reveal),
          MathUtils.lerp(FALL_FOCUS[2], CHEST_FOCUS[2], reveal),
        )
      }
      pose.goal.lerp(pose.openingFocus, 1 - approach)
      pose.focus.lerp(pose.goal, (1 - resume) * (obsUnified ? 0 : 1))
      pose.dollyPosition.lerpVectors(pose.openingPosition, pose.goal, approach * (.13 + .15 * reveal) * (obsUnified ? 0 : 1))
      pose.position.lerp(pose.dollyPosition, (1 - resume) * (obsUnified ? 0 : 1))
      baseZoom = obsUnified ? preBossZoom : MathUtils.lerp(zoom * (1 + approach * (.18 + .16 * reveal)), baseZoom, resume)
    } else {
      deathShot.current = undefined
    }

    if (Math.abs(baseZoom - lastZoom.current) > 0.001 || camera.zoom !== lastZoom.current) {
      camera.zoom = baseZoom
      camera.updateProjectionMatrix()
      lastZoom.current = baseZoom
    }
    camera.position.copy(pose.position)
    camera.lookAt(pose.focus)
    camera.updateMatrixWorld()
    pose.lastFocus.copy(pose.focus)
    previousCamera.current = camera
  }, -3)

  return perspective ? (
    <PerspectiveCamera ref={seaCamera} makeDefault position={CAMERA_POS} fov={MERIPOYTA_FOV} near={0.1} far={60} />
  ) : (
    <OrthographicCamera
      ref={orthoCamera}
      makeDefault
      position={CAMERA_POS}
      zoom={Math.min(width / 18.2, height / 11.6)}
      near={0.1}
      far={60}
    />
  )
}

export function RaidScene({
  slots,
  bossId,
  bossName,
  bossHp,
  bossMaxHp,
  bossResistances = [],
  bossWeaknesses = [],
  bossShout = '',
  bossHitAt,
  bossAttackAt,
  bossSlamArm = 'left',
  bossTargetX = 0,
  bossSweepAt = -Infinity,
  bossBreathAt = -Infinity,
  bossWebAt = -Infinity,
  bossBiteAt = -Infinity,
  bossWebRainAt = -Infinity,
  bossEmberCleaveAt = -Infinity,
  bossEmberBurnAt = -Infinity,
  bossEmberNovaAt = -Infinity,
  bossShatterAt,
  chestOpenAt = -Infinity,
    rewardStartAt,
  chestDrops = [],
  goldFlights = [],
  onDropLand,
  cameraShakeAt = -Infinity,
  strike,
  liveFx = [],
  popups,
  opening,
  flippedIds,
  onFlipSlot,
  reducedMotion,
  sea = false,
  ikiV2 = false,
  referenceWater = false,
  previewFrame = false,
  rain = false,
  sandstorm = false,
  sunlight = false,
  kalma = false,
  arenaPreview,
  kalmaTrial,
  kalmaCombat,
  kelaTrial,
  kittTrial,
  sandwormTrial,
  gunslingerTrial,
  lilithTrial,
  lilithLinkedIndices,
  lilithBloodPuddle = false,
  godzillaTrial,
  muumipappaTrial,
  wowPlayerTrial,
  wowEnergyPuddle = false,
  jackpotShow,
  jackpotDrops = [],
  mimicShow,
  minotaurMove,
  ikiTrial,
  spiderArrivalAt,
}: {
  slots: TableCardSlot[]
  bossId: BossKind
  bossName: string
  bossHp: number
  bossMaxHp: number
  bossResistances?: string[]
  bossWeaknesses?: string[]
  bossShout?: string
  bossHitAt: number
  bossAttackAt: number
  bossSlamArm?: 'left' | 'right' | 'both'
  bossTargetX?: number
  bossSweepAt?: number
  bossBreathAt?: number
  bossWebAt?: number
  bossBiteAt?: number
  bossWebRainAt?: number
  bossEmberCleaveAt?: number
  bossEmberBurnAt?: number
  bossEmberNovaAt?: number
  bossShatterAt?: number
  chestOpenAt?: number
  rewardStartAt?: number
  chestDrops?: ChestDrop[]
  goldFlights?: GoldFlight[]
  onDropLand?: (drop: ChestDrop) => void
  cameraShakeAt?: number
  strike?: StrikeSignal
  liveFx?: PatchFxSpec[]
  popups: DamagePopup[]
  opening?: PackReveal
  flippedIds: Record<string, boolean>
  onFlipSlot: (id: string) => void
  reducedMotion: boolean
  sea?: boolean
  ikiV2?: boolean
  referenceWater?: boolean
  previewFrame?: boolean
  rain?: boolean
  sandstorm?: boolean
  sunlight?: boolean
  kalma?: boolean
  arenaPreview?: ReactNode
  kalmaCombat?: KalmaCombat
  kalmaTrial?: KalmaTrial
  kelaTrial?: KelaTrial
  kittTrial?: KittTrial
  sandwormTrial?: SandwormTrial
  gunslingerTrial?: GunslingerTrial
  lilithTrial?: LilithTrial
  lilithLinkedIndices?: number[]
  lilithBloodPuddle?: boolean
  godzillaTrial?: GodzillaTrial
  muumipappaTrial?: MuumipappaTrial
  wowPlayerTrial?: WowPlayerTrial
  wowEnergyPuddle?: boolean
  jackpotShow?: JackpotShow
  /** Onnenpotti prizes with absolute performance.now() launch times. */
  jackpotDrops?: ChestDrop[]
  /** Mimic raid playback (reveal, moves and death) on top of the Onnenpotti disguise. */
  mimicShow?: MimicShow
  minotaurMove?: MinotaurSceneMove
  ikiTrial?: IkiTrial
  spiderArrivalAt?: number
}) {
  const spiderShadow = useRef<Group>(null)
  const beaconDistance = useRef(BEACON_REACH)
  const popupScale = useRenderSetting('popupScale')
  const popupDuration = useRenderSetting('popupDuration')
  const popupOpacity = useRenderSetting('popupOpacity')
  const actorNameScale = useRenderSetting('actorNameScale')
  const actorNameBackdrop = useRenderSetting('actorNameBackdrop')
  const crtEnabled = useRenderSetting('crtEnabled')
  // Iki-Turso's reference look can be switched off in the Dev settings for the common pipeline.
  const vhsEnabled = useRenderSetting('vhsEnabled')
  const count = slots.length
  const cards = useMemo(() => new Scene(), [])
  const occupiedBerths = slots.reduce((mask, _, index) => mask | (1 << slotIndexFor(index, count)), 0)
  const legacySea = sea && !ikiV2
  const ikiModern = sea && ikiV2
  const slotPositions = useMemo(() => {
    const map = new Map<string, [number, number, number]>()
    slots.forEach((slot, index) => {
      map.set(slot.id, (legacySea ? seaActorTransform(slotIndexFor(index, count)) : actorTransform(index, count)).position)
    })
    return map
  }, [slots, count, legacySea])
  const chestVisible = Number.isFinite(chestOpenAt) && bossHp <= 0
  const spider = bossId === 'spider'
  const kela = bossId === 'kela'
  const kitt = bossId === 'kitt'
  const sandworm = bossId === 'sandworm'
  const gunslinger = bossId === 'gunslinger'
  const lilith = bossId === 'lilith'
  const godzilla = bossId === 'godzilla'
  const muumipappa = bossId === 'muumipappa'
  const wowPlayer = bossId === 'wow-player'
  const jackpot = bossId === 'jackpot'
  const mimic = bossId === 'mimic'
  const minotaur = bossId === 'minotaur'
  const casino = jackpot || mimic
  const spiderLootStyle = spider || kela || kitt || sandworm || gunslinger || lilith || godzilla || sea || muumipappa || wowPlayer || casino
  const lootOrigin = legacySea ? CHEST_FOCUS : kela ? kelaLootOrigin : jackpot ? jackpotLootOrigin : mimic ? mimicLootOrigin : kitt ? kittLootOrigin : sandworm ? sandwormLootOrigin : gunslinger ? gunslingerLootOrigin : lilith ? lilithLootOrigin : godzilla ? godzillaLootOrigin : ikiModern ? ikiV2LootOrigin : muumipappa ? muumipappaLootOrigin : wowPlayer ? wowPlayerLootOrigin : spider ? spiderLootOrigin : undefined
  const authoredArena = sea || kela || kalma || kitt || sandworm || gunslinger || lilith || godzilla || muumipappa || wowPlayer || minotaur || casino || Boolean(arenaPreview)
  const deathAt = bossHp <= 0
    ? Number.isFinite(bossShatterAt) ? bossShatterAt : Number.isFinite(chestOpenAt) ? chestOpenAt : undefined
    : undefined
  const spiderChestAt = spider ? deathAt : undefined
  const kittChestAt = kitt ? deathAt : undefined
  const sandwormChestAt = sandworm ? deathAt : undefined
  const gunslingerChestAt = gunslinger ? deathAt : undefined
  const lilithChestAt = lilith ? deathAt : undefined
  const godzillaChestAt = godzilla ? deathAt : undefined
  const ikiV2ChestAt = ikiModern ? deathAt : undefined
  const muumipappaChestAt = muumipappa ? deathAt : undefined
  const wowPlayerChestAt = wowPlayer ? deathAt : undefined
  const livingSpiderArrivalAt = spider && deathAt === undefined ? spiderArrivalAt : undefined
  const lootAt = lootFlightStart(rewardStartAt ?? chestOpenAt, deathAt, authoredArena, bossId)
  const goldPickups = useMemo(() => new Map(goldFlights.map(flight => [flight.slotId, lootAt + flight.landAtMs])), [goldFlights, lootAt])
  const actorSlots: ActorSlot[] = slots.map((slot, index) => {
    const atf = legacySea ? seaActorTransform(slotIndexFor(index, count)) : actorTransform(index, count)
    return {
      id: slot.id,
      draft: slot.draft,
      katkoUnit: raidUnit(slot.draft.hero),
      position: atf.position,
      yaw: atf.yaw,
      scale: atf.scale,
      fallen: slot.fallen,
      frozen: slot.frozen,
      stunned: slot.stunned,
      knockedDown: slot.knockedDown,
      webbed: slot.webbed,
      spiderStatus: spider,
      poisoned: slot.poisoned,
      poisonTickAt: slot.poisonTickAt,
      burning: slot.burning,
      charging: slot.charging,
      attackAt: slot.attackAt,
      followup: slot.followup,
      shieldBash: slot.shieldBash,
      aimAt: bossTargetPos(bossId),
      hurtAt: slot.hitAt,
      guardAt: slot.guardAt,
      dodgeAt: slot.dodgeAt,
      ultAt: slot.ultAt,
      cheerAt: slot.cheerAt,
      lootWon: slot.lootWon,
      goldAt: goldPickups.get(slot.id),
    }
  })

  // Compute reactive cinematic camera focus from current combat action (active hero, boss wind-up, ultimate, or treasure chest)
  const nowPerf = performance.now()
  const activeHeroIdx = slots.findIndex((s) => s.activeTurn || s.charging || (nowPerf - (s.ultAt ?? -Infinity) < 1800))
  const kelaActing = kela && kelaTrial && nowPerf - kelaTrial.at < kelaCombat[kelaTrial.move].durationMs
  const kittActing = Boolean(kittTrial && nowPerf - kittTrial.at < (kittCombat[kittTrial.move]?.durationMs ?? 4000))
  const sandwormActing = Boolean(sandwormTrial && nowPerf - sandwormTrial.at < (sandwormCombat[sandwormTrial.move]?.durationMs ?? 4200))
  const gunslingerActing = Boolean(gunslingerTrial && nowPerf - gunslingerTrial.at < (gunslingerCombat[gunslingerTrial.move]?.durationMs ?? 3600))
  const lilithActing = Boolean(lilithTrial && nowPerf - lilithTrial.at < (lilithCombat[lilithTrial.move]?.durationMs ?? 3600))
  const godzillaActing = Boolean(godzillaTrial && nowPerf - godzillaTrial.at < (godzillaCombat[godzillaTrial.move]?.durationMs ?? 3800))
  const muumipappaActing = Boolean(muumipappaTrial && nowPerf - muumipappaTrial.at < (muumipappaCombat[muumipappaTrial.move]?.durationMs ?? 3800))
  const wowPlayerActing = Boolean(wowPlayerTrial && nowPerf - wowPlayerTrial.at < (wowPlayerCombat[wowPlayerTrial.move]?.durationMs ?? 3800))
  const ikiModernActing = Boolean(ikiModern && ikiTrial && nowPerf - ikiTrial.at < 3600)
  const bossActing =
    kelaActing ||
    kittActing ||
    sandwormActing ||
    gunslingerActing ||
    lilithActing ||
    godzillaActing ||
    muumipappaActing ||
    wowPlayerActing ||
    ikiModernActing ||
    nowPerf - bossAttackAt < 1400 ||
    nowPerf - bossSweepAt < 1400 ||
    nowPerf - bossBreathAt < 1600 ||
    nowPerf - bossWebAt < 1400 ||
    nowPerf - bossBiteAt < 1250 ||
    nowPerf - bossWebRainAt < 1750 ||
    nowPerf - bossEmberCleaveAt < 1500 ||
    nowPerf - bossEmberNovaAt < 1500
  let camFocusX = 0
  let camFocusZ = 0
  let camFocusInt = 0
  if (chestVisible) {
    camFocusX = 0
    camFocusZ = -1.35
    camFocusInt = 0.85
  } else if (kelaActing) {
    const target = kelaTrial.targetIndices.length === 1 ? actorSlots[kelaTrial.targetIndices[0]] : undefined
    camFocusX = target?.position[0] ?? 0
    camFocusZ = target?.position[2] ?? 0
    camFocusInt = .52
  } else if (bossActing) {
    camFocusX = bossTargetX * 0.35
    camFocusZ = -1.1
    camFocusInt = 0.72
  } else if (activeHeroIdx >= 0) {
    const atf = actorTransform(activeHeroIdx, count).position
    camFocusX = atf[0] * 0.55
    camFocusZ = atf[2] * 0.45
    const isUlt = nowPerf - (slots[activeHeroIdx].ultAt ?? -Infinity) < 1800
    camFocusInt = isUlt ? 0.95 : 0.45
  }

  const isObs = isObsOverlayMode()
  return (
    <Canvas
      shadows
      dpr={isObs ? 1 : [1, 1.25]}
      // Measure unscaled layout size so OBS .scene CSS translate/scale never double-scales or shifts the 3D arena off-center.
      resize={{ offsetSize: true }}
      gl={{ alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0)
        gl.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault(), false)
      }}
      fallback={<p className="scene-error">3D-näkymä tarvitsee WebGL 2:n.</p>}
    >
      <SeaFloatMotion active={legacySea} reducedMotion={reducedMotion} trial={deathAt === undefined ? ikiTrial : undefined}>
      <AdaptiveRaidResolution />
      <StageCamera
        shakeAt={cameraShakeAt}
        focusX={camFocusX}
        focusZ={camFocusZ}
        focusIntensity={camFocusInt}
        reducedMotion={reducedMotion}
        sea={legacySea}
        ikiV2={ikiModern}
        openSea={referenceWater}
        previewFrame={previewFrame}
        ikiTrial={ikiTrial}
        deathAt={deathAt}
        spider={spider}
        kela={kela}
        kelaTrial={kelaTrial}
        kitt={kitt}
        kittTrial={kittTrial}
        sandworm={sandworm}
        sandwormTrial={sandwormTrial}
        gunslinger={gunslinger}
        gunslingerTrial={gunslingerTrial}
        lilith={lilith}
        lilithTrial={lilithTrial}
        godzilla={godzilla}
        godzillaTrial={godzillaTrial}
        muumipappa={muumipappa}
        muumipappaTrial={muumipappaTrial}
        wowPlayer={wowPlayer}
        wowPlayerTrial={wowPlayerTrial}
        jackpotShow={casino ? jackpotShow ?? {} : undefined}
        mimicShow={mimic ? mimicShow : undefined}
        minotaur={minotaur}
        spiderArrivalAt={livingSpiderArrivalAt}
        spiderChestAt={spiderChestAt}
      />
      <DynamicShadowLight />
      <ambientLight
        intensity={0.95}
        color={
          kela ? '#bde0dc' : bossId === 'warden'
            ? '#a8d6e8'
            : bossId === 'ember'
              ? '#ffd0b8'
              : bossId === 'sandworm' || bossId === 'gunslinger'
                ? '#ffe4c2'
                : bossId === 'angler'
                  ? '#78c8e8'
                  : bossId === 'wasp'
                    ? '#f5dc9a'
                    : kalma ? '#b8c2b9' : '#c4b8ff'
        }
      />
      <directionalLight
        position={[-3, 5, 6]}
        intensity={2.2}
        color={
          kela ? '#ffe4ba' : bossId === 'warden'
            ? '#c8ecff'
            : bossId === 'ember'
              ? '#ffe0c4'
              : bossId === 'sandworm' || bossId === 'gunslinger'
                ? '#ffdba8'
                : bossId === 'angler'
                  ? '#9ce8ff'
                  : bossId === 'wasp'
                    ? '#ffebb0'
                    : kalma ? '#e1dfce' : '#e5c4ff'
        }
      />
      <directionalLight
        position={[3, 4, -4]}
        intensity={3.0}
        color={
          kela ? '#5bbfd8' : bossId === 'warden'
            ? '#46e2b8'
            : bossId === 'ember'
              ? '#ff7c2c'
              : bossId === 'sandworm' || bossId === 'gunslinger'
                ? '#ff9b42'
                : bossId === 'angler'
                  ? '#26d8ff'
                  : bossId === 'wasp'
                    ? '#b8f046'
                    : kalma ? '#93aa9e' : '#a94bf8'
        }
      />
      <directionalLight position={[4, 2, 1]} intensity={0.95} color={kalma ? '#cbbda9' : bossId === 'sandworm' || bossId === 'gunslinger' ? '#ffcc88' : '#ff9d9a'} />
      {arenaPreview ?? (spider ? <SpiderCavern arrivalAt={livingSpiderArrivalAt} chestAt={spiderChestAt} reducedMotion={reducedMotion} /> : kalma
        ? <KalmaArena slots={actorSlots} trial={kalmaTrial} kalmaCombat={kalmaCombat} defeatedAt={deathAt} hitAt={bossHitAt} reducedMotion={reducedMotion} />
        : kela
          ? <Suspense fallback={null}><KelaArena slots={actorSlots} trial={kelaTrial} hitAt={bossHitAt} defeatedAt={deathAt} reducedMotion={reducedMotion} /></Suspense>
        : kitt
          ? <Suspense fallback={null}><KittArena slots={actorSlots} trial={kittTrial} hitAt={bossHitAt} defeatedAt={deathAt} rain={rain} reducedMotion={reducedMotion} /></Suspense>
          : sandworm
            ? <Suspense fallback={null}><SandwormArena slots={actorSlots} trial={sandwormTrial} hitAt={bossHitAt} defeatedAt={deathAt} sandstorm={sandstorm} reducedMotion={reducedMotion} /></Suspense>
            : gunslinger
              ? <Suspense fallback={null}><GunslingerArena slots={actorSlots} trial={gunslingerTrial} hitAt={bossHitAt} defeatedAt={deathAt} sandstorm={sandstorm} rain={rain} reducedMotion={reducedMotion} /></Suspense>
              : lilith
                ? <Suspense fallback={null}><LilithArena slots={actorSlots} trial={lilithTrial} linkedIndices={lilithLinkedIndices} bloodPuddleActive={lilithBloodPuddle} hitAt={bossHitAt} defeatedAt={deathAt} rain={rain} reducedMotion={reducedMotion} /></Suspense>
                : godzilla
                  ? <Suspense fallback={null}><GodzillaArena slots={actorSlots} trial={godzillaTrial} hitAt={bossHitAt} defeatedAt={deathAt} rain={rain} reducedMotion={reducedMotion} /></Suspense>
                  : ikiModern
                    ? <Suspense fallback={null}><IkiTursoV2Arena slots={actorSlots} trial={ikiTrial} hitAt={bossHitAt} defeatedAt={deathAt} rain={rain} reducedMotion={reducedMotion} /></Suspense>
                    : muumipappa
                      ? <Suspense fallback={null}><MuumipappaArena slots={actorSlots} trial={muumipappaTrial} hitAt={bossHitAt} defeatedAt={deathAt} rain={rain} reducedMotion={reducedMotion} /></Suspense>
                      : wowPlayer
                        ? <Suspense fallback={null}><WowPlayerArena slots={actorSlots} trial={wowPlayerTrial} energyPuddleActive={wowEnergyPuddle} hitAt={bossHitAt} defeatedAt={deathAt} rain={rain} sunlight={sunlight} reducedMotion={reducedMotion} /></Suspense>
                        : casino
                    ? <Suspense fallback={null}><JackpotArena show={jackpotShow ?? {}} seats={actorSlots} hitAt={bossHitAt} reducedMotion={reducedMotion} mimic={mimic ? mimicShow ?? { actions: [] } : undefined} /></Suspense>
                  : minotaur ? <Suspense fallback={null}><MinotaurLiveArena move={minotaurMove} recoil={bossHitAt ?? -Infinity} defeatedAt={deathAt} reduced={reducedMotion} /></Suspense>
                  : <RitualTable bossId={bossId} slotCount={count} reducedMotion={reducedMotion} sea={legacySea} rain={rain} referenceWater={referenceWater} ikiTrial={deathAt === undefined ? ikiTrial : undefined} defeatedAt={deathAt} beamReach={beaconDistance} occupiedBerths={occupiedBerths} />)}
      {rain && !legacySea && !reducedMotion && <RainField bloodRain={lilith} />}
      <ActorShadowProxies actors={actorSlots} sea={legacySea} bossId={bossId} chestVisible={chestVisible && !spiderLootStyle}
        showBoss={!authoredArena} gaussianPlayers={actorSlots.some(usesPlayerGaussian)} spiderProxy={spiderShadow} />
      {livingSpiderArrivalAt !== undefined && nowPerf < livingSpiderArrivalAt + 5000 && (
        <SpiderArrivalEffects startedAt={livingSpiderArrivalAt} reducedMotion={reducedMotion} bossPose={spiderShadow} />
      )}
      {spiderChestAt !== undefined && <SpiderTreasureDrop startedAt={spiderChestAt} reducedMotion={reducedMotion} />}
      {kittChestAt !== undefined && <KittTreasureDrop startedAt={kittChestAt} reducedMotion={reducedMotion} />}
      {sandwormChestAt !== undefined && <SandwormTreasureDrop startedAt={sandwormChestAt} reducedMotion={reducedMotion} />}
      {gunslingerChestAt !== undefined && <GunslingerTreasureDrop startedAt={gunslingerChestAt} reducedMotion={reducedMotion} />}
      {lilithChestAt !== undefined && <LilithTreasureDrop startedAt={lilithChestAt} reducedMotion={reducedMotion} />}
      {godzillaChestAt !== undefined && <GodzillaTreasureDrop startedAt={godzillaChestAt} reducedMotion={reducedMotion} />}
      {ikiV2ChestAt !== undefined && <IkiTursoV2TreasureDrop startedAt={ikiV2ChestAt} reducedMotion={reducedMotion} />}
      {muumipappaChestAt !== undefined && <MuumipappaTreasureDrop startedAt={muumipappaChestAt} reducedMotion={reducedMotion} />}
      {wowPlayerChestAt !== undefined && <WowPlayerTreasureDrop startedAt={wowPlayerChestAt} reducedMotion={reducedMotion} />}
      {(kalma || minotaur || arenaPreview) && deathAt !== undefined && <IkiTreasure startedAt={deathAt} position={[0, -.37, -2.30]} />}
      {legacySea && <IkiTursoActor defeatedAt={deathAt} trial={ikiTrial} reducedMotion={reducedMotion} beam={beaconDistance} />}
      {!jackpot && !(mimic && mimicShow?.revealAt === undefined) && <BossFloorGauge
        seaTrial={legacySea && deathAt === undefined ? ikiTrial : undefined}
        ikiV2={ikiModern}
        reducedMotion={reducedMotion}
        bossId={bossId}
        bossName={bossName}
        bossHp={bossHp}
        bossMaxHp={bossMaxHp}
        resistances={bossResistances}
        weaknesses={bossWeaknesses}
        chestMode={chestVisible}
      />}

      {bossShout && !chestVisible && (
        <Html center position={[BOSS_POS[0], bossId === 'spider' ? 2.45 : 3.05, BOSS_POS[2] + 0.25]} zIndexRange={[16, 12]} style={{ pointerEvents: 'none' }}>
          <div className="boss-shout-callout" style={kela && kelaTrial ? {
            animationDuration: `${kelaCombat[kelaTrial.move].impactMs + 350}ms`,
            maxWidth: '80vw', whiteSpace: 'normal', textAlign: 'center',
          } : undefined}>{bossShout}</div>
        </Html>
      )}

      <Suspense fallback={null}>
        <InkActors
          actors={actorSlots}
          showBoss={!authoredArena}
          spiderShadow={bossId === 'spider' ? spiderShadow : undefined}
          bossId={bossId === 'iki-turso' ? 'angler' : bossId === 'kela' || bossId === 'kalma' || bossId === 'kitt' || bossId === 'sandworm' || bossId === 'gunslinger' || bossId === 'lilith' || bossId === 'godzilla' || bossId === 'muumipappa' || bossId === 'wow-player' || bossId === 'jackpot' || bossId === 'mimic' ? 'warden' : bossId}
          bossHealth={bossHp}
          bossHitAt={bossHitAt}
          bossAttackAt={bossAttackAt}
          bossSlamArm={bossSlamArm}
          bossTargetX={bossTargetX}
          bossSweepAt={bossSweepAt}
          bossBreathAt={bossBreathAt}
          bossWebAt={bossWebAt}
          bossBiteAt={bossBiteAt}
          bossWebRainAt={bossWebRainAt}
          bossEmberCleaveAt={bossEmberCleaveAt}
          bossEmberBurnAt={bossEmberBurnAt}
          bossEmberNovaAt={bossEmberNovaAt}
          bossShatterAt={spider ? deathAt : bossShatterAt}
          chestOpenAt={spiderLootStyle || minotaur ? -Infinity : chestOpenAt}
          spiderArrivalAt={livingSpiderArrivalAt}
          pixelRows={620}
          reducedMotion={reducedMotion}
        />
        {chestVisible && chestDrops.length > 0 && (
          <FlyingLootPacks
            drops={chestDrops}
            startedAt={lootAt}
            origin={lootOrigin}
            riseFromChest={spiderLootStyle}
            slotPositions={slotPositions}
            onDropLand={onDropLand ?? (() => {})}
          />
        )}
        {jackpot && jackpotDrops.length > 0 && (
          <FlyingLootPacks drops={jackpotDrops} startedAt={0} origin={jackpotLootOrigin}
            slotPositions={slotPositions} onDropLand={onDropLand ?? (() => {})} />
        )}
        {spiderLootStyle && chestVisible && goldFlights.length > 0 && (
          <FlyingGoldCoins flights={goldFlights} startedAt={lootAt} slotPositions={slotPositions}
            origin={lootOrigin ?? spiderLootOrigin} reducedMotion={reducedMotion} />
        )}
      </Suspense>
      <Suspense fallback={null}>
        <ArenaArtLayer kind="actors" renderOrder={4}>
          {actorSlots.map((slot, index) => (slot.katkoUnit != null || usesPlayerGaussian(slot)) && !slot.fallen && (
            <SeaFloatGroup key={slot.id} active={legacySea} index={12 + slotIndexFor(index, count)}>
              {slot.katkoUnit == null
                ? <PlayerGaussian slot={slot} reducedMotion={reducedMotion} castShadow />
                : <Suspense fallback={null}>
                    <RaidUnit key={slot.katkoUnit} id={slot.katkoUnit} slot={slot} partySize={count} reducedMotion={reducedMotion} />
                  </Suspense>}
            </SeaFloatGroup>
          ))}
        </ArenaArtLayer>
      </Suspense>
      {spider && actorSlots.map((slot) => slot.webbed && !slot.fallen && slot.katkoUnit == null && !usesPlayerGaussian(slot) && (
        <group key={slot.id} position={slot.position} rotation-y={slot.yaw} scale={slot.scale * .67}>
          <SpiderSilkBinding reducedMotion={reducedMotion} />
        </group>
      ))}

      {slots.map((slot, index) => {
        if (slot.fallen) return null
        const atf = legacySea ? seaActorTransform(slotIndexFor(index, count)) : actorTransform(index, count)
        const isTank = slot.card.stats.role === 'Tankki'
        return (
          <SeaFloatGroup key={`name-${slot.id}`} active={legacySea} index={12 + slotIndexFor(index,count)}>
          <Html
            center
            position={[atf.position[0], atf.position[1] + 0.015, atf.position[2] + 0.34]}
            zIndexRange={[7, 3]}
            style={{ pointerEvents: 'none' }}
          >
            <div
              style={{ fontSize: 9.5 * actorNameScale, '--actor-name-backdrop': actorNameBackdrop } as CSSProperties}
              className={`actor-nameplate${
                slot.frozen
                  ? ' frozen'
                  : slot.stunned
                    ? ' stunned'
                    : slot.burning
                      ? ' burning'
                      : slot.webbed
                        ? ' webbed'
                        : slot.guarded || isTank
                          ? ' tank'
                          : slot.activeTurn || slot.charging
                            ? ' active'
                            : ''
              }`}
            >
              {slot.frozen ? '❄ ' : slot.stunned ? '★ ' : slot.feared ? '👁 ' : slot.poisoned ? '☠ ' : slot.burning ? '🔥 ' : slot.webbed ? '🕸 ' : slot.lootWon ? '🎁 ' : isTank ? '🛡 ' : ''}
              {slot.card.player || 'Katsoja'}
            </div>
          </Html>
          </SeaFloatGroup>
        )
      })}

      {popups.map((popup) => {
        const isBuffTag =
          !popup.isHeal &&
          Boolean(popup.statusText) &&
          /⚡|🛡|💨|BUFF|AGGRO|KILPI|VÄISTI|\+HYÖKK|\+SUOJA|\+KRIT/i.test(popup.statusText ?? '')
        return (
          <Html key={popup.id} center position={popup.position} zIndexRange={[12, 8]} style={{ pointerEvents: 'none' }}>
            <div
              className={`table-number${popup.isCounter ? ' counter' : ''}${popup.isHeal ? ' heal' : ''}`}
              style={
                {
                  '--popup-scale': popupScale * (legacySea ? .68 : 1),
                  '--popup-dur': `${popupDuration}s`,
                  '--popup-opacity': popupOpacity,
                } as React.CSSProperties
              }
            >
              {popup.damage > 0 && (
                <DamageNumber
                  damage={popup.damage}
                  critical={popup.critical}
                  delay={popup.delay ?? 0}
                  target={popup.target}
                  isHeal={popup.isHeal}
                />
              )}
              {popup.statusText && (
                <span className={popup.isHeal ? 'heal-tag' : isBuffTag ? 'buff-tag' : 'frozen-tag'}>{popup.statusText}</span>
              )}
              {popup.ultGain && popup.ultGain > 0 && (
                <span className={`ult-gain${popup.critical ? ' crit' : ''}`}>ULT +{popup.ultGain}%</span>
              )}
            </div>
          </Html>
        )
      })}

      <Suspense fallback={null}>
        {strike && (
          <PixelStrike
            clock={strike.clock}
            weapon={strike.weapon}
            from={strike.from}
            to={strike.to ?? bossTargetPos(bossId)}
            reducedMotion={reducedMotion}
          />
        )}
        <SplatFxList effects={liveFx} reducedMotion={reducedMotion} spiderPose={spider ? spiderShadow : undefined} />
      </Suspense>
      <RaidCardLayer scene={cards}>
        <Suspense fallback={null}>
          {slots.map((slot, index) => {
          const tf = cardTransform(index, count)
          const cardPosition: [number, number, number] = casino
            ? [tf.position[0], tf.position[1] + 0.075, tf.position[2]]
            : tf.position
          return (
            <SeaFloatGroup key={slot.id} active={legacySea} index={slotIndexFor(index,count)}>
              <HologramCard
                  showTableShadow={!legacySea}
                  card={slot.card}
                  weapon={slot.draft.weapon}
                  wear={slot.wear}
                  position={cardPosition}
                  rotation={tf.rotation}
                  scale={tf.scale}
                  faceDown={slot.faceDown}
                  flipped={!!flippedIds[slot.id]}
                  onFlip={() => onFlipSlot(slot.id)}
                  ultCharge={slot.ult}
                  hp={slot.hp}
                  maxHp={slot.maxHp}
                  shieldHp={slot.shieldHp}
                  burning={slot.burning}
                  charging={slot.charging}
                  chargingSkillName={actorSlots[index].katkoUnit != null ? slot.card.stats.synergy : slot.chargingSkillName}
                  frozen={slot.frozen}
                  stunned={slot.stunned}
                  webbed={slot.webbed}
                  poisoned={slot.poisoned}
                  feared={slot.feared}
                  weatherDebuff={sandstorm ? 'sandstorm' : sunlight ? 'sunlight' : undefined}
                  guarded={slot.guarded}
                  buffs={slot.buffs}
                  activeTurn={slot.activeTurn}
                  hitAt={slot.hitAt}
                  ultAt={slot.ultAt}
                  fireAt={slot.fireAt}
                  destroyAt={slot.destroyAt}
                  seed={slot.seed}
                  flyIn={slot.flyIn}
                  keepVisible={slot.keepVisible}
                  reducedMotion={reducedMotion}
              />
            </SeaFloatGroup>
          )
          })}
        </Suspense>
      </RaidCardLayer>

      {opening && <RaidPack key={opening.id} opening={opening} reducedMotion={reducedMotion} />}

      <EffectComposer depthBuffer multisampling={0} frameBufferType={HalfFloatType}>
        <OverlayBloom />
        {vhsEnabled && !referenceWater ? <ForegroundVhs reducedMotion={reducedMotion} /> : <></>}
        {crtEnabled && !referenceWater ? <ForegroundCrt /> : <></>}
        <RaidCardComposite scene={cards} />
      </EffectComposer>
      </SeaFloatMotion>
    </Canvas>
  )
}

export type { PracticeHit }
