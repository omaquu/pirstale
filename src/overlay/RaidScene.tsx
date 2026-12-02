import { Html, OrthographicCamera } from '@react-three/drei'
import { Canvas, useThree } from '@react-three/fiber'
import { EffectComposer } from '@react-three/postprocessing'
import { Suspense, useLayoutEffect, useRef, type RefObject } from 'react'
import { HalfFloatType, type OrthographicCamera as Camera } from 'three'
import type { BossKind, Card, Draft, PracticeHit } from '../cards/card'
import { DamageNumber } from '../cards/DamageNumber'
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
  activeTurn?: boolean
  fallen?: boolean
  keepVisible?: boolean
  flyIn?: boolean
  attackAt?: number
  hitAt?: number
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
  position: [number, number, number]
  isCounter?: boolean
}

function StageCamera() {
  const camera = useRef<Camera>(null)
  const { width, height } = useThree((state) => state.size)
  useLayoutEffect(() => {
    camera.current?.lookAt(...CAMERA_TARGET)
  }, [])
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
  bossShatterAt,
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
  bossShatterAt?: number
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
    const tf = actorTransform(index, count)
    return {
      id: slot.id,
      draft: slot.draft,
      position: tf.position,
      yaw: tf.yaw,
      scale: tf.scale,
      fallen: slot.fallen,
      attackAt: slot.attackAt,
      hurtAt: slot.hitAt,
      ultAt: slot.ultAt,
      cheerAt: slot.cheerAt,
    }
  })

  return (
    <Canvas
      dpr={[1, 1.5]}
      gl={{ alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
      fallback={<p className="scene-error">3D-näkymä tarvitsee WebGL 2:n.</p>}
    >
      <StageCamera />
      <ambientLight intensity={0.95} color="#c4b8ff" />
      <directionalLight position={[-3, 5, 6]} intensity={3.1} color="#e5c4ff" />
      <directionalLight position={[3, 4, -4]} intensity={3.6} color="#a94bf8" />
      <directionalLight position={[4, 2, 1]} intensity={0.95} color="#ff9d9a" />
      <RitualTable reducedMotion={reducedMotion} />

      <Suspense fallback={null}>
        <InkActors
          actors={actorSlots}
          bossId={bossId}
          bossHealth={bossHp}
          bossHitAt={bossHitAt}
          bossAttackAt={bossAttackAt}
          bossShatterAt={bossShatterAt}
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
        return (
          <Html
            key={`name-${slot.id}`}
            center
            position={[atf.position[0], atf.position[1] + 2.02 * atf.scale + 0.14, atf.position[2]]}
            zIndexRange={[7, 3]}
            style={{ pointerEvents: 'none' }}
          >
            <div className={`actor-nameplate${slot.activeTurn ? ' active' : ''}`}>
              {slot.card.player || slot.card.name}
            </div>
          </Html>
        )
      })}

      {popups.map((popup) => (
        <Html key={popup.id} center position={popup.position} zIndexRange={[10, 6]} style={{ pointerEvents: 'none' }}>
          <div className={`table-number${popup.isCounter ? ' counter' : ''}`}>
            <DamageNumber damage={popup.damage} critical={popup.critical} delay={popup.delay ?? 0} target={popup.target} />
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
            loop={fx.loop}
            reducedMotion={reducedMotion}
            renderOrder={32 + idx}
          />
        ))}
        {slots.map((slot, index) => {
          const tf = cardTransform(index, count)
          return (
            <group key={slot.id}>
              <HologramCard
                card={slot.card}
                wear={slot.wear}
                position={tf.position}
                rotation={tf.rotation}
                scale={tf.scale}
                faceDown={slot.faceDown}
                flipped={!!flippedIds[slot.id]}
                onFlip={() => onFlipSlot(slot.id)}
                ultCharge={slot.ult}
                burning={slot.burning}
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
              {!slot.faceDown && (
                <Html
                  center
                  position={[tf.position[0], tf.position[1] - 0.94 * tf.scale, tf.position[2] + 0.38]}
                  zIndexRange={[6, 2]}
                  style={{ pointerEvents: 'none' }}
                >
                  <div className={`card-mini-hud${slot.ult >= 100 ? ' ult-ready' : ''}${slot.fallen ? ' fallen' : ''}`}>
                    <span>{slot.card.player ? `@${slot.card.player}` : slot.card.name}</span>
                    <div className="mini-bars">
                      <span className="mini-hp">
                        {slot.hp}/{slot.maxHp}
                      </span>
                      <span className="mini-ult">⚡{slot.ult}%</span>
                    </div>
                  </div>
                </Html>
              )}
            </group>
          )
        })}
      </Suspense>

      {opening && <RaidPack key={opening.id} opening={opening} reducedMotion={reducedMotion} />}

      <EffectComposer depthBuffer multisampling={4} frameBufferType={HalfFloatType}>
        <OverlayBloom />
      </EffectComposer>
    </Canvas>
  )
}

export type { PracticeHit }
