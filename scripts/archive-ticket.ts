// Archives a ticket in the shared docs clone, or brings it back (ticket 1367; usage: docs/agents/issue-tracker.md).
// The commit holds this ticket alone, built on origin's main: others' files and unpushed commits stay as they are.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const ARCHIVE_BOX = /archived in the docs repo/

export interface Change {
  /** Words from the boxes that stay (closing) or become (reopening) unticked. */
  open: string[]
  /** What was left out and why, a paragraph each. */
  left: string[]
  reopen: boolean
}

/** The ticket's text closed (boxes ticked, `done`, what was left out) or reopened (`ready-for-agent`, unticked). */
export function changedTicket(text: string, { open, left, reopen }: Change): string {
  if (!reopen && open.length > 0 && left.length === 0) throw new Error('A box left open needs --left: what was left out and why')
  if (!/^\*\*Status:\*\* /m.test(text)) throw new Error('The ticket has no **Status:** line')
  const unmatched = new Set(open)
  let changed = text.replace(/^(\s*- \[)([ xX])(\] )(.*)$/gm, (line, start: string, mark: string, end: string, words: string) => {
    const named = open.filter((part) => words.includes(part))
    named.forEach((part) => unmatched.delete(part))
    if (reopen) return named.length > 0 || ARCHIVE_BOX.test(words) ? `${start} ${end}${words}` : line
    return `${start}${named.length > 0 ? ' ' : mark === ' ' ? 'x' : mark}${end}${words}`
  })
  if (unmatched.size > 0) throw new Error(`No box holds: ${[...unmatched].join(' | ')}`)
  changed = changed.replace(/^\*\*Status:\*\* .*$/m, `**Status:** ${reopen ? 'ready-for-agent' : 'done'}`)
  for (const what of left) changed = `${changed.trimEnd()}\n\n**Left out:** ${what}\n`
  return changed
}

function run(cwd: string, args: string[], options: { input?: string; index?: string } = {}) {
  const env = options.index ? { ...process.env, GIT_INDEX_FILE: options.index } : process.env
  return spawnSync('git', args, { cwd, env, input: options.input, encoding: 'utf8' })
}

function git(cwd: string, args: string[], options: { input?: string; index?: string } = {}): string {
  const result = run(cwd, args, options)
  if (result.status !== 0) throw new Error(`git ${args[0]} failed: ${result.stderr.trim()}`)
  return result.stdout
}

/** A file as a commit holds it, or null. */
function committed(docs: string, commit: string, path: string): string | null {
  const result = run(docs, ['show', `${commit}:${path}`])
  return result.status === 0 ? result.stdout : null
}

/** Moves ticket `number` between `.scratch/` and its archive, changed, committed and pushed. Returns what it did. */
export function archiveTicket(docs: string, number: string, change: Change): string {
  const id = number.padStart(4, '0')
  const [fromFolder, toFolder] = change.reopen ? ['.scratch/.archive', '.scratch'] : ['.scratch', '.scratch/.archive']
  const [remote, branch] = git(docs, ['rev-parse', '--abbrev-ref', '@{u}']).trim().split('/') as [string, string]
  const index = join(mkdtempSync(join(tmpdir(), 'archive-ticket-')), 'index')
  try {
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      git(docs, ['fetch', '-q', remote, branch])
      const base = git(docs, ['rev-parse', `${remote}/${branch}`]).trim()
      const listed = [
        ...git(docs, ['ls-tree', '--name-only', base, `${fromFolder}/`]).split('\n').map((path) => path.slice(fromFolder.length + 1)),
        ...readdirSync(join(docs, fromFolder)),
      ]
      const name = listed.find((file) => file.startsWith(`${id}-`) && file.endsWith('.md'))
      if (!name) throw new Error(`No ticket ${id} in ${fromFolder}/`)
      const from = `${fromFolder}/${name}`
      const to = `${toFolder}/${name}`
      if (committed(docs, base, to) !== null) throw new Error(`${to} is already on ${remote}/${branch}`)
      const mine = existsSync(join(docs, from)) ? readFileSync(join(docs, from), 'utf8') : null
      const head = committed(docs, 'HEAD', from)
      const theirs = committed(docs, base, from)
      // What both sides started from, so an edit committed here but not pushed counts as this clone's too.
      const shared = committed(docs, git(docs, ['merge-base', 'HEAD', base]).trim(), from)
      const edited = mine !== null && mine !== shared
      if (edited && theirs !== null && theirs !== shared && theirs !== mine) {
        throw new Error(`${from} has edits here and other ones on ${remote}/${branch}: merge them by hand first`)
      }
      if (!edited && theirs === null) throw new Error(`${from} is no longer on ${remote}/${branch}`)
      const text = changedTicket((edited ? mine : theirs)!, change)

      git(docs, ['read-tree', base], { index })
      git(docs, ['update-index', '--force-remove', from], { index })
      const blob = git(docs, ['hash-object', '-w', '--stdin'], { input: text }).trim()
      git(docs, ['update-index', '--add', '--cacheinfo', `100644,${blob},${to}`], { index })
      const tree = git(docs, ['write-tree'], { index }).trim()
      const message = `${change.reopen ? 'reopen' : 'archive'} ticket ${id}`
      const commit = git(docs, ['commit-tree', tree, '-p', base, '-m', message]).trim()
      const pushed = run(docs, ['push', '-q', remote, `${commit}:refs/heads/${branch}`])
      if (pushed.status !== 0) {
        if (/rejected|cannot lock ref/.test(pushed.stderr) && attempt < 5) continue
        throw new Error(`git push failed: ${pushed.stderr.trim()}`)
      }

      // This clone catches up. The ticket's own edits are in the pushed commit, so they are dropped first.
      if (mine !== null && mine !== head) {
        if (head === null) rmSync(join(docs, from))
        else git(docs, ['checkout', '-q', 'HEAD', '--', from])
      }
      const merged = run(docs, ['merge', '-q', '--ff-only', commit])
      const behind = merged.status === 0 ? '' : `\nThis clone was not moved forward (its next pull does it): ${merged.stderr.trim()}`
      return `${message}: ${to}, pushed${behind}`
    }
    throw new Error('Could not push after 5 tries')
  } finally {
    rmSync(resolve(index, '..'), { recursive: true, force: true })
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const usage = 'Usage: node scripts/archive-ticket.ts [--reopen] <number> [--open "<box>"]... [--left "<what and why>"]...'
  try {
    const { values, positionals } = parseArgs({
      allowPositionals: true,
      options: {
        open: { type: 'string', multiple: true, default: [] },
        left: { type: 'string', multiple: true, default: [] },
        reopen: { type: 'boolean', default: false },
      },
    })
    const [number] = positionals
    if (!number || !/^\d{1,4}$/.test(number) || positionals.length > 1) throw new Error(usage)
    const scratch = resolve(import.meta.dirname, '..', '.scratch')
    if (!existsSync(scratch)) throw new Error('No .scratch link: run bash scripts/link-docs.sh')
    console.log(archiveTicket(resolve(realpathSync(scratch), '..'), number, values))
  } catch (error) {
    console.error((error as Error).message)
    process.exit(1)
  }
}
