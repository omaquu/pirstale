import { existsSync } from 'node:fs'

// Only the HP705 release installer creates this file, outside the writable data directory.
// A service-level maintenance override always wins, including after a redeploy.
export function katkoRelease(setting, installed = existsSync(new URL('../../KATKO43_ENABLED', import.meta.url))) {
  if (setting === undefined) return installed ? '1' : '0'
  return setting === '1' ? '1' : '0'
}
