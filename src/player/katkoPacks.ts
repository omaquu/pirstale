import { useCallback, useEffect, useRef, useState } from 'react'
import { isBrowserLocalTable, workshopFetch } from '../cards/practice'
import { katkoPack, katkoPackKinds, type KatkoPackKind } from '../viewer/PackKatko43'
import { playerSession } from './account'

type Wallet = {
  ownedUnits?: number[]
  freeUnits?: number[]
  gold: number
  packs: Record<KatkoPackKind, number>
  packOffer: { priceCents: number; left: number; resetsAt: number }
  picks?: number[]
}

type Command = 'packShop' | 'openPack'

async function request(op: 'account' | Command, args: object): Promise<Wallet> {
  const res = await workshopFetch('?katko43=1', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ op, args }), signal: AbortSignal.timeout(12000),
  })
  if (!res.ok) throw Object.assign(new Error('Kätkö ei vastannut.'), { status: res.status })
  const data: Wallet = await res.json()
  const offer = data?.packOffer
  if (!offer || !Number.isFinite(data.gold) || !Number.isFinite(offer.resetsAt) ||
    ![offer.priceCents, offer.left, ...katkoPackKinds.map(kind => data.packs?.[kind])]
      .every(n => Number.isSafeInteger(n) && n >= 0)) throw new Error('Pakkasaldo puuttuu.')
  return data
}

export function ownedKatkoPacks(wallet: Wallet | null) {
  return katkoPackKinds.flatMap(kind => {
    const count = wallet?.packs[kind] ?? 0
    return count ? [{ ...katkoPack(kind), count }] : []
  })
}

/** The main inventory never owns these balances. Account is also the feature gate. */
export function useKatkoPacks() {
  const owner = playerSession()?.profileId
  const [account, setAccount] = useState<Wallet | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const revision = useRef(0)
  const writing = useRef(false)
  const retry = useRef<{ op: Command; kind: KatkoPackKind; action: string } | null>(null)
  const refresh = useCallback(async () => {
    if (writing.current || isBrowserLocalTable()) return
    const version = ++revision.current
    const next = await request('account', {}).catch(() => null)
    if (version === revision.current) setAccount(next)
  }, [])

  useEffect(() => {
    setAccount(null)
    setNotice('')
    retry.current = null
    void refresh()
    const wake = () => { if (!document.hidden) void refresh() }
    window.addEventListener('online', wake)
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('pirstale:inventory', wake)
    return () => {
      revision.current++
      window.removeEventListener('online', wake)
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('pirstale:inventory', wake)
    }
  }, [owner, refresh])

  const resetsAt = account?.packOffer.resetsAt
  useEffect(() => {
    if (!resetsAt) return
    const timer = window.setTimeout(() => { setNotice(''); void refresh() }, Math.max(1000, resetsAt - Date.now() + 250))
    return () => clearTimeout(timer)
  }, [resetsAt, refresh])

  async function submit(op: Command, kind: KatkoPackKind) {
    if (!account || writing.current) return null
    writing.current = true
    const version = ++revision.current
    setBusy(true)
    setNotice('')
    try {
      // Retry an ambiguous response with the same receipt, not a second debit.
      if (retry.current?.op !== op || retry.current.kind !== kind) retry.current = { op, kind, action: crypto.randomUUID() }
      const next = await request(op, { kind, action: retry.current.action })
      retry.current = null
      if (version === revision.current) {
        setAccount(next)
        if (op === 'packShop') setNotice(`${kind}-pakka lisättiin varastoosi.`)
      }
      window.dispatchEvent(new Event('pirstale:inventory'))
      return next
    } catch (error) {
      const status = (error as { status?: number }).status
      if (status && status < 500) retry.current = null
      setNotice(status === 409 ? 'Pakkasaldo tai päivän kiintiö muuttui.' : 'Tapahtumaa ei voitu vahvistaa. Tarkista varasto.')
      return null
    } finally {
      writing.current = false
      setBusy(false)
    }
  }
  return { account, busy, notice,
    async buy(kind: KatkoPackKind) { if (!await submit('packShop', kind)) await refresh() },
    async open(kind: KatkoPackKind) {
      const result = await submit('openPack', kind)
      if (!result?.picks) {
        await refresh()
        throw new Error('Kätkön kortteja ei voitu näyttää.')
      }
      return result.picks
    },
  }
}