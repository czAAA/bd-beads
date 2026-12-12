// One full test run per worktree (ticket 1367): two at once fought over the ports and the machine and had to be killed
// by hand. The lock names its holder, and one left by a dead process is taken over.
import { linkSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

interface Holder {
  pid: number
  started: string
  command: string
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM'
  }
}

/** Takes the lock at `path` for this process: the release, or a line saying which run holds it. */
export function takeLock(path: string, command: string): { release: () => void } | { running: string } {
  mkdirSync(dirname(path), { recursive: true })
  const own = `${path}.${process.pid}`
  writeFileSync(own, JSON.stringify({ pid: process.pid, started: new Date().toISOString(), command } satisfies Holder))
  try {
    for (;;) {
      try {
        // A link, so the lock never exists without its holder written in it.
        linkSync(own, path)
        return { release: () => rmSync(path, { force: true }) }
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
      }
      const holder = JSON.parse(readFileSync(path, 'utf8')) as Holder
      if (alive(holder.pid)) return { running: `${holder.command} (pid ${holder.pid}, started ${holder.started})` }
      // shortcut: two runs taking over one dead lock in the same instant both start; use flock if that ever happens
      rmSync(path, { force: true })
    }
  } finally {
    rmSync(own, { force: true })
  }
}
