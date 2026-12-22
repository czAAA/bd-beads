/** `changed` works differently on purpose; `fixed` was wrong and now works as meant. The rules are in
 * docs/agents/pull-requests.md. */
export type ReleaseNoteKind = 'new' | 'changed' | 'fixed'

/** In the order What's new and "Update ready" list them: the biggest first. */
export const RELEASE_NOTE_KINDS: readonly ReleaseNoteKind[] = ['new', 'changed', 'fixed']

export interface NotesFileNote {
  name: string
  version: string
  /** The day it shipped, `YYYY-MM-DD`. */
  date: string
  kind: ReleaseNoteKind
  line: string
}

interface NotesFileRelease {
  version: string
  date: string
}

/** The build writes it beside the app: the last two Production releases (oldest first) and every note since the
 * older, newest first. */
export interface NotesFile {
  version: string
  releases: NotesFileRelease[]
  notes: NotesFileNote[]
}

/** From the app's base; the same name in every Build. */
export const notesFilePath = (locale: string): string => `notes/${locale}.json`

const VERSION = /^\d+\.\d+\.\d+$/
const DAY = /^\d{4}-\d{2}-\d{2}$/

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null
const isText = (value: unknown, pattern?: RegExp): value is string => typeof value === 'string' && (!pattern || pattern.test(value))

function isNote(value: unknown): value is NotesFileNote {
  return (
    isRecord(value) &&
    isText(value.name) &&
    isText(value.version, VERSION) &&
    isText(value.date, DAY) &&
    RELEASE_NOTE_KINDS.includes(value.kind as ReleaseNoteKind) &&
    isText(value.line)
  )
}

const isRelease = (value: unknown): value is NotesFileRelease => isRecord(value) && isText(value.version, VERSION) && isText(value.date, DAY)

/** Null when `data` isn't one: What's new then shows only Every change. */
export function readNotesFile(data: unknown): NotesFile | null {
  if (!isRecord(data) || !isText(data.version, VERSION)) return null
  const { releases, notes } = data
  if (!Array.isArray(releases) || !releases.every(isRelease) || !Array.isArray(notes) || !notes.every(isNote)) return null
  return { version: data.version, releases, notes }
}

/** Newest first: negative when `a` is the higher. */
export function newerFirst(a: string, b: string): number {
  const [x, y] = [a, b].map((version) => version.split('.').map(Number))
  return y[0] - x[0] || y[1] - x[1] || y[2] - x[2]
}
