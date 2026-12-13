import { useLayoutEffect, useRef } from 'react'
import { fixedHero } from '../cards/usvavala.mjs'
import { attachEquipmentDepth } from './equipmentDepth'
import './seriesArt.css'

/** Retain the printed face if motion is reduced, the GPU is busy, or the map is missing. */
export function SeriesArt({name,src,drift=false}:{name:string;src:string;drift?:boolean}) {
  const image=useRef<HTMLImageElement>(null), canvas=useRef<HTMLCanvasElement>(null)
  const design=fixedHero(name)
  const depth=design && design.tier>=2 ? src.replace(/\/([^/]+)\.webp$/, '/depth/$1.png') : null
  useLayoutEffect(()=>{
    const img=image.current, layer=canvas.current
    const host=img?.closest<HTMLElement>('.card-stage,.mini-hero-full-btn,.raid-card25d')
    if(!host || !img || !layer || !depth) return
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)')
    const engine=attachEquipmentDepth(img,layer,depth)
    let raf=0
    const reset=()=>engine.reset()
    const move=(event:PointerEvent)=>{
      if(motion.matches) return
      const box=host.getBoundingClientRect()
      if(box.width && box.height) engine.move((event.clientX-box.left)*2/box.width-1,(event.clientY-box.top)*2/box.height-1)
    }
    const end=(event:PointerEvent)=>{if(event.pointerType==='touch')reset()}
    const animate=(t:number)=>{
      if(motion.matches) return
      engine.move(.56*Math.sin(t*.00095),.35*Math.cos(t*.00095))
      raf=requestAnimationFrame(animate)
    }
    const change=()=>{
      cancelAnimationFrame(raf)
      if(!motion.matches && drift) raf=requestAnimationFrame(animate)
      else reset()
    }
    change()
    motion.addEventListener('change',change)
    host.addEventListener('pointermove',move)
    host.addEventListener('pointerleave',reset)
    host.addEventListener('pointercancel',reset)
    host.addEventListener('pointerup',end)
    return ()=>{
      cancelAnimationFrame(raf); engine.dispose()
      motion.removeEventListener('change',change)
      host.removeEventListener('pointermove',move)
      host.removeEventListener('pointerleave',reset)
      host.removeEventListener('pointercancel',reset)
      host.removeEventListener('pointerup',end)
    }
  },[depth,drift,src])
  return <span className="series-paint" data-design={design?.id}>
    <img ref={image} alt={name} draggable={false} src={src}/>
    {depth && <canvas ref={canvas} hidden aria-hidden="true"/>}
  </span>
}
