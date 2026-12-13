import { packArt } from '../cards/artUrls'
import { useEffect, useRef, useState } from 'react'
import { PackRewardCards, type PackModalData } from './PackRewardCards'

export type { PackModalData }

export function PackOpeningModal({ packId, name, onCut, onClose, onCollect, collectLabel = 'Kerää korttivarastoon' }: {
  packId: string; name: string; onCut: () => Promise<PackModalData | null>; onClose: () => void;
  onCollect: (pack: PackModalData) => void; collectLabel?: string
}) {
  const [cutting, setCutting] = useState(false)
  const [pack, setPack] = useState<PackModalData | null>(null)
  const [failed, setFailed] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const collect = useRef<HTMLButtonElement>(null)
  const cut = useRef<HTMLButtonElement>(null)
  const opening = useRef(false)
  const cutStart = useRef<number | null>(null)
  const mounted = useRef(false)
  const cover = packArt(packId)

  useEffect(() => {
    const node = dialog.current
    mounted.current = true
    node?.showModal()
    return () => {
      mounted.current = false
      node?.close()
    }
  }, [])

  useEffect(() => {
    if (pack) collect.current?.focus()
    else if (!cutting) cut.current?.focus()
  }, [pack, cutting])

  async function cutPack() {
    if (opening.current || pack) return
    opening.current = true
    setFailed(false)
    setCutting(true)
    const delay = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 780
    const [reward] = await Promise.all([
      onCut().catch(() => null),
      new Promise<void>((resolve) => window.setTimeout(resolve, delay)),
    ])
    if (!mounted.current) return
    setPack(reward)
    setFailed(!reward)
    setCutting(false)
    opening.current = false
  }

  return (
    <dialog ref={dialog} className="pack-modal-backdrop pack-dialog" aria-label={name}
      onCancel={(event) => {
        event.preventDefault()
        if (!opening.current) pack ? onCollect(pack) : onClose()
      }}>
      <div className="pack-modal-inner">
        {!pack && <div className="booster-stage">
          <h2>{name}</h2>
          <div className="pack-cut-wrapper" data-cutting={cutting}>
            <button type="button" className="pack-cut-cover" ref={cut} onClick={() => void cutPack()} disabled={cutting} aria-label="Leikkaa pakka auki"
              onPointerDown={(event) => {
                const bounds = event.currentTarget.getBoundingClientRect()
                if (event.isPrimary && event.clientY <= bounds.top + bounds.height * .25) cutStart.current = event.clientX
              }}
              onPointerMove={(event) => {
                if (cutStart.current === null || Math.abs(event.clientX - cutStart.current) < event.currentTarget.clientWidth * .17) return
                cutStart.current = null
                void cutPack()
              }}
              onPointerUp={() => { cutStart.current = null }}
              onPointerCancel={() => { cutStart.current = null }}
              onPointerLeave={() => { cutStart.current = null }}>
              <img src={cover} className="pack-cut-cap" alt="" draggable={false} />
              <img src={cover} className="pack-cut-body" alt="" draggable={false} />
              <span className="pack-cut-guide" aria-hidden="true" />
              <span className="pack-cut-scissors" aria-hidden="true">✂</span>
            </button>
          </div>
          <p role="status" className="booster-prompt">{cutting ? 'Leikataan pakkaa…' : failed ? 'Avaus keskeytyi. Yritä uudelleen.' : 'Leikkaa painamalla pakkaa tai pyyhkäisemällä sen yläreunaa.'}</p>
          <button type="button" className="pack-dialog-close" disabled={cutting} onClick={onClose}>Sulje</button>
        </div>}

        {pack && (
          <div className="pack-reveal-stage">
            <h2 className="pack-reveal-title">
              Pakasta löytyi {pack.heroes.length + pack.items.length} korttia
            </h2>
            <PackRewardCards {...pack} />
            <button type="button" ref={collect} className="pack-collect-btn" onClick={() => onCollect(pack)}>
              {collectLabel}
            </button>
          </div>
        )}
      </div>
    </dialog>
  )
}
