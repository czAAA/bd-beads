import { newerFirst, readNotesFile, RELEASE_NOTE_KINDS, type NotesFileNote, type ReleaseNoteKind } from './notesFile'

/** Waits for Reload; its notes are those numbered above the page's. */
export interface WaitingBuild {
  version: string
  notes: NotesFileNote[]
}

/** `unknown` when the waiting worker's Build couldn't be learned. */
export type WhatWaits = WaitingBuild | 'unknown'

/** `answer` is the waiting worker's notes file, parsed JSON: `unknown` for none or one that can't be read, null for
 * a Build with the page's own Version, which raises no toast. The worker knows nothing of Versions; this is where
 * they are compared. */
export function whatWaits(answer: unknown, pageVersion: string): WhatWaits | null {
  const file = readNotesFile(answer)
  if (!file) return 'unknown'
  if (file.version === pageVersion) return null
  return { version: file.version, notes: file.notes.filter((note) => newerFirst(note.version, pageVersion) < 0) }
}

interface KindCount {
  kind: ReleaseNoteKind
  count: number
}

interface UpdateNote {
  kind: ReleaseNoteKind
  line: string
}

/** At most; the rest are on the Homepage's What's new. */
const UPDATE_LIST_LENGTH = 10

/** The waiting Version, then one note's kind and line, or a count per kind in the order New, Changed, Fixed with a
 * kind that has none left out. Neither for a Version with no note above the page's; nothing at all when what waits
 * is unknown. */
export interface UpdateSummary {
  version?: string
  note?: UpdateNote
  counts?: KindCount[]
  /** With counts: the first notes in the counts' kind order, newest first. */
  list?: UpdateNote[]
  /** How many waiting notes the list leaves out; absent when it holds them all. */
  more?: number
}

export function updateSummary(waits: WhatWaits): UpdateSummary {
  if (waits === 'unknown') return {}
  const { version, notes } = waits
  if (notes.length === 0) return { version }
  if (notes.length === 1) return { version, note: { kind: notes[0].kind, line: notes[0].line } }
  const counts = RELEASE_NOTE_KINDS.map((kind) => ({ kind, count: notes.filter((note) => note.kind === kind).length })).filter((entry) => entry.count > 0)
  // The notes come newest first, so each kind keeps that order.
  const byKind = RELEASE_NOTE_KINDS.flatMap((kind) => notes.filter((note) => note.kind === kind)).map(({ kind, line }) => ({ kind, line }))
  const list = byKind.slice(0, UPDATE_LIST_LENGTH)
  const more = byKind.length - list.length
  return { version, counts, list, ...(more > 0 && { more }) }
}
