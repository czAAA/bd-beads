import type { Locale } from '../domain/locale'
import type { WaitingBuild } from '../domain/waitingBuild'
import { newerFirst, RELEASE_NOTE_KINDS, type NotesFile, type NotesFileNote, type ReleaseNoteKind } from '../domain/notesFile'

/** For `<time>`, and in the language's short form ("Dec 4", "4 дек."). */
export interface ShownDay {
  date: string
  when: string
}

/** The first of its kind after another has a gap above it. */
interface WhatsNewRow {
  name: string
  kind: ReleaseNoteKind
  line: string
  nextKind: boolean
}

/** Notes that share a first and second number, headed by the highest Version and the newest note's day. */
interface WhatsNewBlock {
  version: string
  day: ShownDay
  rows: WhatsNewRow[]
}

/** Top to bottom: blocks newest first, each Production release's line above what it released. */
type WhatsNewItem = { block: WhatsNewBlock } | { release: { version: string; day: ShownDay } }

export interface WhatsNewView {
  waiting: WhatsNewBlock | null
  items: WhatsNewItem[]
}

/** Read and written in UTC, so it is the day shipped wherever the beader is. */
export function shownDay(date: string, locale: Locale): ShownDay {
  const format = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' })
  return { date, when: format.format(new Date(`${date}T00:00:00Z`)) }
}

/** New, Changed, Fixed, each kind newest first. */
function block(notes: readonly NotesFileNote[], locale: Locale): WhatsNewBlock {
  const sorted = [...notes].sort(
    (a, b) => RELEASE_NOTE_KINDS.indexOf(a.kind) - RELEASE_NOTE_KINDS.indexOf(b.kind) || newerFirst(a.version, b.version) || b.name.localeCompare(a.name),
  )
  const version = [...notes].sort((a, b) => newerFirst(a.version, b.version))[0].version
  const newest = notes.map((note) => note.date).sort().at(-1)!
  return {
    version,
    day: shownDay(newest, locale),
    rows: sorted.map((note, i) => ({ name: note.name, kind: note.kind, line: note.line, nextKind: i > 0 && sorted[i - 1].kind !== note.kind })),
  }
}

const blockOf = (version: string) => version.split('.').slice(0, 2).join('.')

/** A release's line stands above every block numbered below it. What waits is one block, headed by the Version it
 * reaches, however many blocks its notes will land in; none when it brings no note. */
export function whatsNewView(file: NotesFile, waiting: WaitingBuild | null, locale: Locale): WhatsNewView {
  const byBlock = new Map<string, NotesFileNote[]>()
  for (const note of [...file.notes].sort((a, b) => newerFirst(a.version, b.version))) {
    byBlock.set(blockOf(note.version), [...(byBlock.get(blockOf(note.version)) ?? []), note])
  }
  const releases = [...file.releases].sort((a, b) => newerFirst(a.version, b.version))
  const items: WhatsNewItem[] = []
  const releaseLine = () => {
    const release = releases.shift()!
    items.push({ release: { version: release.version, day: shownDay(release.date, locale) } })
  }
  for (const notes of byBlock.values()) {
    const shown = block(notes, locale)
    while (releases.length > 0 && newerFirst(releases[0].version, shown.version) < 0) releaseLine()
    items.push({ block: shown })
  }
  while (releases.length > 0) releaseLine()
  return { waiting: waiting && waiting.notes.length > 0 ? { ...block(waiting.notes, locale), version: waiting.version } : null, items }
}
