import { useEffect, useRef } from 'react'
import * as THREE from 'three'

let audioCtx: AudioContext | null = null

/** Crisp papery page-turn swish + soft leather settle thump via Web Audio API. */
export function playBinderPageFlipSound() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    if (!audioCtx) audioCtx = new Ctx()
    if (audioCtx.state === 'suspended') void audioCtx.resume()

    const now = audioCtx.currentTime
    const dur = 0.42
    const sampleRate = audioCtx.sampleRate
    const length = Math.floor(sampleRate * dur)
    const buffer = audioCtx.createBuffer(1, length, sampleRate)
    const data = buffer.getChannelData(0)

    // Pink-ish noise for realistic heavy archival paper rustle
    let b0 = 0
    let b1 = 0
    let b2 = 0
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1
      b0 = 0.997 * b0 + white * 0.029
      b1 = 0.985 * b1 + white * 0.032
      b2 = 0.950 * b2 + white * 0.048
      data[i] = (b0 + b1 + b2 + white * 0.16) * 0.65
    }

    const noise = audioCtx.createBufferSource()
    noise.buffer = buffer

    // Bandpass filter sweeping up during page lift, then softening on settle
    const filter = audioCtx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.setValueAtTime(1.15, now)
    filter.frequency.setValueAtTime(750, now)
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.16)
    filter.frequency.exponentialRampToValueAtTime(620, now + dur)

    const gain = audioCtx.createGain()
    gain.gain.setValueAtTime(0.001, now)
    gain.gain.linearRampToValueAtTime(0.24, now + 0.09)
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.24)
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur)

    noise.connect(filter)
    filter.connect(gain)
    gain.connect(audioCtx.destination)
    noise.start(now)
    noise.stop(now + dur + 0.02)

    // Subtle soft leather/paper page landing thump at ~0.34s
    const thump = audioCtx.createOscillator()
    const thumpGain = audioCtx.createGain()
    thump.type = 'sine'
    thump.frequency.setValueAtTime(135, now + 0.31)
    thump.frequency.exponentialRampToValueAtTime(52, now + 0.42)
    thumpGain.gain.setValueAtTime(0.0001, now + 0.31)
    thumpGain.gain.linearRampToValueAtTime(0.09, now + 0.33)
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.43)
    thump.connect(thumpGain)
    thumpGain.connect(audioCtx.destination)
    thump.start(now + 0.31)
    thump.stop(now + 0.44)
  } catch {
    // Ignore audio errors when autoplay/audio context is restricted
  }
}

export function BinderPageFlip3D({
  flipKey,
  direction,
  textureUrl,
  onMidpoint,
  onComplete,
}: {
  flipKey: number
  direction: 'next' | 'prev'
  textureUrl: string
  onMidpoint: () => void
  onComplete: () => void
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const midRef = useRef(onMidpoint)
  const doneRef = useRef(onComplete)
  midRef.current = onMidpoint
  doneRef.current = onComplete

  useEffect(() => {
    if (flipKey <= 0) return
    const host = hostRef.current
    if (!host) return

    const width = Math.max(320, host.clientWidth)
    const height = Math.max(240, host.clientHeight)

    let renderer: THREE.WebGLRenderer | null = null
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' })
    } catch {
      midRef.current()
      doneRef.current()
      return
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height, false)
    renderer.domElement.className = 'v2-binder-flip-canvas'
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const aspect = width / height
    const camera = new THREE.PerspectiveCamera(34, aspect, 0.1, 60)
    const camZ = 6.2
    camera.position.set(0, -0.15, camZ)
    camera.lookAt(0, 0, 0)

    // Match visible viewport plane at z = 0
    const visibleH = 2 * Math.tan((camera.fov * Math.PI) / 360) * camZ
    const visibleW = visibleH * aspect
    const pageW = visibleW * 0.465
    const pageH = visibleH * 0.94

    // Warm candlelight + studio fill lighting
    const ambient = new THREE.AmbientLight(0xffebd0, 1.35)
    scene.add(ambient)

    const candleLight = new THREE.PointLight(0xffc978, 2.6, 18)
    candleLight.position.set(visibleW * 0.42, visibleH * 0.55, 3.6)
    scene.add(candleLight)

    const rimLight = new THREE.DirectionalLight(0xd9c2ff, 0.7)
    rimLight.position.set(-3, 2, 4)
    scene.add(rimLight)

    // Subdivided sheet with spine pinned at x = 0 (center brass rings)
    const segX = 32
    const segY = 14
    const geom = new THREE.PlaneGeometry(pageW, pageH, segX, segY)
    geom.translate(pageW / 2, 0, 0)

    const basePos = Float32Array.from(geom.attributes.position.array as Float32Array)

    // Composite 1024x1280 collector album page canvas: parchment + ring holes + 3x2 stitched card pockets!
    const sheetCanvas = document.createElement('canvas')
    sheetCanvas.width = 1024
    sheetCanvas.height = 1280
    const sctx = sheetCanvas.getContext('2d')!

    const paintBinderSheet = (img?: HTMLImageElement) => {
      const W = sheetCanvas.width
      const H = sheetCanvas.height
      if (img && img.naturalWidth > 0) {
        sctx.drawImage(img, 0, 0, W, H)
      } else {
        const bg = sctx.createLinearGradient(0, 0, W, H)
        bg.addColorStop(0, '#d8c8aa')
        bg.addColorStop(1, '#b8a27e')
        sctx.fillStyle = bg
        sctx.fillRect(0, 0, W, H)
      }
      // Warm archival tint + subtle crease shadow near the left spine rings
      const spineShade = sctx.createLinearGradient(0, 0, 120, 0)
      spineShade.addColorStop(0, 'rgba(18, 10, 6, 0.52)')
      spineShade.addColorStop(1, 'rgba(18, 10, 6, 0)')
      sctx.fillStyle = spineShade
      sctx.fillRect(0, 0, 120, H)

      // 3 brass-rimmed binder ring punch holes along the spine edge
      for (const frac of [0.22, 0.5, 0.78]) {
        const hy = H * frac
        sctx.beginPath()
        sctx.arc(38, hy, 18, 0, Math.PI * 2)
        sctx.fillStyle = 'rgba(20, 12, 8, 0.82)'
        sctx.fill()
        sctx.lineWidth = 5
        sctx.strokeStyle = 'rgba(218, 180, 106, 0.78)'
        sctx.stroke()
      }

      // 4x3 translucent stitched card-binder pocket sleeves with subtle plastic sheen
      const padL = 80
      const padR = 38
      const padT = 54
      const padB = 54
      const gapX = 20
      const gapY = 24
      const cellW = (W - padL - padR - gapX * 3) / 4
      const cellH = (H - padT - padB - gapY * 2) / 3
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 4; col++) {
          const x = padL + col * (cellW + gapX)
          const y = padT + row * (cellH + gapY)
          sctx.save()
          sctx.beginPath()
          sctx.roundRect(x, y, cellW, cellH, 12)
          sctx.fillStyle = 'rgba(18, 13, 22, 0.56)'
          sctx.fill()
          sctx.lineWidth = 2.5
          sctx.strokeStyle = 'rgba(230, 190, 114, 0.48)'
          sctx.stroke()

          // Top sleeve loading slit line
          sctx.beginPath()
          sctx.moveTo(x + 14, y + 10)
          sctx.lineTo(x + cellW - 14, y + 10)
          sctx.lineWidth = 2
          sctx.strokeStyle = 'rgba(255, 240, 206, 0.28)'
          sctx.stroke()

          // Inner embossed card silhouette + diagonal plastic sleeve glare
          sctx.beginPath()
          sctx.roundRect(x + 12, y + 24, cellW - 24, cellH - 58, 9)
          const cardGrad = sctx.createLinearGradient(x, y, x + cellW, y + cellH)
          cardGrad.addColorStop(0, 'rgba(62, 46, 86, 0.78)')
          cardGrad.addColorStop(0.5, 'rgba(28, 22, 44, 0.88)')
          cardGrad.addColorStop(1, 'rgba(48, 34, 68, 0.76)')
          sctx.fillStyle = cardGrad
          sctx.fill()
          sctx.lineWidth = 1.8
          sctx.strokeStyle = 'rgba(240, 204, 126, 0.42)'
          sctx.stroke()

          // Glossy plastic pocket diagonal reflection
          const sheen = sctx.createLinearGradient(x, y, x + cellW * 0.7, y + cellH * 0.5)
          sheen.addColorStop(0, 'rgba(255, 248, 228, 0.16)')
          sheen.addColorStop(0.5, 'rgba(255, 248, 228, 0.03)')
          sheen.addColorStop(1, 'rgba(255, 248, 228, 0)')
          sctx.fillStyle = sheen
          sctx.fillRect(x + 4, y + 4, cellW - 8, cellH - 8)
          sctx.restore()
        }
      }
    }

    paintBinderSheet()
    const parchmentTex = new THREE.CanvasTexture(sheetCanvas)
    parchmentTex.colorSpace = THREE.SRGBColorSpace
    parchmentTex.anisotropy = 4

    const pageImg = new Image()
    pageImg.crossOrigin = 'anonymous'
    pageImg.onload = () => {
      paintBinderSheet(pageImg)
      parchmentTex.needsUpdate = true
    }
    pageImg.src = textureUrl

    const mat = new THREE.MeshStandardMaterial({
      color: 0xf4ead6,
      map: parchmentTex,
      roughness: 0.72,
      metalness: 0.08,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.98,
    })

    const sheet = new THREE.Mesh(geom, mat)
    scene.add(sheet)

    // Soft dynamic shadow cast onto the underlying spread beneath the turning page
    const shadowGeom = new THREE.PlaneGeometry(pageW * 1.04, pageH * 0.98)
    shadowGeom.translate(pageW * 0.52, 0, -0.06)
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x090504,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    })
    const shadowMesh = new THREE.Mesh(shadowGeom, shadowMat)
    scene.add(shadowMesh)

    const durationMs = 640
    const startMs = performance.now()
    let midFired = false
    let rafId = 0

    const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)

    const renderFrame = (now: number) => {
      const raw = Math.min(1, (now - startMs) / durationMs)
      const eased = easeInOutCubic(raw)

      if (!midFired && raw >= 0.48) {
        midFired = true
        midRef.current()
      }

      // Forward flips right->left (0..PI), backward flips left->right (PI..0)
      const progress = direction === 'next' ? eased : 1 - eased
      const theta = progress * Math.PI
      const liftEnv = Math.sin(progress * Math.PI) // 0 at flat ends, 1 mid-air

      const pos = geom.attributes.position as THREE.BufferAttribute
      const arr = pos.array as Float32Array
      for (let i = 0; i < arr.length; i += 3) {
        const bx = basePos[i]     // 0 .. pageW
        const by = basePos[i + 1] // -pageH/2 .. pageH/2
        const u = bx / pageW      // 0 at spine, 1 at outer page edge
        const v = (by / pageH) + 0.5 // 0 bottom, 1 top

        // Subtle corner peel lag so bottom-outer corner leads the turn naturally
        const cornerLag = (1 - v) * 0.16 * liftEnv
        const localTheta = Math.max(0, Math.min(Math.PI, theta + cornerLag * (direction === 'next' ? 1 : -1) * u))

        // Parabolic arch curl across page width while airborne
        const curlBend = Math.sin(u * Math.PI) * 0.42 * liftEnv
        const radius = bx
        const nx = Math.cos(localTheta) * radius
        const nz = Math.sin(localTheta) * radius + curlBend * (0.45 + 0.55 * u)
        const ny = by + (1 - v) * 0.05 * u * liftEnv

        arr[i] = nx
        arr[i + 1] = ny
        arr[i + 2] = nz
      }
      pos.needsUpdate = true
      geom.computeVertexNormals()

      // Soft shadow sweeps across spine under the page
      shadowMesh.rotation.y = -theta * 0.12
      shadowMesh.position.x = (0.5 - progress) * pageW * 0.12
      shadowMat.opacity = liftEnv * 0.34

      // Fade cleanly in first 8% and last 12% so edges blend seamlessly into DOM pages
      const edgeFade = raw < 0.08 ? raw / 0.08 : raw > 0.88 ? (1 - raw) / 0.12 : 1
      mat.opacity = 0.96 * Math.max(0, Math.min(1, edgeFade))

      renderer!.render(scene, camera)

      if (raw < 1) {
        rafId = requestAnimationFrame(renderFrame)
      } else {
        doneRef.current()
      }
    }

    rafId = requestAnimationFrame(renderFrame)

    return () => {
      cancelAnimationFrame(rafId)
      geom.dispose()
      mat.dispose()
      parchmentTex.dispose()
      shadowGeom.dispose()
      shadowMat.dispose()
      renderer?.dispose()
      if (renderer?.domElement.parentNode === host) {
        host.removeChild(renderer.domElement)
      }
    }
  }, [flipKey, direction, textureUrl])

  if (flipKey <= 0) return null
  return <div ref={hostRef} className="v2-binder-flip-overlay" aria-hidden="true" />
}
