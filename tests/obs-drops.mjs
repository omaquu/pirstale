// Local production alert payloads, with no external chat or player account.
import { DatabaseSync } from 'node:sqlite'
import { readdirSync, readFileSync } from 'node:fs'
import { createViewerChests } from '../server/viewer-chests.mjs'
import { createDrops } from '../server/hourly-drop.mjs'
import { twitchIdToUuid as profileId } from '../worker/workshop-api.ts'
import assert from 'node:assert/strict'
const db = new DatabaseSync(':memory:')
try {
  const dir = new URL('../migrations/', import.meta.url)
  for (const file of readdirSync(dir).sort()) db.exec(readFileSync(new URL(file, dir), 'utf8'))
  const player = {id:'101', name:'Aava', provider:'twitch'}
  const chat = {isLive:async()=>true, roster:async()=>[player], send:async()=>{}}
  let now = 36000000
  const options = {db, clock:()=>now, pick:()=>0, chat, profileId, provider:'twitch'}
  const chests = createViewerChests(options), drops = createDrops(options)
  const sample = () => ({ ...drops.publicState(), chestAlert:chests.publicAlert() })
  const idle = sample()
  await chests.triggerRandomChest()
  const found = sample()
  assert.equal(found.chestAlert.kind, 'found')
  now = found.chestAlert.endsAt + 1
  await chests.handleMessage({...player, text:'!open'})
  const opened = sample()
  assert.equal(opened.chestAlert.kind, 'opened')
  now = opened.chestAlert.endsAt + 1
  await drops.triggerNow()
  const pack = sample()
  assert.equal(pack.drop.packKind, 'usvavala')
  assert.ok(await drops.claim({...player, at:now, messageId:'test1'}))
  const roll = sample()
  now = roll.drop.endsAt + 1
  await drops.tick()
  const won = sample()
  assert.equal(won.drop.phase, 'won')
  process.stdout.write(JSON.stringify({idle,found,opened,pack,roll,won}))
} finally {db.close()}
