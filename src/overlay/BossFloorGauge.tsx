import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { CanvasTexture, Mesh, SRGBColorSpace } from 'three'
import type { BossKind } from '../cards/card'
import { cardWaterHeight } from './ikiTurso/SeaFloatMotion'
import { ikiDiveWaterContacts, introWaterContact, type IkiTrial } from './ikiTurso/rig'
import { caveFloorHeight } from './scenes/SpiderCavern'
import { KALMA_ORIGIN } from './kalma/kalmaTrial'

const ELEMENT_META: Record<string, { icon: string; label: string }> = {
  fire: { icon: '🔥', label: 'Tuli' },
  ice: { icon: '❄', label: 'Jää' },
  water: { icon: '💧', label: 'Vesi' },
  lightning: { icon: '⚡', label: 'Salama' },
  shadow: { icon: '🌑', label: 'Varjo' },
  gold: { icon: '✨', label: 'Pyhä' },
}

const BOSS_BAR_COLORS: Record<BossKind, [string, string, string]> = {
  warden: ['#28c9a8', '#68ffe0', '#48f7c8'],
  spider: ['#c92c7a', '#ff6eb8', '#ff5ea6'],
  ember: ['#d93c14', '#ff9d3b', '#ff8228'],
  angler: ['#1098cc', '#5cf2ff', '#3aeaff'],
  kalma: ['#45584c', '#d2ded0', '#9dc99e'],
  'iki-turso': ['#177084', '#a2f5fc', '#4adbe8'],
  wasp: ['#d4a010', '#ffe45c', '#ffd438'],
}

function paintBossFloorGauge(
  canvas: HTMLCanvasElement,
  bossId: BossKind,
  bossName: string,
  hp: number,
  maxHp: number,
  resistances: string[],
  weaknesses: string[],
  chestMode: boolean,
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const W = canvas.width
  const H = canvas.height
  ctx.clearRect(0, 0, W, H)

  const [barA, barB, borderCol] = BOSS_BAR_COLORS[bossId] ?? BOSS_BAR_COLORS.warden

  ctx.save()
  ctx.beginPath()
  ctx.roundRect(14, 12, W - 28, H - 24, 24)
  const bg = ctx.createLinearGradient(0, 12, 0, H - 12)
  bg.addColorStop(0, chestMode ? 'rgba(42, 28, 12, 0.88)' : 'rgba(13, 9, 24, 0.84)')
  bg.addColorStop(1, chestMode ? 'rgba(24, 15, 6, 0.90)' : 'rgba(8, 6, 16, 0.88)')
  ctx.fillStyle = bg
  ctx.fill()
  ctx.lineWidth = 3.5
  ctx.strokeStyle = chestMode ? '#f5cc66' : borderCol
  ctx.stroke()

  // Corner ornamental rivets inlaid on tabletop plaque
  ctx.fillStyle = chestMode ? '#ffe89e' : borderCol
  for (const [rx, ry] of [[32, 30], [W - 32, 30], [32, H - 30], [W - 32, H - 30]]) {
    ctx.beginPath()
    ctx.arc(rx, ry, 4.5, 0, Math.PI * 2)
    ctx.fill()
  }

  if (chestMode) {
    ctx.font = 'bold 40px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#ffe79e'
    ctx.fillText('🎁 AARREARKKU', W / 2, H * 0.39)
    ctx.font = '600 24px system-ui, sans-serif'
    ctx.fillStyle = '#f2d9b8'
    ctx.fillText(`${bossName} kukistui · Luutti jaossa!`, W / 2, H * 0.72)
    ctx.restore()
    return
  }

  // Boss Name (left) & HP numbers (right)
  ctx.font = 'bold 34px Georgia, serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#fff3e2'
  ctx.fillText(bossName, 44, 58)

  ctx.font = '700 28px system-ui, sans-serif'
  ctx.textAlign = 'right'
  ctx.fillStyle = '#f6e1c4'
  ctx.fillText(`${hp} / ${maxHp} HP`, W - 44, 57)

  // Glowing carved HP channel inlaid directly in the tabletop
  const bx = 42
  const by = 74
  const bw = W - 84
  const bh = 32
  ctx.beginPath()
  ctx.roundRect(bx, by, bw, bh, 16)
  ctx.fillStyle = 'rgba(5, 3, 12, 0.92)'
  ctx.fill()
  ctx.lineWidth = 2.5
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)'
  ctx.stroke()

  const frac = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)))
  if (frac > 0) {
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(bx + 3, by + 3, bw - 6, bh - 6, 13)
    ctx.clip()
    const fill = ctx.createLinearGradient(bx, 0, bx + bw, 0)
    fill.addColorStop(0, barA)
    fill.addColorStop(1, barB)
    ctx.fillStyle = fill
    ctx.fillRect(bx + 3, by + 3, (bw - 6) * frac, bh - 6)
    // Specular highlight strip along top of bar
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)'
    ctx.fillRect(bx + 3, by + 3, (bw - 6) * frac, 7)
    ctx.restore()
  }

  // Etched Elemental Resistance (-40%) & Weakness (+30%) pills inlaid along bottom of plaque
  const pills: { text: string; bg: string; stroke: string; col: string }[] = []
  for (const r of resistances) {
    const m = ELEMENT_META[r]
    if (m) pills.push({ text: `🛡 ${m.icon} ${m.label} -40%`, bg: '#142642', stroke: '#66b8ff', col: '#d6eeff' })
  }
  for (const w of weaknesses) {
    const m = ELEMENT_META[w]
    if (m) pills.push({ text: `⚡ ${m.icon} ${m.label} +30%`, bg: '#3e1c14', stroke: '#ff9b52', col: '#ffe2c4' })
  }

  ctx.font = '700 20px system-ui, sans-serif'
  const pillWidths = pills.map((p) => ctx.measureText(p.text).width + 26)
  const totalW = pillWidths.reduce((a, b) => a + b, 0) + Math.max(0, pills.length - 1) * 12
  let px = (W - totalW) / 2
  const py = 122
  const ph = 34
  pills.forEach((p, i) => {
    const pw = pillWidths[i]
    ctx.beginPath()
    ctx.roundRect(px, py, pw, ph, 17)
    ctx.fillStyle = p.bg
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = p.stroke
    ctx.stroke()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = p.col
    ctx.fillText(p.text, px + pw / 2, py + ph / 2 + 1)
    px += pw + 12
  })

  ctx.restore()
}

export function BossFloorGauge({
  bossId,
  bossName,
  bossHp,
  bossMaxHp,
  resistances,
  weaknesses,
  chestMode,
  seaTrial,
  reducedMotion,
}: {
  bossId: BossKind
  bossName: string
  bossHp: number
  bossMaxHp: number
  resistances: string[]
  weaknesses: string[]
  chestMode: boolean
  seaTrial?: IkiTrial
  reducedMotion: boolean
}) {
  const plaque = useRef<Mesh>(null)
  const sea = bossId === 'iki-turso'
  const spider = bossId === 'spider'
  const shallow = sea || spider
  const origin = bossId === 'kalma' ? KALMA_ORIGIN : undefined
  const z = sea ? -.67 : spider ? -.52 : -.34
  const contacts = useMemo(() => seaTrial?.move === 'dive' ? ikiDiveWaterContacts()
    : seaTrial?.move === 'intro' ? [introWaterContact] : [], [seaTrial?.move])
  useFrame(({ camera, clock }) => {
    const mesh = plaque.current
    if (!mesh) return
    if (sea) {
      const t = reducedMotion ? 0 : clock.elapsedTime
      const age = seaTrial && !reducedMotion ? (performance.now() - seaTrial.at) / 1000 : -1
      let crest = -Infinity
      for (let col = -4; col <= 4; col++) for (let row = -1; row <= 1; row++) {
        crest = Math.max(crest, cardWaterHeight(col * .285, z + row * .2615, t, age, contacts))
      }
      mesh.position.y = crest + .035
    } else if (origin) {
      const view = camera.matrixWorld.elements
      const yaw = Math.atan2(view[8], view[10])
      mesh.position.set(origin[0] + Math.sin(yaw) * .88, origin[1] + .72, origin[2] + Math.cos(yaw) * .88)
      mesh.quaternion.copy(camera.quaternion)
    }
  })
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 768
    c.height = 176
    const t = new CanvasTexture(c)
    t.colorSpace = SRGBColorSpace
    t.anisotropy = 4
    return t
  }, [])
  useEffect(() => () => tex.dispose(), [tex])

  const resKey = resistances.join(',')
  const weakKey = weaknesses.join(',')
  useEffect(() => {
    paintBossFloorGauge(
      tex.image as HTMLCanvasElement,
      bossId,
      bossName,
      bossHp,
      bossMaxHp,
      resistances,
      weaknesses,
      chestMode,
    )
    tex.needsUpdate = true
  }, [tex, bossId, bossName, bossHp, bossMaxHp, resKey, weakKey, chestMode])

  return (
    <mesh ref={plaque} name="Raid boss health plaque" position={[0, spider ? caveFloorHeight(0, z) + .035 : shallow ? -.065 : .036, z]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={11}>
      <planeGeometry args={origin || shallow ? [2.28, .523] : [2.55, .59]} />
      <meshBasicMaterial map={tex} transparent alphaTest={.05} depthWrite toneMapped={false} />
    </mesh>
  )
}
