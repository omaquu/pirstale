import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createServerUpdater } from './server-update.mjs'

const cors = { 'Access-Control-Allow-Origin': 'https://omaquu.github.io' }

test('server-update enforces PIRSTALE_ADMIN_TOKEN and reports deployed vs GitHub main commit', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'pirstale-upd-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const commitFile = join(dir, 'DEPLOYED_COMMIT')
  const statusFile = join(dir, 'update-status.json')
  writeFileSync(commitFile, '1111111111111111111111111111111111111111\n')
  const token = 'secret-admin-token-123'
  const updater = createServerUpdater({
    env: {
      PIRSTALE_ADMIN_TOKEN: token,
      PIRSTALE_DEPLOYED_COMMIT_FILE: commitFile,
      PIRSTALE_UPDATE_STATUS_FILE: statusFile,
      PIRSTALE_UPDATER_UNIT: 'pirstale-update.service',
    },
    fetchImpl: async () => new Response(JSON.stringify({
      sha: '2222222222222222222222222222222222222222',
      commit: { message: 'Release Usvavala fixes\nbody', committer: { date: '2026-12-17T09:00:00Z' } },
    }), { status: 200 }),
    execImpl: (_file, _args, _opts, cb) => cb(null, '', ''),
  })

  const denied = await updater.handle(new Request('http://127.0.0.1/api/admin/server-update'), cors)
  assert.equal(denied.status, 403)

  const check = await updater.handle(new Request('http://127.0.0.1/api/admin/server-update?check=1', {
    headers: { 'X-Pirstale-Admin': token },
  }), cors)
  assert.equal(check.status, 200)
  const body = await check.json()
  assert.equal(body.configured, true)
  assert.equal(body.shortDeployed, '1111111')
  assert.equal(body.latest.shortSha, '2222222')
  assert.equal(body.updateAvailable, true)
  assert.equal(body.running, false)

  const trigger = await updater.handle(new Request('http://127.0.0.1/api/admin/server-update', {
    method: 'POST',
    headers: { 'X-Pirstale-Admin': token },
  }), cors)
  assert.equal(trigger.status, 202)

  const duplicate = await updater.handle(new Request('http://127.0.0.1/api/admin/server-update', {
    method: 'POST',
    headers: { 'X-Pirstale-Admin': token },
  }), cors)
  assert.equal(duplicate.status, 409)
})

test('server-update returns 501 when updater unit is not configured', async () => {
  const token = 'secret-admin-token-456'
  const updater = createServerUpdater({
    env: { PIRSTALE_ADMIN_TOKEN: token },
  })
  const res = await updater.handle(new Request('http://127.0.0.1/api/admin/server-update', {
    method: 'POST',
    headers: { 'X-Pirstale-Admin': token },
  }), cors)
  assert.equal(res.status, 501)
})

test('server-update writes trigger file without invoking sudo when PIRSTALE_UPDATE_TRIGGER_FILE is configured', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'pirstale-upd-trigger-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const triggerFile = join(dir, 'update-trigger')
  const statusFile = join(dir, 'update-status.json')
  const commitFile = join(dir, 'DEPLOYED_COMMIT')
  const token = 'test-admin-token-456'
  let execCalled = false
  const updater = createServerUpdater({
    env: {
      PIRSTALE_ADMIN_TOKEN: token,
      PIRSTALE_UPDATE_TRIGGER_FILE: triggerFile,
      PIRSTALE_UPDATE_STATUS_FILE: statusFile,
      PIRSTALE_DEPLOYED_COMMIT_FILE: commitFile,
    },
    execImpl: () => { execCalled = true },
  })
  const res = await updater.handle(new Request('http://127.0.0.1/api/workshop/table?server_update=1', {
    method: 'POST',
    headers: { 'X-Pirstale-Admin': token },
  }), cors)
  assert.equal(res.status, 202)
  assert.equal(execCalled, false)
  const payload = JSON.parse(readFileSync(triggerFile, 'utf8'))
  assert.ok(Number.isFinite(payload.requestedAt))
})
