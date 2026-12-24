import { useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { setPanelOffset, useUiSettings, type V2PanelId } from './uiSettings'

export function DraggablePanelV2({
  id,
  label,
  className = '',
  editMode = false,
  baseTransform = '',
  children,
}: {
  id: V2PanelId
  label: string
  className?: string
  editMode?: boolean
  /** Optional base CSS transform (e.g. 'translateX(-50%)') preserved alongside user drag offset */
  baseTransform?: string
  children: ReactNode
}) {
  const settings = useUiSettings()
  const saved = settings.panelOffsets[id] ?? { x: 0, y: 0 }
  const [live, setLive] = useState<{ x: number; y: number } | null>(null)
  const dragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    originX: number
    originY: number
    curX: number
    curY: number
  } | null>(null)
  const boxRef = useRef<HTMLDivElement>(null)

  const current = live ?? saved
  const hasOffset = current.x !== 0 || current.y !== 0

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
    // Keep panel reachable inside the viewport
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

  function resetThis(e: PointerEvent<HTMLElement> | MouseEvent<HTMLElement>) {
    e.stopPropagation()
    setPanelOffset(id, { x: 0, y: 0 })
  }

  const transformParts = [
    baseTransform,
    hasOffset ? `translate3d(${Math.round(current.x)}px, ${Math.round(current.y)}px, 0)` : '',
  ].filter(Boolean)

  return (
    <div
      ref={boxRef}
      className={`v2-draggable ${className} ${editMode ? 'is-edit-mode' : ''} ${live ? 'is-dragging' : ''}`}
      style={transformParts.length ? { transform: transformParts.join(' ') } : undefined}
      data-panel-id={id}
    >
      {/* Subtle always-available drag handle on hover; full-panel drag overlay when editMode is ON */}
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
          <span className="v2-drag-label">✥ {label}</span>
          {hasOffset && (
            <button
              type="button"
              className="v2-drag-reset-one"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={resetThis}
              title="Palauta oletuspaikkaan"
            >
              ↺
            </button>
          )}
        </div>
      )}

      {children}
    </div>
  )
}
