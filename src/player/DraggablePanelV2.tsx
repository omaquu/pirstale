import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode, type WheelEvent } from 'react'
import {
  DEFAULT_PANEL_SCALE,
  MAX_PANEL_SCALE,
  MIN_PANEL_SCALE,
  setPanelOffset,
  setPanelScale,
  setPanelSize,
  useUiSettings,
  type PanelOffset,
  type V2PanelId,
} from './uiSettings'

type ResizeEdge = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'

function useViewport() {
  const [vp, setVp] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  }))
  useEffect(() => {
    const onResize = () => setVp({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return vp
}

export function DraggablePanelV2({
  id,
  moveOnly,
  label,
  className = '',
  editMode = false,
  responsiveNav: responsive = false,
  baseTransform = '',
  origin: baseOrigin = 'center center',
  minWidth = 88,
  minHeight = 48,
  children,
}: {
  label: string
  className?: string
  editMode?: boolean
  /** Optional base CSS transform (e.g. 'translateX(-50%)') preserved alongside user drag offset & scale */
  baseTransform?: string
  /** A CSS-sized navigation dock participates in layout at its user-selected zoom. */
  responsiveNav?: boolean
  /** Scale anchor point so panels grow naturally away from screen edges */
  origin?: string
  minWidth?: number
  minHeight?: number
  children: ReactNode
} & (
  | { id: V2PanelId; moveOnly?: never }
  | { id?: never; moveOnly: { offset: PanelOffset; onMove: (offset: PanelOffset) => void } }
)) {
  const settings = useUiSettings()
  const chatPin = id === 'chat' && settings.panelOffsets.chat?.viewport
  const responsiveNav = responsive || !!chatPin
  const origin = chatPin ? 'top left' : baseOrigin
  const vp = useViewport()
  const locked = settings.layoutLocked && !editMode
  const showControls = editMode && !moveOnly
  const saved = moveOnly ? moveOnly.offset : settings.panelOffsets[id] ?? { x: 0, y: 0 }
  const savedScale = (id && settings.panelScales[id]) ?? DEFAULT_PANEL_SCALE
  const savedSize = id && settings.panelSizes[id]

  const [liveOffset, setLiveOffset] = useState<{ x: number; y: number } | null>(null)
  const [liveSize, setLiveSize] = useState<{ w?: number; h?: number } | null>(null)
  const [wheelBadge, setWheelBadge] = useState<string | null>(null)
  const wheelTimerRef = useRef<number | null>(null)

  useEffect(() => () => {
    if (wheelTimerRef.current !== null) window.clearTimeout(wheelTimerRef.current)
  }, [])

  const dragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    originX: number
    originY: number
    chatStart?: DOMRect
    curX: number
    curY: number
  } | null>(null)

  const resizeRef = useRef<{
    pointerId: number
    edge: ResizeEdge
    startX: number
    startY: number
    startW: number
    startH: number
    startOffX: number
    startOffY: number
    curW?: number
    curH?: number
    curOffX: number
    curOffY: number
  } | null>(null)

  const boxRef = useRef<HTMLDivElement>(null)

  // Automatic responsive scaling when the browser window shrinks or grows relative to base viewport (1920x1080 default = 140% exact!)
  const baseVp = settings.layoutBaseViewport ?? { w: 1920, h: 1080 }
  const vpScaleX = vp.w / Math.max(640, baseVp.w)
  const vpScaleY = vp.h / Math.max(480, baseVp.h)
  const autoVpScale = vp.w <= 1024
    ? 0.72
    : Math.max(0.62, Math.min(1.06, Math.min(vpScaleX, vpScaleY)))

  const currentOffset = liveOffset ?? saved
  const scaledOffX = Math.round(currentOffset.x)
  const scaledOffY = Math.round(currentOffset.y)
  const activeSize = liveSize ?? savedSize
  const effectiveScale = responsiveNav ? savedScale / DEFAULT_PANEL_SCALE : Math.round(savedScale * autoVpScale * 1000) / 1000
  const zoom = responsiveNav ? effectiveScale : 1

  const hasOffset = scaledOffX !== 0 || scaledOffY !== 0
  const hasScale = Math.abs(effectiveScale - 1) > 0.005
  const hasSize = Boolean(activeSize && (activeSize.w !== undefined || activeSize.h !== undefined))

  // Detect vertical orientation when user drags box tall/narrow (especially for nav menu!)
  const isVertical = Boolean(
    activeSize?.w !== undefined
    && (activeSize.w < 260 || (activeSize.h !== undefined && activeSize.h > activeSize.w * 1.05)),
  )

  function beginDrag(e: PointerEvent<HTMLElement>) {
    if (locked || e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: saved.x,
      originY: saved.y,
      chatStart: id === 'chat' ? boxRef.current?.getBoundingClientRect() : undefined,
      curX: saved.x,
      curY: saved.y,
    }
    setLiveOffset({ x: saved.x, y: saved.y })
  }

  function moveDrag(e: PointerEvent<HTMLElement>) {
    const d = dragRef.current
    if (!d || d.pointerId !== e.pointerId) return
    const nextX = d.originX + (e.clientX - d.startX)
    const nextY = d.originY + (e.clientY - d.startY)
    d.curX = nextX
    d.curY = nextY
    setLiveOffset({ x: nextX, y: nextY })
  }

  function endDrag(e: PointerEvent<HTMLElement>) {
    const d = dragRef.current
    if (!d || d.pointerId !== e.pointerId) return
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    dragRef.current = null
    setLiveOffset(null)
    if (id === 'chat' && d.curX === d.originX && d.curY === d.originY) return
    const el = boxRef.current
    // Remember the actual visible corner, not a displacement from each room's
    // different bottom anchor. Capture the start before zoom/fit corrections.
    if (id === 'chat' && d.chatStart && (d.curX !== d.originX || d.curY !== d.originY)) {
      setPanelOffset('chat', {
        viewport: true,
        x: Math.max(5, Math.min(vp.w - d.chatStart.width - 5, d.chatStart.left + d.curX - d.originX)),
        y: Math.max(51, Math.min(vp.h - d.chatStart.height - 5, d.chatStart.top + d.curY - d.originY)),
      })
      return
    }
    let finalX = d.curX
    let finalY = d.curY
    if (el) {
      const rect = el.getBoundingClientRect()
      // A shared position may have been fitted to a smaller Kätkö viewport.
      // Commit the drag from its visible origin, not from an off-screen anchor.
      if (el.style.translate) {
        const [dx, dy] = el.style.translate.split(' ').map(parseFloat)
        if (d.curX !== d.originX) finalX += (dx || 0) * zoom
        if (d.curY !== d.originY || (id === 'chat' && d.curX !== d.originX)) finalY += (dy || 0) * zoom
      }
      const pad = 44
      if (rect.right < pad) finalX += (pad - rect.right)
      if (rect.left > vp.w - pad) finalX -= (rect.left - (vp.w - pad))
      if (rect.bottom < pad) finalY += (pad - rect.bottom)
      if (rect.top > vp.h - pad) finalY -= (rect.top - (vp.h - pad))
    }
    const offset = { x: finalX, y: finalY }
    if (moveOnly) moveOnly.onMove(offset)
    else setPanelOffset(id, offset)
  }

  function beginEdgeResize(edge: ResizeEdge, e: PointerEvent<HTMLElement>) {
    if (locked || e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    const el = boxRef.current
    const rect = el?.getBoundingClientRect()
    const scaleDiv = Math.max(0.35, effectiveScale)
    const startW = savedSize?.w ?? Math.round((rect?.width ?? 300) / scaleDiv)
    const startH = savedSize?.h ?? Math.round((rect?.height ?? 160) / scaleDiv)
    resizeRef.current = {
      pointerId: e.pointerId,
      edge,
      startX: e.clientX,
      startY: e.clientY,
      startW,
      startH,
      startOffX: saved.x,
      startOffY: saved.y,
      curW: savedSize?.w,
      curH: savedSize?.h,
      curOffX: saved.x,
      curOffY: saved.y,
    }
    setLiveSize({ w: savedSize?.w, h: savedSize?.h })
    setLiveOffset({ x: saved.x, y: saved.y })
  }

  function moveEdgeResize(e: PointerEvent<HTMLElement>) {
    const r = resizeRef.current
    if (!r || r.pointerId !== e.pointerId) return
    const scaleDiv = Math.max(0.35, effectiveScale)
    const dx = (e.clientX - r.startX) / scaleDiv
    const dy = (e.clientY - r.startY) / scaleDiv

    let nextW = r.curW
    let nextH = r.curH
    let nextOffX = r.startOffX
    let nextOffY = r.startOffY

    const maxW = Math.max(minWidth + 40, Math.round((vp.w - 28) / scaleDiv))
    const maxH = Math.max(minHeight + 40, Math.round((vp.h - 28) / scaleDiv))

    if (r.edge.includes('e')) {
      nextW = Math.max(minWidth, Math.min(maxW, Math.round(r.startW + dx)))
    } else if (r.edge.includes('w')) {
      const clampedW = Math.max(minWidth, Math.min(maxW, Math.round(r.startW - dx)))
      const appliedDx = r.startW - clampedW
      nextW = clampedW
      // Only shift X if anchored on left (right-anchored panels naturally grow leftward)
      if (!origin.includes('right')) nextOffX = r.startOffX + appliedDx * scaleDiv
    }

    if (r.edge.includes('s')) {
      nextH = Math.max(minHeight, Math.min(maxH, Math.round(r.startH + dy)))
    } else if (r.edge.includes('n')) {
      const clampedH = Math.max(minHeight, Math.min(maxH, Math.round(r.startH - dy)))
      const appliedDy = r.startH - clampedH
      nextH = clampedH
      if (!origin.includes('bottom')) nextOffY = r.startOffY + appliedDy * scaleDiv
    }

    r.curW = nextW
    r.curH = nextH
    r.curOffX = nextOffX
    r.curOffY = nextOffY
    setLiveSize({ w: nextW, h: nextH })
    setLiveOffset({ x: nextOffX, y: nextOffY })
  }

  function endEdgeResize(e: PointerEvent<HTMLElement>) {
    const r = resizeRef.current
    if (!id || !r || r.pointerId !== e.pointerId) return
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    resizeRef.current = null
    setLiveSize(null)
    setLiveOffset(null)
    setPanelSize(id, { w: r.curW, h: r.curH })
    if (r.curOffX !== r.startOffX || r.curOffY !== r.startOffY) {
      setPanelOffset(id, { x: r.curOffX, y: r.curOffY })
    }
  }

  function handleWheelZoom(e: WheelEvent<HTMLElement>) {
    if (!id || !editMode) return
    e.preventDefault()
    e.stopPropagation()
    const step = e.deltaY < 0 ? 0.05 : -0.05
    const next = Math.round(Math.max(MIN_PANEL_SCALE, Math.min(MAX_PANEL_SCALE, savedScale + step)) * 100) / 100
    setPanelScale(id, next)
    setWheelBadge(`${label} · ${Math.round(next * 100)}%`)
    if (wheelTimerRef.current !== null) window.clearTimeout(wheelTimerRef.current)
    wheelTimerRef.current = window.setTimeout(() => setWheelBadge(null), 950)
  }

  function resetThis(e: PointerEvent<HTMLElement> | MouseEvent<HTMLElement>) {
    e.stopPropagation()
    if (moveOnly) return moveOnly.onMove({ x: 0, y: 0 })
    setPanelOffset(id, { x: 0, y: 0 })
    setPanelScale(id, DEFAULT_PANEL_SCALE)
    setPanelSize(id, null)
  }

  const transformParts = [
    baseTransform,
    hasOffset ? `translate3d(${scaledOffX / zoom}px, ${scaledOffY / zoom}px, 0)` : '',
    hasScale && !responsiveNav ? `scale(${effectiveScale})` : '',
  ].filter(Boolean)

  const style: CSSProperties = {
    transformOrigin: origin,
    ...(responsiveNav ? { zoom, '--panel-zoom': zoom } : {}),
    ...(transformParts.length ? { transform: transformParts.join(' ') } : {}),
    ...(activeSize?.w !== undefined ? { width: `${activeSize.w}px`, minWidth: `${minWidth}px`, maxWidth: 'calc(100vw - 24px)' } : {}),
    ...(activeSize?.h !== undefined ? { height: `${activeSize.h}px`, minHeight: `${minHeight}px`, maxHeight: 'calc(100dvh - 24px)' } : {}),
  }

  const edges: ResizeEdge[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']
  const isResizingNow = liveSize !== null

  return (
    <div
      ref={boxRef}
      className={`v2-draggable ${className} ${editMode ? 'is-edit-mode' : ''} ${locked ? 'is-locked' : ''} ${liveOffset || isResizingNow ? 'is-dragging' : ''} ${hasSize ? 'has-custom-size' : ''}`}
      style={style}
      data-panel-id={id}
      data-chat-pin={chatPin ? '1' : undefined}
      data-orientation={isVertical ? 'vertical' : 'horizontal'}
      onWheel={handleWheelZoom}
    >
      {/* Windows-style 8-direction border & corner resize handles tightly hugging the box (only in ✥ edit mode) */}
      {showControls && edges.map((edge) => (
        <div
          key={edge}
          className={`v2-win-edge is-${edge}`}
          onPointerDown={(e) => beginEdgeResize(edge, e)}
          onPointerMove={moveEdgeResize}
          onPointerUp={endEdgeResize}
          onPointerCancel={endEdgeResize}
          onDoubleClick={resetThis}
          title={`Venytä reunasta muuttaaksesi kokoa ja muotoa: ${label}`}
        />
      ))}

      {(isResizingNow || wheelBadge) && (
        <span className="v2-scale-live-badge">
          {wheelBadge ?? (
            <>
              {activeSize?.w ? `${Math.round(activeSize.w)}px` : 'auto'} × {activeSize?.h ? `${Math.round(activeSize.h)}px` : 'auto'}
              {isVertical ? ' · Pysty' : ''}
            </>
          )}
        </span>
      )}

      {editMode && (
        <div
          className="v2-drag-shield"
          onPointerDown={beginDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onDoubleClick={resetThis}
          title={moveOnly ? `Raahaa: ${label} · Tuplaklikkaus palauttaa` : `Raahaa: ${label} · Rullaa hiirellä zoomataksesi (${Math.round(savedScale * 100)}%) · Tuplaklikkaus palauttaa`}
        />
      )}

      {children}
    </div>
  )
}