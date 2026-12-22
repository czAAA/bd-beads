// A write to IndexedDB started as the page hides may not land, a localStorage write always does: each write not yet
// landed is noted here, and the next start writes it before the library loads (ADR 0012).

/** @internal Tests read the note under its key. */
export const CLOSING_NOTE_KEY = 'openbeads:closing-note'

export interface NotedProject {
  stored: string
  at: number
}

export interface ClosingNote {
  projects: Record<string, NotedProject>
  removed: string[]
}

type NoteStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function readNote(storage: NoteStorage): ClosingNote {
  const empty: ClosingNote = { projects: {}, removed: [] }
  try {
    const raw = storage.getItem(CLOSING_NOTE_KEY)
    if (raw === null) return empty
    const parsed = JSON.parse(raw) as Partial<ClosingNote> | null
    const projects: Record<string, NotedProject> = {}
    for (const [id, entry] of Object.entries(parsed?.projects ?? {})) {
      if (typeof entry?.stored === 'string' && typeof entry.at === 'number') projects[id] = entry
    }
    return { projects, removed: Array.isArray(parsed?.removed) ? parsed.removed.filter((id): id is string => typeof id === 'string') : [] }
  } catch {
    return empty
  }
}

function writeNote(storage: NoteStorage, note: ClosingNote): void {
  if (Object.keys(note.projects).length === 0 && note.removed.length === 0) storage.removeItem(CLOSING_NOTE_KEY)
  else storage.setItem(CLOSING_NOTE_KEY, JSON.stringify(note))
}

export interface NoteEntries {
  projects: Record<string, NotedProject>
  removed: readonly string[]
}

/** A Project at a time, so one too large for the note doesn't keep the others out. The newer of two tabs' entries
 * stays, and a removal wins over a write of the same Project. Answers the entries that made it. */
export function mergeIntoNote(storage: NoteStorage, entries: NoteEntries): { projects: string[]; removed: string[] } {
  const note = readNote(storage)
  const noted = { projects: [] as string[], removed: [] as string[] }
  for (const id of entries.removed) {
    const next: ClosingNote = { projects: { ...note.projects }, removed: note.removed.includes(id) ? note.removed : [...note.removed, id] }
    delete next.projects[id]
    try {
      writeNote(storage, next)
      note.projects = next.projects
      note.removed = next.removed
      noted.removed.push(id)
    } catch {
      // No room for even an id: the removal is left to the write already started.
    }
  }
  for (const [id, entry] of Object.entries(entries.projects)) {
    if (note.removed.includes(id)) continue
    const there = note.projects[id]
    if (there && there.at > entry.at) continue
    try {
      writeNote(storage, { projects: { ...note.projects, [id]: entry }, removed: note.removed })
      note.projects[id] = entry
      noted.projects.push(id)
    } catch {
      // Too large for the note: left to the write already started.
    }
  }
  return noted
}

/** A Project only while the note still holds this tab's entry: another tab may have noted a newer one. */
export function takeOutOfNote(storage: NoteStorage, entries: NoteEntries): void {
  try {
    const note = readNote(storage)
    for (const [id, entry] of Object.entries(entries.projects)) if (note.projects[id]?.stored === entry.stored) delete note.projects[id]
    const gone = new Set(entries.removed)
    note.removed = note.removed.filter((id) => !gone.has(id))
    writeNote(storage, note)
  } catch {
    // The note stays; the next start replays it, which writes nothing newer than the record.
  }
}

export function clearNote(storage: NoteStorage): void {
  try {
    storage.removeItem(CLOSING_NOTE_KEY)
  } catch {
    // Left for the next start to replay again.
  }
}
