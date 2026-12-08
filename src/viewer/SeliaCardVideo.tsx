import { useState } from 'react'
import { artPath } from '../cards/card'

export function SeliaCardVideo() {
  const [open, setOpen] = useState(false)
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Selian korttivideo</summary>
      {open && <video aria-label="Selian korttivideo" controls playsInline preload="none"
        poster={`${artPath}/portrait-selia.webp`} style={{ display: 'block', maxWidth: '100%', width: '18rem' }}>
        <source src={`${artPath}/selia-card.webm`} type="video/webm" />
      </video>}
    </details>
  )
}
