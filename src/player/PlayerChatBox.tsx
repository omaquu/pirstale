import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { isBrowserLocalTable, workshopFetch } from '../cards/practice'
import { isTwitchExtension } from '../cards/twitch'
import { playerSession } from './account'

export type ChatChannel = 'general' | 'guild' | 'party'

export type ChatMessage = {
  id: string
  channel: ChatChannel
  profile: string
  name: string
  color?: string
  text: string
  at: number
}

const CHANNELS: { id: ChatChannel; label: string }[] = [
  { id: 'general', label: 'Yleinen' },
  { id: 'guild', label: 'Kilta' },
  { id: 'party', label: 'Ryhmä' },
]

function formatTime(ts: number): string {
  try {
    const d = new Date(ts)
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  } catch {
    return ''
  }
}

export function PlayerChatBox({
  profileId,
  playerName,
  chatPosition,
  onFlipPosition,
  onOpenSettings,
  onClose,
}: {
  profileId: string
  playerName?: string
  chatPosition?: 'left' | 'right'
  onFlipPosition?: () => void
  onOpenSettings?: () => void
  onClose?: () => void
}) {
  const [channel, setChannel] = useState<ChatChannel>('general')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [seenCounts, setSeenCounts] = useState<Record<ChatChannel, number>>({ general: 0, guild: 0, party: 0 })
  const listRef = useRef<HTMLDivElement>(null)
  const stickToBottom = useRef(true)

  const session = playerSession()
  const canSend = Boolean(session || isTwitchExtension() || isBrowserLocalTable())

  useEffect(() => {
    let alive = true
    const load = async () => {
      if (document.visibilityState === 'hidden') return
      try {
        const res = await workshopFetch('?chat=1', { cache: 'no-store' })
        if (!res.ok || !alive) return
        const data = await res.json() as { messages?: ChatMessage[] }
        if (!alive || !Array.isArray(data?.messages)) return
        setMessages(data.messages)
      } catch {}
    }
    void load()
    const timer = window.setInterval(() => { void load() }, 3000)
    const onVis = () => { if (document.visibilityState === 'visible') void load() }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      alive = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  const visibleMessages = useMemo(
    () => messages.filter((m) => m.channel === channel),
    [messages, channel],
  )

  const countsByChannel = useMemo(() => {
    const counts: Record<ChatChannel, number> = { general: 0, guild: 0, party: 0 }
    for (const m of messages) {
      if (m.channel in counts) counts[m.channel]++
    }
    return counts
  }, [messages])

  useEffect(() => {
    setSeenCounts((prev) =>
      prev[channel] === countsByChannel[channel]
        ? prev
        : { ...prev, [channel]: countsByChannel[channel] },
    )
  }, [channel, countsByChannel])

  useEffect(() => {
    const el = listRef.current
    if (!el || !stickToBottom.current) return
    el.scrollTop = el.scrollHeight
  }, [visibleMessages.length, channel])

  function handleScroll() {
    const el = listRef.current
    if (!el) return
    stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 36
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const trimmed = text.trim()
    if (!trimmed || sending || !canSend) return
    setSending(true)
    setError('')
    try {
      const res = await workshopFetch('?chat=1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel,
          text: trimmed,
          profile: profileId,
          name: session?.name ?? playerName ?? 'Pelaaja',
        }),
      })
      const data = await res.json().catch(() => null) as { ok?: boolean; messages?: ChatMessage[]; error?: string } | null
      if (!res.ok) {
        setError(data?.error ?? (res.status === 429 ? 'Odota hetki ennen seuraavaa viestiä.' : 'Viestin lähetys epäonnistui.'))
        return
      }
      setText('')
      stickToBottom.current = true
      if (Array.isArray(data?.messages)) setMessages(data.messages)
    } catch {
      setError('Yhteysvirhe chattiin.')
    } finally {
      setSending(false)
    }
  }

  return (
    <aside className="v2-chat-box" aria-label="Pelaajachat">
      <header className="v2-chat-head">
        <div className="v2-chat-tabs" role="tablist" aria-label="Chat-kanavat">
          {CHANNELS.map((c) => {
            const unread = c.id !== channel && countsByChannel[c.id] > seenCounts[c.id]
            return (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={channel === c.id}
                className={`v2-chat-tab ${channel === c.id ? 'is-active' : ''}`}
                onClick={() => setChannel(c.id)}
              >
                {c.label}
                {unread && <i className="v2-chat-dot" aria-label="Uusia viestejä" />}
              </button>
            )
          })}
        </div>
        <div className="v2-chat-tools">
          {onFlipPosition && (
            <button
              type="button"
              className="v2-icon-btn"
              title={chatPosition === 'left' ? 'Siirrä chat oikealle' : 'Siirrä chat vasemmalle'}
              onClick={onFlipPosition}
            >
              {chatPosition === 'left' ? '⇥' : '⇤'}
            </button>
          )}
          {onOpenSettings && (
            <button type="button" className="v2-icon-btn" title="Chat- ja UI-asetukset" onClick={onOpenSettings}>⚙</button>
          )}
          {onClose && (
            <button type="button" className="v2-icon-btn" title="Piilota chat" onClick={onClose}>✕</button>
          )}
        </div>
      </header>

      <div className="v2-chat-messages" ref={listRef} onScroll={handleScroll}>
        {visibleMessages.length === 0 ? (
          <p className="v2-chat-empty">
            {channel === 'general'
              ? 'Yleinen chat on hiljainen. Aloita keskustelu!'
              : channel === 'guild'
                ? 'Kiltachatissa ei ole vielä viestejä.'
                : 'Ryhmächatissa ei ole vielä viestejä.'}
          </p>
        ) : (
          visibleMessages.map((msg) => (
            <div key={msg.id} className="v2-chat-line">
              <span className="v2-chat-author" style={{ color: msg.color || '#e8b85c' }}>
                {msg.name}:
              </span>{' '}
              <span className="v2-chat-text">{msg.text}</span>
              <time className="v2-chat-time">{formatTime(msg.at)}</time>
            </div>
          ))
        )}
      </div>

      {error && <div className="v2-chat-error" role="alert">{error}</div>}

      <form className="v2-chat-form" onSubmit={(e) => void handleSubmit(e)}>
        <input
          type="text"
          value={text}
          maxLength={240}
          disabled={!canSend || sending}
          placeholder={canSend ? 'Kirjoita viesti...' : 'Kirjaudu lähettääksesi viestejä'}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" disabled={!canSend || sending || !text.trim()} aria-label="Lähetä viesti">
          ➤
        </button>
      </form>
    </aside>
  )
}
