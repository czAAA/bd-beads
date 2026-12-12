import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { takeLock } from './run-lock.ts'

describe('takeLock', () => {
  let folder: string
  let path: string
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'run-lock-'))
    path = join(folder, 'cache', 'test-full.lock')
  })
  afterEach(() => rmSync(folder, { recursive: true, force: true }))

  it('refuses a second run while the first holds it, naming the first', () => {
    const first = takeLock(path, 'npm run test:full')
    expect(takeLock(path, 'npm run test:full')).toEqual({ running: expect.stringContaining(`npm run test:full (pid ${process.pid}, started `) })
    if ('release' in first) first.release()
    expect(takeLock(path, 'npm run test:full')).toHaveProperty('release')
  })

  it('takes over a lock whose process is gone', () => {
    takeLock(path, 'first')
    const dead = spawnSync('node', ['-e', '']).pid
    writeFileSync(path, JSON.stringify({ pid: dead, started: '', command: 'killed' }))
    expect(takeLock(path, 'second')).toHaveProperty('release')
  })
})
