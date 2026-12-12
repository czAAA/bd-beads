import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { archiveTicket, changedTicket } from './archive-ticket.ts'

const TICKET = `# 0007: A ticket

- [ ] One outcome
- [ ] Another outcome

**Status:** ready-for-agent

- [ ] The ticket is archived in the docs repo and pushed
`

const close = { open: [], left: [], reopen: false }
const reopen = { ...close, reopen: true }

describe('changedTicket', () => {
  it('ticks the done boxes, leaves the named one open and says what was left out', () => {
    const closed = changedTicket(TICKET, { ...close, open: ['Another'], left: ['the second, no time'] })
    expect(closed).toContain('- [x] One outcome\n- [ ] Another outcome')
    expect(closed).toContain('**Status:** done\n\n- [x] The ticket is archived')
    expect(closed).toMatch(/\n\n\*\*Left out:\*\* the second, no time\n$/)
  })

  it('reopens with the archive box and the named boxes unticked', () => {
    const back = changedTicket(changedTicket(TICKET, close), { ...reopen, open: ['One'] })
    expect(back).toContain('- [ ] One outcome\n- [x] Another outcome')
    expect(back).toContain('**Status:** ready-for-agent\n\n- [ ] The ticket is archived')
  })

  it('refuses a box nobody wrote, and an open box with nothing said about it', () => {
    expect(() => changedTicket(TICKET, { ...close, open: ['Third'], left: ['x'] })).toThrow('No box holds: Third')
    expect(() => changedTicket(TICKET, { ...close, open: ['One'] })).toThrow('--left')
  })
})

describe('archiveTicket', () => {
  let folder: string
  const git = (cwd: string, ...args: string[]) => {
    const result = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8' })
    if (result.status !== 0) throw new Error(result.stderr)
    return result.stdout
  }
  const clone = (name: string) => {
    git(folder, 'clone', '-q', 'origin.git', name)
    const path = join(folder, name)
    git(path, 'config', 'user.name', 't')
    git(path, 'config', 'user.email', 't@t')
    return path
  }
  const commitAll = (cwd: string) => {
    git(cwd, 'add', '-A')
    git(cwd, 'commit', '-qm', 'work')
    git(cwd, 'push', '-q', 'origin', 'HEAD:main')
  }

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'archive-test-'))
    git(folder, 'init', '-q', '--bare', '-b', 'main', 'origin.git')
    const seed = clone('seed')
    mkdirSync(join(seed, '.scratch/.archive'), { recursive: true })
    writeFileSync(join(seed, '.scratch/0007-a-ticket.md'), TICKET)
    writeFileSync(join(seed, '.scratch/0008-other.md'), 'other\n')
    writeFileSync(join(seed, '.scratch/.archive/0001-old.md'), 'old\n')
    commitAll(seed)
  })
  afterEach(() => rmSync(folder, { recursive: true, force: true }))

  it("commits only the ticket, past others' uncommitted files and a moved origin, and brings it back", () => {
    const docs = clone('docs')
    const elsewhere = clone('elsewhere')
    writeFileSync(join(elsewhere, '.scratch/0009-new.md'), 'new\n')
    commitAll(elsewhere)
    writeFileSync(join(docs, '.scratch/0008-other.md'), "another session's edit\n")
    writeFileSync(join(docs, '.scratch/0010-untracked.md'), 'theirs\n')
    writeFileSync(join(docs, '.scratch/0007-a-ticket.md'), `${TICKET}\nA note of my own.\n`)

    expect(archiveTicket(docs, '7', close)).toBe('archive ticket 0007: .scratch/.archive/0007-a-ticket.md, pushed')
    expect(git(docs, 'show', '--name-status', '--format=', 'origin/main').trim().split('\n').join()).not.toContain('0008')
    expect(readFileSync(join(docs, '.scratch/.archive/0007-a-ticket.md'), 'utf8')).toContain('A note of my own.')
    expect(existsSync(join(docs, '.scratch/0007-a-ticket.md'))).toBe(false)
    expect(git(docs, 'status', '--porcelain')).toBe(' M .scratch/0008-other.md\n?? .scratch/0010-untracked.md\n')

    archiveTicket(docs, '0007', reopen)
    expect(readFileSync(join(docs, '.scratch/0007-a-ticket.md'), 'utf8')).toContain('**Status:** ready-for-agent')
    expect(existsSync(join(docs, '.scratch/.archive/0007-a-ticket.md'))).toBe(false)
  })

  it("does not push another session's unpushed commit, and says the clone stayed behind", () => {
    const docs = clone('docs')
    writeFileSync(join(docs, '.scratch/0008-other.md'), 'unpushed\n')
    git(docs, 'commit', '-qam', 'theirs, not pushed')

    expect(archiveTicket(docs, '7', close)).toContain('This clone was not moved forward')
    expect(git(docs, 'show', 'origin/main:.scratch/0008-other.md')).toBe('other\n')
    expect(git(docs, 'show', 'origin/main:.scratch/.archive/0007-a-ticket.md')).toContain('**Status:** done')
  })

  it('takes a ticket edit committed here but never pushed', () => {
    const docs = clone('docs')
    writeFileSync(join(docs, '.scratch/0007-a-ticket.md'), `${TICKET}committed only here\n`)
    git(docs, 'commit', '-qam', 'mine, not pushed')

    archiveTicket(docs, '7', close)
    expect(git(docs, 'show', 'origin/main:.scratch/.archive/0007-a-ticket.md')).toContain('committed only here')
  })

  it('stops when the ticket was edited both here and on origin', () => {
    const docs = clone('docs')
    const elsewhere = clone('elsewhere')
    writeFileSync(join(elsewhere, '.scratch/0007-a-ticket.md'), `${TICKET}theirs\n`)
    commitAll(elsewhere)
    writeFileSync(join(docs, '.scratch/0007-a-ticket.md'), `${TICKET}mine\n`)

    expect(() => archiveTicket(docs, '7', close)).toThrow('merge them by hand')
  })
})
