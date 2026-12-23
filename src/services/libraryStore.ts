import { inKnownTechniques, normalizeProject } from '../domain/storedProject'
import type { Project } from '../domain/project'
import { decodeProject, type EncodedProject } from '../domain/projectEncoding'
import {
  MOVED_FLAG,
  copyOldLibrary,
  forgetUnfinishedCopy,
  indexedLibraryStore,
  libraryConnection,
  openLibraryDatabase,
  removeOldLibraryOnceSafe,
  replayClosingNote,
  takeInOldLibrary,
  type LibraryConnection,
} from './indexedLibraryStore'
import { readKey } from './storageKeys'
import { projectSummaryOf, type ProjectSummary, type SealedProject } from '../domain/sealedProject'
import {
  READERS,
  currentEncoded,
  keepsEncoded,
  STORAGE_KEY,
  STORED_VERSION,
  heldFromRecord,
  parseRecords,
  stampOf,
  storedJsonOf,
  unsealProject,
  versionOf,
  type HeldProject,
  type LibraryStore,
  type StoredLibrary,
  type StoredRecord,
} from './libraryFormats'

export type { HeldProject, LibraryStore, OutsideChange, ProjectChange } from './libraryFormats'

// A save writes the whole library, so returning nothing for a value this build can't read would be one edit from
// overwriting a real library: keep the bytes.
const UNREADABLE_KEY = 'openbeads:patterns:unreadable'

function keepUnreadable(raw: string): void {
  try {
    localStorage.setItem(UNREADABLE_KEY, raw)
  } catch {
    // No room for a second copy. Nothing better to do than carry on: the value is still under STORAGE_KEY for as long
    // as nothing overwrites it, and refusing to start the app over this would help no one.
  }
}

interface OpenedLibrary {
  projects: Project[]
  sealed: SealedProject[]
}

// Undefined for an unreadable value (bad JSON, wrong shape, newer version).
function readStored(raw: string, keepSealed: (summary: ProjectSummary) => boolean): OpenedLibrary | undefined {
  try {
    const parsed: unknown = JSON.parse(raw)
    const version = versionOf(parsed)
    const read = version === undefined ? undefined : READERS[version]
    if (read && keepsEncoded(version)) {
      const sealed: SealedProject[] = []
      const decoded: EncodedProject[] = []
      for (const encoded of inKnownTechniques((parsed as StoredLibrary).patterns).map((stored) => currentEncoded(version, stored))) {
        const summary = projectSummaryOf(encoded)
        if (summary && keepSealed(summary)) sealed.push({ ...summary, stored: JSON.stringify(encoded) })
        else decoded.push(encoded)
      }
      return { projects: decoded.map(decodeProject).map(normalizeProject), sealed }
    }
    if (read) {
      return { projects: inKnownTechniques(read(parsed)).map(normalizeProject), sealed: [] }
    }
  } catch {
    // Bad JSON, or not the shape its version claims: unreadable either way.
  }
  return undefined
}

/** The raw value it came from makes it a plain memo: a read that finds the same value parses nothing. */
interface StoredLibraryView {
  raw: string | null
  records: Map<string, StoredRecord>
}

let seen: StoredLibraryView | undefined

function storedNow(): Map<string, StoredRecord> {
  const raw = readKey(localStorage, STORAGE_KEY)
  if (seen?.raw === raw) return seen.records
  const records = raw === null ? new Map<string, StoredRecord>() : parseRecords(raw)
  seen = { raw, records }
  return records
}

function openStored(keepSealed: (summary: ProjectSummary) => boolean): OpenedLibrary {
  const raw = readKey(localStorage, STORAGE_KEY)
  const opened = raw === null ? { projects: [], sealed: [] } : readStored(raw, keepSealed)
  if (raw !== null && !opened) keepUnreadable(raw)
  const library = opened ?? { projects: [], sealed: [] }
  seen = { raw, records: new Map([...library.projects, ...library.sealed].map((project) => [project.id, project])) }
  return library
}

/** @internal Tests read back what the app saved with it. */
export function loadProjects(): Project[] {
  return openStored(() => false).projects
}

/** Decodes none. An unreadable value counts none. */
function storedProjectCount(): number {
  try {
    const raw = readKey(localStorage, STORAGE_KEY)
    if (raw === null) return 0
    const parsed: unknown = JSON.parse(raw)
    const patterns = Array.isArray(parsed) ? parsed : (parsed as StoredLibrary | null)?.patterns
    return Array.isArray(patterns) ? inKnownTechniques(patterns).length : 0
  } catch {
    return 0
  }
}

/** Throws the browser's QuotaExceededError when it doesn't fit; the caller surfaces it. */
function writeRecords(records: Map<string, StoredRecord>): void {
  const raw = `{"version":${STORED_VERSION},"patterns":[${[...records.values()].map(stampOf).join(',')}]}`
  localStorage.setItem(STORAGE_KEY, raw)
  seen = { raw, records }
}

/** @internal Tests seed a library with it before mounting the App. */
export function saveProjects(projects: Project[], sealed: readonly SealedProject[] = []): void {
  writeRecords(new Map([...projects, ...sealed].map((project) => [project.id, project])))
}

/** Safari has no idle callback. */
const IDLE_FALLBACK_MS = 200

function whenIdle(work: () => void): void {
  if (typeof requestIdleCallback === 'function') requestIdleCallback(work)
  else setTimeout(work, IDLE_FALLBACK_MS)
}

/** One per idle moment: otherwise the first save after opening would encode them all. */
function encodeWhenIdle(projects: readonly Project[]): void {
  const waiting = [...projects]
  const next = (): void => {
    const project = waiting.shift()
    if (!project) return
    storedJsonOf(project)
    whenIdle(next)
  }
  whenIdle(next)
}

/** For a device that refuses IndexedDB. The whole library is one value, so every write goes inside the save call
 * (the flush on pagehide keeps its guarantee) and only its answer comes later. */
const localStorageLibraryStore: LibraryStore = {
  start: () => Promise.resolve('ready'),
  count: () => Promise.resolve(storedProjectCount()),
  load: () => {
    const projects = loadProjects()
    encodeWhenIdle(projects)
    return projects
  },
  open: (keepSealed) => {
    const opened = openStored(keepSealed)
    encodeWhenIdle(opened.projects)
    return opened
  },
  unseal: unsealProject,
  save: (changed, removed) => {
    try {
      const stored = storedNow()
      const dropped: string[] = []
      const next = new Map<string, StoredRecord>()
      for (const { project, knownStored } of changed) {
        if (knownStored && !stored.has(project.id)) dropped.push(project.id)
        else next.set(project.id, project)
      }
      const removedHere = new Set(removed)
      for (const [id, record] of stored) if (!next.has(id) && !removedHere.has(id)) next.set(id, record)
      writeRecords(next)
      return Promise.resolve({ dropped })
    } catch (error) {
      return Promise.reject(error)
    }
  },
  reread: (held, keepSealed) => {
    try {
      const stored = storedNow()
      const stamps = new Map(held.map((project) => [project.id, stampOf(project)]))
      const changed: HeldProject[] = []
      for (const [id, record] of stored) if (stamps.get(id) !== stampOf(record)) changed.push(heldFromRecord(record, keepSealed))
      return Promise.resolve({ changed, gone: [...stamps.keys()].filter((id) => !stored.has(id)) })
    } catch (error) {
      return Promise.reject(error)
    }
  },
  // The browser tells every other tab of the origin about a write, never the one that wrote it; a cleared storage has
  // no key. It doesn't say which Projects.
  onOutsideChange: (listener) => {
    const heard = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY || event.key === null) listener(undefined)
    }
    window.addEventListener('storage', heard)
    return () => window.removeEventListener('storage', heard)
  },
  // A localStorage write lands inside the save call, so a closing page has nothing under way.
  noteClosing: () => undefined,
}


/** A moved device tries twice, four seconds in all. */
const ATTEMPT_MS = 2000

function withinTime<T>(attempt: () => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('IndexedDB did not answer')), ATTEMPT_MS)
    attempt().then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error: unknown) => {
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}

async function twice<T>(attempt: () => Promise<T>): Promise<T> {
  try {
    return await withinTime(attempt)
  } catch {
    return withinTime(attempt)
  }
}

function deviceMoved(): boolean {
  try {
    return localStorage.getItem(MOVED_FLAG) === '1'
  } catch {
    return false
  }
}

async function openMoved(): Promise<LibraryConnection> {
  const connection = libraryConnection()
  try {
    const db = await connection.get()
    // A refusal must not keep the app from opening: the next start tries again.
    await forgetUnfinishedCopy(db).catch(() => undefined)
    // A library the old key holds that can't be taken in must not keep the app from opening.
    await takeInOldLibrary(db).catch(() => [])
    await replayClosingNote(db)
    return connection
  } catch (error) {
    connection.close()
    throw error
  }
}

type Form = { kind: 'indexed'; store: LibraryStore; connection: LibraryConnection } | { kind: 'local' } | { kind: 'unopened' }

/** localStorage on a device that never moved and whose browser refuses IndexedDB; unopened on one that moved and
 * can't reach its database. A copy that fails runs this start on localStorage and is tried again at the next. */
async function decideForm(): Promise<Form> {
  const moved = deviceMoved()
  if (typeof indexedDB === 'undefined') return moved ? { kind: 'unopened' } : { kind: 'local' }
  if (!moved) {
    let db: IDBDatabase | undefined
    try {
      db = await withinTime(openLibraryDatabase)
      await copyOldLibrary(db)
      localStorage.setItem(MOVED_FLAG, '1')
    } catch {
      return { kind: 'local' }
    } finally {
      db?.close()
    }
  }
  try {
    const connection = await twice(openMoved)
    return { kind: 'indexed', store: indexedLibraryStore(connection), connection }
  } catch {
    return { kind: 'unopened' }
  }
}

/** Nothing is read from or written to any library. */
const unopenedLibraryStore: LibraryStore = {
  start: () => Promise.resolve('unopened'),
  count: () => Promise.resolve('unopened'),
  load: () => [],
  open: () => ({ projects: [], sealed: [] }),
  unseal: () => {
    throw new Error('The library is not open')
  },
  save: () => Promise.reject(new Error('The library is not open')),
  reread: () => Promise.resolve({ changed: [], gone: [] }),
  onOutsideChange: () => () => undefined,
  noteClosing: () => undefined,
}

/** Until `start` or `count` has decided, it answers as the localStorage form, which the App's tests mount over.
 * @internal Tests make a store of their own, so none remembers an earlier test's answer. */
export function createBrowserLibraryStore(): LibraryStore {
  let deciding: Promise<Form> | undefined
  let current: LibraryStore = localStorageLibraryStore
  /** Counted towards the old library's removal once a page. */
  let oldLibrarySeen = false
  const decide = (): Promise<Form> => (deciding ??= decideForm())
  const unopened = (): 'unopened' => {
    deciding = Promise.resolve({ kind: 'unopened' })
    current = unopenedLibraryStore
    return 'unopened'
  }
  return {
    start: async () => {
      const decided = await decide()
      if (decided.kind === 'unopened') return unopened()
      if (decided.kind === 'local') {
        current = localStorageLibraryStore
        return localStorageLibraryStore.start()
      }
      try {
        await twice(() => decided.store.start())
      } catch {
        return unopened()
      }
      current = decided.store
      if (!oldLibrarySeen) {
        oldLibrarySeen = true
        // The old library may go. The start doesn't wait for it.
        void decided.connection
          .get()
          .then((db) => removeOldLibraryOnceSafe(db))
          .catch(() => undefined)
      }
      return 'ready'
    },
    count: async () => {
      const decided = await decide()
      if (decided.kind === 'unopened') return unopened()
      if (decided.kind === 'local') return localStorageLibraryStore.count()
      try {
        return await twice(() => decided.store.count())
      } catch {
        return unopened()
      }
    },
    load: () => current.load(),
    open: (keepSealed) => current.open(keepSealed),
    unseal: (sealed) => current.unseal(sealed),
    save: (changed, removed) => current.save(changed, removed),
    reread: (held, keepSealed, ids) => current.reread(held, keepSealed, ids),
    onOutsideChange: (listener) => current.onOutsideChange(listener),
    noteClosing: () => current.noteClosing(),
  }
}

export const browserLibraryStore: LibraryStore = createBrowserLibraryStore()
