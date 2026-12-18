const listingPrefix = 'economy:listing:'
const receiptKey = (key, action) => `economy:receipt:${key}:${action}`

export function createEconomyLedger(read, write) {
  return {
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
    getPackListing(id) {
      return read().get(listingPrefix + id)
    },
    getEconomyReceipt(key, action) {
      return read().get(receiptKey(key, action))
    },
    commitEconomy({ profiles, listingToAdd, listingToRemove, receipt }) {
      const next = new Map(read())
      for (const [key, profile] of profiles) next.set(key, profile)
      if (listingToAdd) next.set(listingPrefix + listingToAdd.id, listingToAdd)
      if (listingToRemove) next.delete(listingPrefix + listingToRemove)
      next.set(receiptKey(receipt.key, receipt.action), receipt.result)
      write(next)
    },
  }
}
