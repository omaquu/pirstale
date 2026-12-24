const listingPrefix = 'economy:listing:'
const receiptKey = (key, action) => `economy:receipt:${key}:${action}`
const marketLogKey = 'economy:market_log'
const MAX_MARKET_LOG = 300
const playerChatKey = 'economy:player_chat'
const MAX_CHAT_MESSAGES = 180

export function createEconomyLedger(read, write) {
  return {
    listChatMessages() {
      const rows = read().get(playerChatKey)
      return Array.isArray(rows) ? rows : []
    },
    appendChatMessage(entry) {
      const next = new Map(read())
      const prev = Array.isArray(next.get(playerChatKey)) ? next.get(playerChatKey) : []
      const updated = [...prev, entry].slice(-MAX_CHAT_MESSAGES)
      next.set(playerChatKey, updated)
      write(next)
      return updated
    },
    listPackListings(owner, now = Date.now()) {
      const listings = [...read()]
        .filter(([id]) => id.startsWith(listingPrefix))
        .map(([, listing]) => listing).filter((row) => row.seller !== 'mirella')
        .sort((a, b) => b.createdAt - a.createdAt)
      return [...listings.filter((item) => item.seller === owner),
        ...listings.filter((item) => item.seller !== owner && (!item.expiresAt || item.expiresAt > now)).slice(0, 100)]
    },
    listMerchantCards() {
      return [...read()].filter(([id, row]) => id.startsWith(listingPrefix) && row.seller === 'mirella').map(([, row]) => row)
    },
    listExpiredAuctions(now = Date.now()) {
      return [...read()]
        .filter(([id]) => id.startsWith(listingPrefix))
        .map(([, row]) => row)
        .filter((row) => row.seller !== 'mirella' && row.mode === 'auction' && row.expiresAt && row.expiresAt <= now)
    },
    listMarketLog() {
      const rows = read().get(marketLogKey)
      return Array.isArray(rows) ? rows : []
    },
    getPackListing(id) {
      return read().get(listingPrefix + id)
    },
    getEconomyReceipt(key, action) {
      return read().get(receiptKey(key, action))
    },
    commitEconomy({ profiles, listingToAdd, listingToRemove, receipt, marketLogEntry }) {
      const next = new Map(read())
      for (const [key, profile] of profiles) next.set(key, profile)
      if (listingToAdd) next.set(listingPrefix + listingToAdd.id, listingToAdd)
      if (listingToRemove) next.delete(listingPrefix + listingToRemove)
      if (marketLogEntry) {
        const prev = Array.isArray(next.get(marketLogKey)) ? next.get(marketLogKey) : []
        next.set(marketLogKey, [marketLogEntry, ...prev].slice(0, MAX_MARKET_LOG))
      }
      next.set(receiptKey(receipt.key, receipt.action), receipt.result)
      write(next)
    },
  }
}
