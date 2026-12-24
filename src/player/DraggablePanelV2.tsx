import { useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import {
  MAX_PANEL_SCALE,
  MIN_PANEL_SCALE,
  setPanelOffset,
  setPanelScale,
  useUiSettings,
  type V2PanelId,
} from './uiSettings'

export function DraggablePanelV2({
  id,
  label,
  className = '',
  editMode = false,
  baseTransform = '',
  origin = 'center center',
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
  children: ReactNode
}) {
  const settings = useUiSettings()
  const saved = settings.panelOffsets[id] ?? { x: 0, y: 0 }
  const savedScale = settings.panelScales[id] ?? 1
  const [live, setLive] = useState<{ x: number; y: number } | null>(null)
  const [liveScale, setLiveScale] = useState<number | null>(null)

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
    startX: number
    startY: number
    baseScale: number
    baseDiag: number
    curScale: number
    dirX: number
    dirY: number
  } | null>(null)

  const boxRef = useRef<HTMLDivElement>(null)

  const current = live ?? saved
  const scale = liveScale ?? savedScale
  const hasOffset = current.x !== 0 || current.y !== 0
  const hasScale = Math.abs(scale - 1) > 0.005
  const hasCustom = hasOffset || hasScale

  function beginDrag(e: PointerEvent<HTMLElement>) {
    if (e.button !== 0) return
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
    setLive({ x: saved.x, y: saved.y })
  }

  function moveDrag(e: PointerEvent<HTMLElement>) {
    const d = dragRef.current
    if (!d || d.pointerId !== e.pointerId) return
    const nextX = d.originX + (e.clientX - d.startX)
    const nextY = d.originY + (e.clientY - d.startY)
    d.curX = nextX
    d.curY = nextY
    setLive({ x: nextX, y: nextY })
  }

  function endDrag(e: PointerEvent<HTMLElement>) {
    const d = dragRef.current
    if (!d || d.pointerId !== e.pointerId) return
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    dragRef.current = null
    setLive(null)
    const el = boxRef.current
    let finalX = d.curX
    let finalY = d.curY
    if (el) {
      const rect = el.getBoundingClientRect()
      const vw = window.innerWidth
      const vh = window.innerHeight
      const pad = 44
      if (rect.right < pad) finalX += pad - rect.right
      if (rect.left > vw - pad) finalX -= rect.left - (vw - pad)
      if (rect.bottom < pad) finalY += pad - rect.bottom
      if (rect.top > vh - pad) finalY -= rect.top - (vh - pad)
    }
    setPanelOffset(id, { x: finalX, y: finalY })
  }

  function beginResize(e: PointerEvent<HTMLElement>) {
    if (e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    const rect = boxRef.current?.getBoundingClientRect()
    const baseDiag = Math.max(180, rect ? Math.hypot(rect.width / savedScale, rect.height / savedScale) : 320)
    // Grow outward according to anchor side (dragging right/down always increases for left/top anchors;
    // dragging left/up also works intuitively on right/bottom anchors via combined delta).
    const dirX = origin.includes('right') ? -1 : 1
    const dirY = origin.includes('bottom') ? -1 : 1
    resizeRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      baseScale: savedScale,
      baseDiag,
      curScale: savedScale,
      dirX,
      dirY,
    }
    setLiveScale(savedScale)
  }

  function moveResize(e: PointerEvent<HTMLElement>) {
    const r = resizeRef.current
    if (!r || r.pointerId !== e.pointerId) return
    const dx = (e.clientX - r.startX) * r.dirX
    const dy = (e.clientY - r.startY) * r.dirY
    const delta = (dx + dy) / r.baseDiag
    const next = Math.max(MIN_PANEL_SCALE, Math.min(MAX_PANEL_SCALE, r.baseScale + delta))
    r.curScale = next
    setLiveScale(next)
  }

  function endResize(e: PointerEvent<HTMLElement>) {
    const r = resizeRef.current
    if (!r || r.pointerId !== e.pointerId) return
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    resizeRef.current = null
    setLiveScale(null)
    setPanelScale(id, r.curScale)
  }

  function nudgeScale(delta: number, e: MouseEvent<HTMLElement>) {
    e.stopPropagation()
    setPanelScale(id, savedScale + delta)
  }

  function resetThis(e: PointerEvent<HTMLElement> | MouseEvent<HTMLElement>) {
    e.stopPropagation()
    setPanelOffset(id, { x: 0, y: 0 })
    setPanelScale(id, 1)
  }

  const transformParts = [
    baseTransform,
    hasOffset ? `translate3d(${Math.round(current.x)}px, ${Math.round(current.y)}px, 0)` : '',
    hasScale ? `scale(${scale.toFixed(3)})` : '',
  ].filter(Boolean)

  const style: CSSProperties | undefined = transformParts.length
    ? { transform: transformParts.join(' '), transformOrigin: origin }
    : { transformOrigin: origin }

  const resizeCornerClass =
    origin.includes('right') && origin.includes('bottom') ? 'is-tl'
      : origin.includes('right') ? 'is-bl'
        : origin.includes('bottom') ? 'is-tr'
          : 'is-br'

  return (
    <div
      ref={boxRef}
      className={`v2-draggable ${className} ${editMode ? 'is-edit-mode' : ''} ${live || liveScale !== null ? 'is-dragging' : ''}`}
      style={style}
      data-panel-id={id}
    >
      {/* Subtle always-available drag + scale bar on hover */}
      <div className="v2-drag-toolbar">
        <button
          type="button"
          className="v2-drag-handle"
          title={`Siirrä: ${label} (tuplaklikkaus palauttaa)`}
          aria-label={`Siirrä ${label}`}
          onPointerDown={beginDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onDoubleClick={resetThis}
        >
          ⋮⋮
        </button>
        <button
          type="button"
          className="v2-scale-step"
          title={`Pienennä: ${label}`}
          aria-label={`Pienennä ${label}`}
          disabled={scale <= MIN_PANEL_SCALE + 0.01}
          onClick={(e) => nudgeScale(-0.1, e)}
        >
          −
        </button>
        <button
          type="button"
          className="v2-scale-step"
          title={`Suurenna: ${label}`}
          aria-label={`Suurenna ${label}`}
          disabled={scale >= MAX_PANEL_SCALE - 0.01}
          onClick={(e) => nudgeScale(0.1, e)}
        >
          +
        </button>
        {hasCustom && (
          <button
            type="button"
            className="v2-scale-step"
            title="Palauta oletuspaikka ja koko (100%)"
            aria-label={`Palauta ${label}`}
            onClick={resetThis}
          >
            ↺
          </button>
        )}
      </div>

      {/* Corner resize handle (always available on hover & highlighted in edit mode) */}
      <button
        type="button"
        className={`v2-resize-handle ${resizeCornerClass}`}
        title={`Vedä muuttaaksesi kokoa: ${label} (${Math.round(scale * 100)}%)`}
        aria-label={`Muuta kokoa: ${label}`}
        onPointerDown={beginResize}
        onPointerMove={moveResize}
        onPointerUp={endResize}
        onPointerCancel={endResize}
        onDoubleClick={resetThis}
      >
        ⤢
      </button>

      {liveScale !== null && (
        <span className="v2-scale-live-badge">{Math.round(scale * 100)}%</span>
      )}

      {editMode && (
        <div
          className="v2-drag-shield"
          onPointerDown={beginDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onDoubleClick={resetThis}
          title={`Raahaa siirtääksesi: ${label} (tuplaklikkaus palauttaa)`}
        >
          <span className="v2-drag-label">✥ {label} · {Math.round(scale * 100)}%</span>
          <div className="v2-drag-shield-btns" onPointerDown={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="v2-drag-reset-one"
              disabled={scale <= MIN_PANEL_SCALE + 0.01}
              onClick={(e) => nudgeScale(-0.1, e)}
              title="Pienennä"
            >
              −
            </button>
            <button
              type="button"
              className="v2-drag-reset-one"
              disabled={scale >= MAX_PANEL_SCALE - 0.01}
              onClick={(e) => nudgeScale(0.1, e)}
              title="Suurenna"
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
