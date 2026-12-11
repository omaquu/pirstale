// Test table preview of the auction house: the splat hall and the auction emperor, tuned with the same
// Dev settings as the Casino in the auction house's own render profile, and saved for every player
// together with the Casino's settings.
import { useState } from 'react'
import { DevRenderPanel, DevSection } from '../../overlay/DevRenderPanel'
import { RoomStage } from '../RoomStage'
import { saveCasinoForPlayers } from '../casino/CasinoHallPreview'
import { useCasinoHallSettings } from '../casino/casinoHallSettings'
import '../rooms.css'
import '../casino/casino-preview.css'

type HallRoom = 'lobby' | 'market' | 'inventory' | 'shop'
const rooms: [HallRoom, string][] = [['lobby', 'Aula'], ['market', 'Huutokauppa'], ['inventory', 'Varasto'], ['shop', 'Kauppa']]
const views: Record<HallRoom, [string, string][]> = {
  lobby: [['hall', 'Sali'], ['battle', 'Taistelu'], ['duels', 'Kaksintaistelu'], ['inventory', 'Varasto'], ['wiki', 'Peliwiki'], ['slots', 'Kasino'], ['market', 'Huutokauppa'], ['shop', 'Kauppa']],
  market: [['browse', 'Sali'], ['inspect', 'Vitriini'], ['sell', 'Myynti'], ['own', 'Omat']],
  inventory: [['heroes', 'Hahmot'], ['gear', 'Varusteet'], ['packs', 'Pakat']],
  shop: [['counter', 'Tiski']],
}

function AuctionDevSection() {
  const casino = useCasinoHallSettings()
  const [open, setOpen] = useState(true)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const save = async () => {
    setBusy(true)
    setNotice('')
    setNotice(await saveCasinoForPlayers(casino.style, casino.dealer))
    setBusy(false)
  }
  return <DevSection title="Huutokauppa, varasto & kauppa" open={open} onToggle={() => setOpen(value => !value)}>
    <p className="casino-dev-note">Jokaisella salilla on omat säätönsä. Sali käyttää Pöytä-säätöjä, huutokauppakeisari Diileri-säätöjä.</p>
    <button type="button" className="dev-save-btn" disabled={busy} onClick={() => void save()}>
      {busy ? 'Tallennetaan…' : 'Tallenna salit ja kasino kaikille pelaajille'}
    </button>
    {notice && <p className="casino-dev-note" role="status">{notice}</p>}
  </DevSection>
}

export default function AuctionHallPreview({ onClose }: { onClose: () => void }) {
  const [room, setRoom] = useState<HallRoom>(() => new URLSearchParams(location.search).get('hall') === 'lobby' ? 'lobby' : 'market')
  const [shot, setShot] = useState(() => views[room === 'lobby' ? 'lobby' : 'market'][0][0])
  return <div className="casino-preview">
    <div className="casino-preview-stage">
      <RoomStage key={room} room={room} shot={shot} />
    </div>
    <DevRenderPanel arena initialOpen casino={<AuctionDevSection />} />
    <aside className="casino-preview-panel">
      <header>
        <span>Salit · esikatselu</span>
        <button type="button" onClick={onClose}>Sulje</button>
      </header>
      <div className="casino-preview-body">
        <div className="casino-preview-row">
          {rooms.map(([id, label]) => <button key={id} type="button" aria-pressed={room === id} onClick={() => { setRoom(id); setShot(views[id][0][0]) }}>{label}</button>)}
        </div>
        <div className="casino-preview-row">
          {views[room].map(([id, label]) => <button key={id} type="button" aria-pressed={shot === id} onClick={() => setShot(id)}>{label}</button>)}
        </div>
      </div>
    </aside>
  </div>
}
