import { Html, OrthographicCamera } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { EffectComposer } from '@react-three/postprocessing'
import { Suspense, useLayoutEffect, useRef, type RefObject } from 'react'
import { HalfFloatType, type OrthographicCamera as Camera } from 'three'
import type { BossKind, Card, Draft, PracticeHit } from '../cards/card'
import { DamageNumber } from '../cards/DamageNumber'
import { getDevRenderSettings } from './devRenderSettings'
import { actorTransform, BOSS_POS, bossTargetPos, CAMERA_POS, CAMERA_TARGET, cardTransform } from './formation'
import { HologramCard } from './HologramCard'
import { InkActors, type ActorSlot } from './InkActors'
import { OverlayBloom } from './OverlayBloom'
import { PatchPixelFx } from './PatchPixelFx'
import { PixelStrike } from './PixelStrike'
import { RaidPack } from './RaidPack'
import { RitualTable } from './RitualTable'
import type { PackReveal } from '../cards/card'
import type { PatchFxSpec } from '../cards/skillEffects'

export type TableCardSlot = {
  id: string
  card: Card
  draft: Draft
  hp: number
  maxHp: number
  ult: number
  wear: number
  faceDown?: boolean
  burning?: boolean
  charging?: boolean
  frozen?: boolean
  stunned?: boolean
  knockedDown?: boolean
  webbed?: boolean
  guarded?: boolean
  activeTurn?: boolean
  fallen?: boolean
  keepVisible?: boolean
  flyIn?: boolean
  attackAt?: number
  hitAt?: number
  guardAt?: number
  ultAt?: number
  fireAt?: number
  destroyAt?: number
  cheerAt?: number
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
}

const CAM_DX = CAMERA_POS[0] - CAMERA_TARGET[0]
const CAM_DY = CAMERA_POS[1] - CAMERA_TARGET[1]
const CAM_DZ = CAMERA_POS[2] - CAMERA_TARGET[2]
const CAM_RADIUS = Math.hypot(CAM_DX, CAM_DY, CAM_DZ)
const CAM_BASE_YAW = Math.atan2(CAM_DX, CAM_DZ)
const CAM_BASE_PITCH = Math.asin(CAM_DY / CAM_RADIUS)

function StageCamera({ shakeAt = -Infinity, reducedMotion }: { shakeAt?: number; reducedMotion: boolean }) {
  const camera = useRef<Camera>(null)
  const { width, height } = useThree((state) => state.size)
  const cineClock = useRef(0)
  const lastZoom = useRef(0)

  useLayoutEffect(() => {
    camera.current?.lookAt(...CAMERA_TARGET)
  }, [])

  useFrame((_, rawDt) => {
    if (!camera.current) return
    const cfg = getDevRenderSettings()
    const dt = Math.min(0.1, rawDt)
    if (cfg.cinematicCamera && !reducedMotion) {
      cineClock.current += dt
    }

    const cineYaw = cfg.cinematicCamera && !reducedMotion ? Math.sin(cineClock.current * 0.28) * 0.46 : 0
    const cinePitch = cfg.cinematicCamera && !reducedMotion ? Math.sin(cineClock.current * 0.21 + 0.7) * 0.085 : 0
    const cineZoom = cfg.cinematicCamera && !reducedMotion ? 1.04 + Math.sin(cineClock.current * 0.34) * 0.055 : 1.0

    const yaw = CAM_BASE_YAW + (cfg.cameraYaw * Math.PI) / 180 + cineYaw
    const pitchDeg = Math.max(15, Math.min(72, (CAM_BASE_PITCH * 180) / Math.PI + (cfg.cameraPitch - 40)))
    const pitch = Math.max(0.24, Math.min(1.26, (pitchDeg * Math.PI) / 180 + cinePitch))

    const horiz = Math.cos(pitch) * CAM_RADIUS
    const cx = CAMERA_TARGET[0] + Math.sin(yaw) * horiz
    const cy = CAMERA_TARGET[1] + Math.sin(pitch) * CAM_RADIUS
    const cz = CAMERA_TARGET[2] + Math.cos(yaw) * horiz

    const baseZoom = Math.min(width / 18.2, height / 11.6) * cfg.cameraZoom * cineZoom
    if (Math.abs(baseZoom - lastZoom.current) > 0.01) {
      camera.current.zoom = baseZoom
      camera.current.updateProjectionMatrix()
      lastZoom.current = baseZoom
    }

    const age = (performance.now() - shakeAt) / 1000
    if (!reducedMotion && age >= 0 && age < 0.55) {
      const amp = Math.exp(-age * 7.5) * 0.22
      const ox = Math.sin(age * 64) * amp
      const oy = Math.cos(age * 78) * amp * 0.85
      camera.current.position.set(cx + ox, cy + oy, cz)
      camera.current.lookAt(CAMERA_TARGET[0] + ox * 0.3, CAMERA_TARGET[1] + oy * 0.3, CAMERA_TARGET[2])
    } else {
      camera.current.position.set(cx, cy, cz)
      camera.current.lookAt(...CAMERA_TARGET)
    }
  })

  return (
    <OrthographicCamera
      ref={camera}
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
  cameraShakeAt = -Infinity,
  strike,
  liveFx = [],
  popups,
  opening,
  flippedIds,
  onFlipSlot,
  reducedMotion,
}: {
  slots: TableCardSlot[]
  bossId: BossKind
  bossName: string
  bossHp: number
  bossMaxHp: number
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
  cameraShakeAt?: number
  strike?: StrikeSignal
  liveFx?: PatchFxSpec[]
  popups: DamagePopup[]
  opening?: PackReveal
  flippedIds: Record<string, boolean>
  onFlipSlot: (id: string) => void
  reducedMotion: boolean
}) {
  const count = slots.length
  const actorSlots: ActorSlot[] = slots.map((slot, index) => {
    const atf = actorTransform(index, count)
    return {
      id: slot.id,
      draft: slot.draft,
      position: atf.position,
      yaw: atf.yaw,
      scale: atf.scale,
      fallen: slot.fallen,
      frozen: slot.frozen,
      stunned: slot.stunned,
      knockedDown: slot.knockedDown,
      webbed: slot.webbed,
      burning: slot.burning,
      charging: slot.charging,
      attackAt: slot.attackAt,
      hurtAt: slot.hitAt,
      guardAt: slot.guardAt,
      ultAt: slot.ultAt,
      cheerAt: slot.cheerAt,
    }
  })

  return (
    <Canvas
      dpr={[1, 1.25]}
      gl={{ alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0)
        gl.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault(), false)
      }}
      fallback={<p className="scene-error">3D-näkymä tarvitsee WebGL 2:n.</p>}
    >
      <StageCamera shakeAt={cameraShakeAt} reducedMotion={reducedMotion} />
      <ambientLight intensity={0.95} color={bossId === 'warden' ? '#a8d6e8' : bossId === 'ember' ? '#ffd0b8' : '#c4b8ff'} />
      <directionalLight position={[-3, 5, 6]} intensity={3.1} color={bossId === 'warden' ? '#c8ecff' : bossId === 'ember' ? '#ffe0c4' : '#e5c4ff'} />
      <directionalLight position={[3, 4, -4]} intensity={3.4} color={bossId === 'warden' ? '#46e2b8' : bossId === 'ember' ? '#ff7c2c' : '#a94bf8'} />
      <directionalLight position={[4, 2, 1]} intensity={0.95} color="#ff9d9a" />
      <RitualTable bossId={bossId} reducedMotion={reducedMotion} />

      <Suspense fallback={null}>
        <InkActors
          actors={actorSlots}
          bossId={bossId}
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
          bossShatterAt={bossShatterAt}
          pixelRows={620}
          reducedMotion={reducedMotion}
        />
      </Suspense>

      <Html center position={[BOSS_POS[0], bossId === 'spider' ? 3.25 : 3.55, BOSS_POS[2]]} style={{ pointerEvents: 'none' }}>
        <div className="boss-hp">
          <b>{bossName}</b>
          <span>
            {bossHp}/{bossMaxHp} HP
          </span>
          <progress aria-label="Pomovastustajan HP" max={bossMaxHp} value={bossHp} />
        </div>
      </Html>

      {slots.map((slot, index) => {
        if (slot.fallen) return null
        const atf = actorTransform(index, count)
        const isTank = slot.card.stats.role === 'Tankki'
        return (
          <Html
            key={`name-${slot.id}`}
            center
            position={[atf.position[0], atf.position[1] + 0.015, atf.position[2] + 0.34]}
            zIndexRange={[7, 3]}
            style={{ pointerEvents: 'none' }}
          >
            <div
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
              {slot.frozen ? '❄ ' : slot.stunned ? '★ ' : slot.burning ? '🔥 ' : slot.webbed ? '🕸 ' : isTank ? '🛡 ' : ''}
              {slot.card.player || slot.card.name}
            </div>
          </Html>
        )
      })}

      {popups.map((popup) => (
        <Html key={popup.id} center position={popup.position} zIndexRange={[10, 6]} style={{ pointerEvents: 'none' }}>
          <div className={`table-number${popup.isCounter ? ' counter' : ''}`}>
            {popup.damage > 0 && (
              <DamageNumber damage={popup.damage} critical={popup.critical} delay={popup.delay ?? 0} target={popup.target} />
            )}
            {popup.statusText && <span className="frozen-tag">{popup.statusText}</span>}
            {popup.ultGain && popup.ultGain > 0 && (
              <span className={`ult-gain${popup.critical ? ' crit' : ''}`}>ULT +{popup.ultGain}%</span>
            )}
          </div>
        </Html>
      ))}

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
        {liveFx.map((fx, idx) => (
          <PatchPixelFx
            key={fx.id}
            playKey={fx.id}
            effect={fx.effect}
            palette={fx.palette}
            speed={fx.speed}
            size={fx.size}
            mirror={fx.mirror}
            character={fx.character}
            seed={fx.seed}
            position={fx.position}
            from={fx.from}
            to={fx.to}
            travelDuration={fx.travelDuration}
            beam={fx.beam}
            groundPlane={fx.groundPlane}
            loop={fx.loop}
            reducedMotion={reducedMotion}
            renderOrder={32 + idx}
          />
        ))}
        {slots.map((slot, index) => {
          const tf = cardTransform(index, count)
          return (
            <HologramCard
              key={slot.id}
              card={slot.card}
              weapon={slot.draft.weapon}
              wear={slot.wear}
              position={tf.position}
              rotation={tf.rotation}
              scale={tf.scale}
              faceDown={slot.faceDown}
              flipped={!!flippedIds[slot.id]}
              onFlip={() => onFlipSlot(slot.id)}
              ultCharge={slot.ult}
              burning={slot.burning}
              charging={slot.charging}
              frozen={slot.frozen}
              stunned={slot.stunned}
              webbed={slot.webbed}
              guarded={slot.guarded}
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
          )
        })}
      </Suspense>

      {opening && <RaidPack key={opening.id} opening={opening} reducedMotion={reducedMotion} />}

      <EffectComposer depthBuffer multisampling={0} frameBufferType={HalfFloatType}>
        <OverlayBloom />
      </EffectComposer>
    </Canvas>
  )
}

export type { PracticeHit }
