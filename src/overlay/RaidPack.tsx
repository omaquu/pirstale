import { useTexture } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Color, Group } from 'three'
import { artPath, elements, type PackReveal } from '../cards/card'
import { collection, rarity } from '../cards/equipment.mjs'
import { drawTexture } from './textures'

function RareCard({ id, index, count }: { id: string; index: number; count: number }) {
  const item = collection.find((entry) => entry.id === id)!
  const art = useTexture(`${artPath}/collectibles/${item.image}.png`)
  const face = useMemo(() => drawTexture(300, 420, (ctx) => {
    const grade = rarity(id)
    const accent = grade === 'unique' ? '#9aebff' : '#f9d991'
    ctx.fillStyle = '#281733'
    ctx.fillRect(0, 0, 300, 420)
    ctx.strokeStyle = accent
    ctx.lineWidth = 9
    ctx.strokeRect(8, 8, 284, 404)
    ctx.fillStyle = elements[item.element].color
    ctx.globalAlpha = 0.23
    ctx.fillRect(25, 82, 250, 234)
    ctx.globalAlpha = 1
    ctx.textAlign = 'center'
    ctx.fillStyle = accent
    ctx.font = 'bold 25px Georgia, serif'
    ctx.fillText(item.label, 150, 57, 245)
    ctx.font = 'bold 19px sans-serif'
    ctx.fillText(grade === 'unique' ? 'UNIIKKI' : 'LEGENDAARINEN', 150, 366)
  }), [id, item])
  useEffect(() => () => face.dispose(), [face])
  const image = art.image as HTMLImageElement
  const ratio = image.width / image.height
  return <group position={[(index - (count - 1) / 2) * 1.24, 0.16, 0.03]} rotation-x={-0.18}>
    <mesh><boxGeometry args={[1.1, 1.54, 0.045]} /><meshStandardMaterial color="#dcae62" metalness={0.65} /></mesh>
    <mesh position-z={0.025}><planeGeometry args={[1.1, 1.54]} /><meshBasicMaterial map={face} toneMapped={false} /></mesh>
    <mesh position={[0, 0.035, 0.03]}><planeGeometry args={[Math.min(0.82, ratio * 0.78), Math.min(0.78, 0.82 / ratio)]} />
      <meshBasicMaterial map={art} transparent depthWrite={false} toneMapped={false} /></mesh>
  </group>
}

function CharacterPrize({opening}:{opening:PackReveal}){
  const ext = opening.character === 'Lilith' ? '.png' : '.webp'
  const portrait=useTexture(artPath+'/portrait-'+opening.character!.toLowerCase()+ext)
  const face=useMemo(()=>drawTexture(300,420,ctx=>{
    const tint=opening.characterTier==='Unique'?'#9aeadd':'#eec37a'
    ctx.fillStyle='#231c31';ctx.fillRect(0,0,300,420)
    ctx.strokeStyle=tint;ctx.lineWidth=7;ctx.strokeRect(7,7,286,406)
    ctx.drawImage(portrait.image as CanvasImageSource,-35,-42,370,415)
    ctx.fillStyle='#211c28';ctx.fillRect(14,329,272,73)
    ctx.textAlign='center';ctx.fillStyle=tint;ctx.font='bold 30px Georgia';ctx.fillText(opening.character!,150,360)
    ctx.font='18px sans-serif';ctx.fillText(opening.characterTier!,150,390)
  }),[opening,portrait])
  useEffect(()=>()=>face.dispose(),[face])
  return <mesh position-z={.07}><planeGeometry args={[1.18,1.66]}/><meshBasicMaterial map={face} toneMapped={false}/></mesh>
}

export function RaidPack({ opening, reducedMotion }: { opening: PackReveal; reducedMotion: boolean }) {
  const start = useRef(performance.now())
  const wrap = useRef<Group>(null)
  const burst = useRef<Group>(null)
  const prizes = useRef<Group>(null)
  const glow = useMemo(() => new Color(opening.rare.length ? '#ffc155' : '#bc83ff').multiplyScalar(3), [opening])

  useFrame(() => {
    if (!wrap.current || !burst.current || !prizes.current) return
    const elapsed = (performance.now() - start.current) / 1000
    const crack = reducedMotion ? 0.3 : 0.85
    wrap.current.visible = elapsed < crack
    const rise = reducedMotion ? 1 : Math.min(1, elapsed / crack)
    wrap.current.rotation.y = reducedMotion ? 0 : elapsed * 10
    wrap.current.scale.setScalar(0.5 + rise * 0.65)
    wrap.current.position.y = -0.55 + rise * 0.65
    burst.current.visible = elapsed >= crack && elapsed < crack + 0.78
    burst.current.scale.setScalar(reducedMotion ? 1 : Math.max(0.1, (elapsed - crack) * 2.4))
    prizes.current.visible = elapsed >= crack
  })

  return <group position={[0.07, 2.47, 2]}>
    <group ref={wrap}>
      <mesh rotation-x={-0.14}>
        <boxGeometry args={[0.83, 1.13, 0.13]} />
        <meshStandardMaterial color="#9b69af" emissive="#471d56" emissiveIntensity={1.4} metalness={0.47} roughness={0.34} />
      </mesh>
      {[-0.51, 0.51].map((y) => <mesh position={[0, y, 0]} key={y}>
        <boxGeometry args={[0.87, 0.12, 0.15]} /><meshBasicMaterial color="#edc492" />
      </mesh>)}
      <mesh position-z={0.078}><octahedronGeometry args={[0.19]} /><meshBasicMaterial color={glow} toneMapped={false} /></mesh>
    </group>
    <group ref={burst} visible={false}>
      <mesh><torusGeometry args={[0.75, 0.025, 12, 64]} /><meshBasicMaterial color={glow} toneMapped={false} /></mesh>
      {Array.from({ length: 10 }, (_, index) => {
        const angle = index * Math.PI / 5
        return <mesh key={index} position={[Math.cos(angle) * 1.02, Math.sin(angle) * 0.88, 0.05]}>
          <octahedronGeometry args={[0.068]} /><meshBasicMaterial color={glow} toneMapped={false} />
        </mesh>
      })}
    </group>
    <group ref={prizes} visible={false}>
      <Suspense fallback={null}>
        {opening.character && <CharacterPrize opening={opening}/>}
        {opening.rare.map((id, index) => <RareCard key={id} id={id} index={index} count={opening.rare.length} />)}
      </Suspense>
    </group>
  </group>
}
