import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const generator = 'scripts/bake-avatar.py'
const output = 'public/cards/actors/gear-avatar.splatbin'
const manifestFile = 'src/overlay/avatarParts.json'
const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'))
const expectedBytes = Math.max(...Object.values(manifest).map(([offset, count]) => offset + count * 16))
const cache = existsSync(output) && statSync(output)
if (!cache || cache.size !== expectedBytes || cache.mtimeMs < Math.max(statSync(generator).mtimeMs, statSync(manifestFile).mtimeMs)) {
  let python = process.platform === 'win32' ? 'python' : 'python3'
  try {
    execFileSync(python, ['-c', 'import numpy'], { stdio: 'ignore' })
  } catch {
    const environment = join('node_modules', '.cache', 'pirstale-avatar-python')
    execFileSync(python, ['-m', 'venv', environment], { stdio: 'inherit' })
    python = join(environment, ...(process.platform === 'win32' ? ['Scripts', 'python.exe'] : ['bin', 'python']))
    execFileSync(python, ['-m', 'pip', 'install', 'numpy==2.2.6'], { stdio: 'inherit' })
  }
  execFileSync(python, [generator], { stdio: 'inherit' })
}
