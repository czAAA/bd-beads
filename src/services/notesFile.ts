import type { Locale } from '../domain/locale'
import { notesFilePath, readNotesFile, type NotesFile } from '../domain/notesFile'

/** Null when it can't be fetched or read. */
export type NotesSource = (locale: Locale) => Promise<NotesFile | null>

/** From the Offline copy when the device holds one, so What's new opens with no network. */
export function notesFromBase(base: string): NotesSource {
  return async (locale) => {
    try {
      const answer = await fetch(`${base}${notesFilePath(locale)}`)
      return answer.ok ? readNotesFile(await answer.json()) : null
    } catch {
      return null
    }
  }
}
