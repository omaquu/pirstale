import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import {
  MAX_PANEL_SCALE,
  MIN_PANEL_SCALE,
  setPanelOffset,
  setPanelScale,
  setPanelSize,
  useUiSettings,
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
  label,
  className = '',
  editMode = false,
  baseTransform = '',
  origin = 'center center',
  minWidth = 88,
  minHeight = 48,
  children,
}: {
  id: V2PanelId
  label: string
  className?: string
  editMode?: boolean
  /** Optional base CSS transform (e.g. 'translateX(-50%)') preserved alongside user drag offset & scale */
  baseTransform?: string
  /** Scale anchor point so panels grow naturally away from screen edges */
  origin?: string
  minWidth?: number
  minHeight?: number
  children: ReactNode
}) {
  const settings = useUiSettings()
  const vp = useViewport()
  const locked = settings.layoutLocked && !editMode
  const saved = settings.panelOffsets[id] ?? { x: 0, y: 0 }
  const savedScale = settings.panelScales[id] ?? 1
  const savedSize = settings.panelSizes[id]

  const [liveOffset, setLiveOffset] = useState<{ x: number; y: number } | null>(null)
  const [liveSize, setLiveSize] = useState<{ w?: number; h?: number } | null>(null)

  const dragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    originX: number
    originY: number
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

  // Automatic responsive scaling when the browser window shrinks or grows relative to base viewport
  const baseVp = settings.layoutBaseViewport ?? { w: 1440, h: 900 }
  const vpScaleX = vp.w / Math.max(640, baseVp.w)
  const vpScaleY = vp.h / Math.max(480, baseVp.h)
  const autoVpScale = vp.w <= 1024
    ? 1
    : Math.max(0.62, Math.min(1.25, Math.min(vpScaleX, vpScaleY)))

  const currentOffset = liveOffset ?? saved
  const scaledOffX = Math.round(currentOffset.x * (vp.w <= 1024 ? 1 : vpScaleX))
  const scaledOffY = Math.round(currentOffset.y * (vp.w <= 1024 ? 1 : vpScaleY))
  const activeSize = liveSize ?? savedSize
  const effectiveScale = Math.round(savedScale * autoVpScale * 1000) / 1000

  const hasOffset = scaledOffX !== 0 || scaledOffY !== 0
  const hasScale = Math.abs(effectiveScale - 1) > 0.005
  const hasSize = Boolean(activeSize && (activeSize.w !== undefined || activeSize.h !== undefined))
  const hasCustom = (saved.x !== 0 || saved.y !== 0) || Math.abs(savedScale - 1) > 0.005 || Boolean(savedSize)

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
      curX: saved.x,
      curY: saved.y,
    }
    setLiveOffset({ x: saved.x, y: saved.y })
  }

  function moveDrag(e: PointerEvent<HTMLElement>) {
    const d = dragRef.current
    if (!d || d.pointerId !== e.pointerId) return
    const nextX = d.originX + (e.clientX - d.startX) / (vp.w <= 1024 ? 1 : vpScaleX)
    const nextY = d.originY + (e.clientY - d.startY) / (vp.w <= 1024 ? 1 : vpScaleY)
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
    const el = boxRef.current
    let finalX = d.curX
    let finalY = d.curY
    if (el) {
      const rect = el.getBoundingClientRect()
      const pad = 44
      if (rect.right < pad) finalX += (pad - rect.right)
      if (rect.left > vp.w - pad) finalX -= (rect.left - (vp.w - pad))
      if (rect.bottom < pad) finalY += (pad - rect.bottom)
      if (rect.top > vp.h - pad) finalY -= (rect.top - (vp.h - pad))
    }
    setPanelOffset(id, { x: finalX, y: finalY })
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
    if (!r || r.pointerId !== e.pointerId) return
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

  function nudgeScale(delta: number, e: MouseEvent<HTMLElement>) {
    e.stopPropagation()
    setPanelScale(id, savedScale + delta)
  }

  function resetThis(e: PointerEvent<HTMLElement> | MouseEvent<HTMLElement>) {
    e.stopPropagation()
    setPanelOffset(id, { x: 0, y: 0 })
    setPanelScale(id, 1)
    setPanelSize(id, null)
  }

  const transformParts = [
    baseTransform,
    hasOffset ? `translate3d(${scaledOffX}px, ${scaledOffY}px, 0)` : '',
    hasScale ? `scale(${effectiveScale})` : '',
  ].filter(Boolean)

  const style: CSSProperties = {
    transformOrigin: origin,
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
      data-orientation={isVertical ? 'vertical' : 'horizontal'}
    >
      {/* Integrated top chrome bar inside the box — never overlaps box contents! Left = drag handle, Right = - / + / reset */}
      {!locked && (
        <div
          className="v2-box-chrome"
          onPointerDown={beginDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onDoubleClick={resetThis}
          title={`Siirrä: ${label} (tuplaklikkaus palauttaa)`}
        >
          <span className="v2-box-chrome-left">
            <span className="v2-drag-grip" aria-hidden="true">⋮⋮</span>
            <span className="v2-box-chrome-title">{label}</span>
          </span>
          <span className="v2-box-chrome-right" onPointerDown={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="v2-scale-step"
              title={`Pienennä: ${label}`}
              aria-label={`Pienennä ${label}`}
              disabled={savedScale <= MIN_PANEL_SCALE + 0.01}
              onClick={(e) => nudgeScale(-0.1, e)}
            >
              −
            </button>
            <button
              type="button"
              className="v2-scale-step"
              title={`Suurenna: ${label}`}
              aria-label={`Suurenna ${label}`}
              disabled={savedScale >= MAX_PANEL_SCALE - 0.01}
              onClick={(e) => nudgeScale(0.1, e)}
            >
              +
            </button>
            {hasCustom && (
              <button
                type="button"
                className="v2-scale-step"
                title="Palauta oletuspaikka ja koko"
                aria-label={`Palauta ${label}`}
                onClick={resetThis}
              >
                ↺
              </button>
            )}
          </span>
        </div>
      )}

      {/* Windows-style 8-direction border & corner resize handles tightly hugging the box */}
      {!locked && edges.map((edge) => (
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

      {isResizingNow && (
        <span className="v2-scale-live-badge">
          {activeSize?.w ? `${Math.round(activeSize.w)}px` : 'auto'} × {activeSize?.h ? `${Math.round(activeSize.h)}px` : 'auto'}
          {isVertical ? ' · Pysty' : ''}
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
          title={`Raahaa siirtääksesi: ${label} · Vedä reunoista muuttaaksesi kokoa`}
        >
          <span className="v2-drag-label">
            ✥ {label} · {Math.round(savedScale * 100)}%
          </span>
          <div className="v2-drag-shield-btns" onPointerDown={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="v2-drag-reset-one"
              disabled={savedScale <= MIN_PANEL_SCALE + 0.01}
              onClick={(e) => nudgeScale(-0.1, e)}
              title="Pienennä skaalaa"
            >
              −
            </button>
            <button
              type="button"
              className="v2-drag-reset-one"
              disabled={savedScale >= MAX_PANEL_SCALE - 0.01}
              onClick={(e) => nudgeScale(0.1, e)}
              title="Suurenna skaalaa"
            >
              +
            </button>
            {hasCustom && (
              <button
                type="button"
                className="v2-drag-reset-one"
                onClick={resetThis}
                title="Palauta oletuspaikka ja koko"
              >
                ↺
              </button>
            )}
          </div>
        </div>
      )}

      {children}
    </div>
  )
}
