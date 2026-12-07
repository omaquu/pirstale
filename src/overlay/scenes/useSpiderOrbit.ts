import { useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { MathUtils } from 'three'

export function useSpiderOrbit(enabled: boolean) {
  const canvas = useThree((state) => state.gl.domElement)
  const orbit = useRef({ yaw: 0, pitch: 0 })

  useEffect(() => {
    if (!enabled) return
    let press: { pointer: number; x: number; y: number; dragged: boolean } | undefined
    let suppressClick = false
    const previousCursor = canvas.style.cursor
    canvas.style.cursor = 'grab'

    function down(event: PointerEvent) {
      if (!event.isPrimary || event.button !== 0 || event.pointerType !== 'mouse') return
      press = { pointer: event.pointerId, x: event.clientX, y: event.clientY, dragged: false }
      suppressClick = false
    }

    function move(event: PointerEvent) {
      if (press?.pointer !== event.pointerId) return
      if (!(event.buttons & 1)) {
        up(event)
        return
      }
      const x = event.clientX - press.x
      const y = event.clientY - press.y
      if (!press.dragged) {
        if (x * x + y * y < 25) return
        press.dragged = true
        suppressClick = true
        canvas.setPointerCapture(event.pointerId)
        canvas.style.cursor = 'grabbing'
      }
      event.preventDefault()
      orbit.current.yaw -= x * .006
      orbit.current.pitch = MathUtils.clamp(orbit.current.pitch + y * .005, -.62, .82)
      press.x = event.clientX
      press.y = event.clientY
    }

    function up(event: PointerEvent) {
      if (press?.pointer !== event.pointerId) return
      press = undefined
      canvas.style.cursor = 'grab'
    }

    function click(event: MouseEvent) {
      if (!suppressClick || !event.detail) return
      suppressClick = false
      event.preventDefault()
      event.stopImmediatePropagation()
    }

    canvas.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    canvas.addEventListener('lostpointercapture', up)
    canvas.addEventListener('click', click, true)
    return () => {
      if (press && canvas.hasPointerCapture(press.pointer)) canvas.releasePointerCapture(press.pointer)
      canvas.style.cursor = previousCursor
      canvas.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      canvas.removeEventListener('lostpointercapture', up)
      canvas.removeEventListener('click', click, true)
      orbit.current = { yaw: 0, pitch: 0 }
    }
  }, [canvas, enabled])

  return orbit
}
