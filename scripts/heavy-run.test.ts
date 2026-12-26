// @vitest-environment node
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const script = resolve(import.meta.dirname, 'heavy-run.sh')

describe('one heavy run at a time (ticket 1524)', () => {
  let folder: string
  let started: ChildProcess[]
  const env = () => ({ ...process.env, BD_HEAVY_LOCK: join(folder, 'lock'), BD_HEAVY_RUN: '' })
  const worktree = (name: string) => {
    spawnSync('git', ['init', '-q', join(folder, name)])
    return join(folder, name)
  }
  /** A run in `cwd` that says it began by making `name`, and ends when `name`.end exists. */
  const hold = (cwd: string, name: string) => {
    const mark = join(folder, name)
    const child = spawn('bash', [script, 'bash', '-c', `touch "${mark}"; until [ -e "${mark}.end" ]; do sleep 0.05; done`], { cwd, env: env(), stdio: ['ignore', 'ignore', 'pipe'] })
    started.push(child)
    let said = ''
    child.stderr!.on('data', (data: Buffer) => (said += data.toString()))
    return { child, began: () => existsSync(mark), end: () => writeFileSync(`${mark}.end`, ''), said: () => said }
  }
  const until = (check: () => void) => vi.waitFor(check, { timeout: 10_000, interval: 50 })

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'heavy-run-'))
    started = []
  })
  afterEach(() => {
    for (const child of started) child.kill('SIGKILL')
    rmSync(folder, { recursive: true, force: true })
  })

  it('makes another worktree wait its turn, naming the run it waits for', async () => {
    const first = hold(worktree('one'), 'first')
    await until(() => expect(first.began()).toBe(true))
    const second = hold(worktree('two'), 'second')
    await until(() => expect(second.said()).toMatch(/waiting for its turn: .*one runs bash/))
    expect(second.began()).toBe(false)
    first.end()
    await until(() => expect(second.began()).toBe(true))
    expect(readFileSync(join(folder, 'lock'), 'utf8')).toMatch(/two runs bash/)
    second.end()
  })

  it('refuses a second run in the same worktree', async () => {
    const one = worktree('one')
    const first = hold(one, 'first')
    await until(() => expect(first.began()).toBe(true))
    const again = spawnSync('bash', [script, 'true'], { cwd: one, env: env(), encoding: 'utf8' })
    expect(again.status).toBe(1)
    expect(again.stderr).toContain('already running in this worktree')
    first.end()
  })

  it('lets go of the lock when the run is killed', async () => {
    const first = hold(worktree('one'), 'first')
    await until(() => expect(first.began()).toBe(true))
    first.child.kill('SIGKILL')
    const next = hold(worktree('two'), 'second')
    await until(() => expect(next.began()).toBe(true))
    next.end()
  })

  it("passes on the command's exit code, and tells what it starts that the lock is held", () => {
    const run = spawnSync('bash', [script, 'bash', '-c', 'echo "$BD_HEAVY_RUN"; exit 7'], { cwd: worktree('one'), env: env(), encoding: 'utf8' })
    expect(run.stdout.trim()).toBe('1')
    expect(run.status).toBe(7)
  })
})
