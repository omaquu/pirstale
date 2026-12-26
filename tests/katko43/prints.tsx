import { createRoot } from 'react-dom/client'
import { StrictMode } from 'react'
import { KatkoPackCard, KatkoPackOpening } from '../../src/viewer/PackKatko43'
import cards from '../../src/viewer/PackKatkoCards.json'

const receipt = JSON.parse(sessionStorage.getItem('qa.pack.receipt') || 'null')
createRoot(document.getElementById('root')!).render(<StrictMode>
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6,1fr)', gap: 6 }}>
    {cards.map(card => <div key={card.id} style={{ aspectRatio: '512/720' }}><KatkoPackCard card={card} /></div>)}
  </div>
  {receipt && <KatkoPackOpening {...receipt} onClose={() => document.body.dataset.closed = 'yes'} />}
</StrictMode>)
