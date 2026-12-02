import type { PracticeTable } from './card'

export const tableUrl = '/api/workshop/table'

export function subscribeTable(onState: (table: PracticeTable) => void, onConnection: (connected: boolean) => void) {
  const stream = new EventSource(tableUrl)
  let revision = -1
  let run = ''
  let active = true
  let streaming = false
  function receive(value: PracticeTable) {
    if (!active) return
    if (value?.version !== 6) {
      onConnection(false)
      return
    }
    onConnection(true)
    if (run !== value.run) {
      run = value.run
      revision = -1
    }
    if (value.revision <= revision) return
    revision = value.revision
    onState(value)
  }
  async function snapshot() {
    try {
      const response = await fetch(tableUrl + '?snapshot=1', { cache: 'no-store', signal: AbortSignal.timeout(2000) })
      if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
        if (!streaming) receive(await response.json())
      } else if (active && !streaming) {
        onConnection(false)
      }
    } catch {
      if (active && !streaming) onConnection(false)
    }
  }
  stream.onmessage = ({ data }) => {
    try {
      const value = JSON.parse(data)
      streaming = value?.version === 6
      receive(value)
    } catch {
      onConnection(false)
    }
  }
  stream.onerror = () => { streaming = false }
  void snapshot()
  const poll = window.setInterval(() => { if (!streaming) void snapshot() }, 1000)
  return () => {
    active = false
    stream.close()
    clearInterval(poll)
  }
}
