import { inKnownTechniques, normalizeProject, type StoredProject } from '../domain/storedProject'
import type { Project } from '../domain/project'
import {
  decodeFlatProject,
  decodeGridProject,
  decodeProject,
  decodeVersionTwelveProject,
  encodeProject,
  type EncodedFlatProject,
  type EncodedGridProject,
  type EncodedProject,
} from '../domain/projectEncoding'
import { liftFlatWeave, renamedBrickBlock, type SavedProject } from '../domain/flatWeave'
import { gated, projectSummaryOf, type ProjectSummary, type SealedProject } from '../domain/sealedProject'

/** The old library: one value holding every Project. */
export const STORAGE_KEY = 'openbeads:patterns'

// The stored format (ADR 0009): v1 hex cells, v2 compact grids, v3 beads by position, v4 the Frame's beads (0066), v5 the
// layer list (0664), v6 brick's Drop id (0691), v7 the Frame's place (1185), v8 Palette sections (1225), v9 the Last edited
// Frame (1220), v10 centre in mm (1237), v11 one Row count (1292), v12 by Drop (1438), v13 Row start (1506). A record holds v13.
export const STORED_VERSION = 13
/** The first version a Project can be kept sealed from. */
const LAYERED_VERSION = 5

/** Versions 5 to 13 differ only in fields the one decoder reads either way, but for version 5's Brick block, renamed
 * by `currentEncoded`. */
export function keepsEncoded(version: number | undefined): version is number {
  return version !== undefined && version >= LAYERED_VERSION && version <= STORED_VERSION
}

/** Version 5's Brick block is read as brick stitch's Drop, the beads left encoded. */
export function currentEncoded(version: number, encoded: EncodedProject): EncodedProject {
  return version === LAYERED_VERSION ? { ...encoded, layers: encoded.layers.map(renamedBrickBlock) } : encoded
}

export interface StoredLibrary {
  version: number
  // The key stays `patterns` in storage (ADR 0050).
  patterns: EncodedProject[]
}

/** Version 4, before the Project held its layers. */
interface StoredFlatLibrary {
  version: number
  patterns: EncodedFlatProject[]
}

/** Version 2: every Project a fixed grid of cells, before the Canvas. */
interface StoredGridLibrary {
  version: number
  patterns: EncodedGridProject[]
}

// v1 is recognised by being an array; a reader may throw on a wrong shape, which the callers treat like unparseable
// JSON. v3 is no longer read: only test devices held it, and its value is kept aside.
export const READERS: Record<number, (parsed: unknown) => StoredProject[]> = {
  1: (parsed) => (parsed as SavedProject[]).map(liftFlatWeave),
  2: (parsed) => (parsed as StoredGridLibrary).patterns.map(decodeGridProject),
  4: (parsed) => (parsed as StoredFlatLibrary).patterns.map(decodeFlatProject),
  5: (parsed) => (parsed as StoredLibrary).patterns.map(decodeVersionTwelveProject),
  6: (parsed) => (parsed as StoredLibrary).patterns.map(decodeProject),
  7: (parsed) => (parsed as StoredLibrary).patterns.map(decodeProject),
  8: (parsed) => (parsed as StoredLibrary).patterns.map(decodeProject),
  9: (parsed) => (parsed as StoredLibrary).patterns.map(decodeProject),
  10: (parsed) => (parsed as StoredLibrary).patterns.map(decodeProject),
  11: (parsed) => (parsed as StoredLibrary).patterns.map(decodeProject),
  12: (parsed) => (parsed as StoredLibrary).patterns.map(decodeProject),
  13: (parsed) => (parsed as StoredLibrary).patterns.map(decodeProject),
}

/** Undefined when it's neither a version-1 array nor a versioned envelope. */
export function versionOf(parsed: unknown): number | undefined {
  if (Array.isArray(parsed)) {
    return 1
  }
  const version = (parsed as StoredLibrary | null)?.version
  return typeof version === 'number' ? version : undefined
}

export type HeldProject = Project | SealedProject

/** Held already, or its stored JSON, not yet decoded. */
export type StoredRecord = HeldProject | string

/** A Project is replaced whole on every change, so a save encodes only those that changed since the last one. */
const storedJson = new WeakMap<Project, string>()
const summaries = new WeakMap<Project, ProjectSummary | undefined>()

export function storedJsonOf(project: Project): string {
  let json = storedJson.get(project)
  if (json === undefined) {
    const encoded = encodeProject(project)
    json = JSON.stringify(encoded)
    storedJson.set(project, json)
    summaries.set(project, projectSummaryOf(encoded))
  }
  return json
}

/** So the next save of it is not an encoding. */
function keepStoredJson(project: Project, json: string): void {
  storedJson.set(project, json)
}

/** Without decoding a sealed Project. */
export function summaryOf(project: HeldProject): ProjectSummary | undefined {
  if ('stored' in project) {
    const { stored: _stored, ...summary } = project
    return summary
  }
  const json = storedJsonOf(project)
  if (!summaries.has(project)) summaries.set(project, projectSummaryOf(JSON.parse(json)))
  return summaries.get(project)
}

/** Another tab's write of it is a record with a different stamp. */
export function stampOf(record: StoredRecord): string {
  if (typeof record === 'string') return record
  return 'stored' in record ? record.stored : storedJsonOf(record)
}

/** Throws on a value this build can't read. */
export function parseRecords(raw: string): Map<string, StoredRecord> {
  const parsed: unknown = JSON.parse(raw)
  const version = versionOf(parsed)
  const read = version === undefined ? undefined : READERS[version]
  const records = new Map<string, StoredRecord>()
  if (!read) throw new Error('The stored library is in a form this build cannot read')
  if (keepsEncoded(version)) {
    for (const encoded of inKnownTechniques((parsed as StoredLibrary).patterns)) {
      records.set(encoded.id, JSON.stringify(currentEncoded(version, encoded)))
    }
  } else {
    for (const project of inKnownTechniques(read(parsed)).map(normalizeProject)) records.set(project.id, project)
  }
  return records
}

export function heldFromRecord(record: StoredRecord, keepSealed: (summary: ProjectSummary) => boolean): HeldProject {
  const json = stampOf(record)
  const encoded = JSON.parse(json) as EncodedProject
  const summary = projectSummaryOf(encoded)
  if (summary && keepSealed(summary)) return { ...summary, stored: json }
  const project = normalizeProject(decodeProject(encoded))
  // Kept as stored, so the next stamp of it is this record's and it isn't taken for a change.
  keepStoredJson(project, json)
  return project
}

/** Undefined for a damaged Project: one with no summary, or that doesn't decode.
 * shortcut: one over the size gate is taken for readable, since decoding it can freeze the page; decode it off the main
 * thread when a damaged one that large turns up. */
export function readableSummaryOf(json: string): ProjectSummary | undefined {
  try {
    const encoded = JSON.parse(json) as EncodedProject
    const summary = projectSummaryOf(encoded)
    if (summary && !gated(summary)) normalizeProject(decodeProject(encoded))
    return summary
  } catch {
    return undefined
  }
}

/** Its stored JSON is kept as its encoding, so the next save doesn't encode it again. */
export function unsealProject(sealed: SealedProject): Project {
  const project = normalizeProject(decodeProject(JSON.parse(sealed.stored) as EncodedProject))
  keepStoredJson(project, sealed.stored)
  return project
}

export interface ProjectChange {
  project: HeldProject
  /** If the known record is gone, another tab removed it, and it isn't written. */
  knownStored: boolean
}

export interface SaveResult {
  /** Not written because another tab removed them: the library drops them too. */
  dropped: readonly string[]
}

export interface Reread {
  /** Their stamp differs from the held Project's, or the tab doesn't hold them. */
  changed: HeldProject[]
  gone: string[]
}

/** Undefined when the store can't tell which: reread them all. */
export type OutsideChange = readonly string[] | undefined

/** `unopened`: the library moved to IndexedDB and can't be reached (ADR 0094). */
type LibraryStart = 'ready' | 'unopened'

// Forms: IndexedDB (indexedLibraryStore), localStorage (libraryStore, for a device that refuses IndexedDB) and memory
// (memoryLibraryStore, for tests and the Homepage's demo).
export interface LibraryStore {
  /** Before anything mounts. */
  start: () => Promise<LibraryStart>
  /** Decodes none: the main address and the Homepage ask it before the start. */
  count: () => Promise<number | 'unopened'>
  /** Once the store has started. */
  load: () => Project[]
  /** Synchronous over what the start loaded. */
  open: (keepSealed: (summary: ProjectSummary) => boolean) => { projects: Project[]; sealed: SealedProject[] }
  unseal: (sealed: SealedProject) => Project
  /** Answers when it has landed; rejects when the device refuses it. */
  save: (changed: readonly ProjectChange[], removed: readonly string[]) => Promise<SaveResult>
  /** `ids` narrows it to the Projects an outside change named. Rejects on a value this build can't read. */
  reread: (held: readonly HeldProject[], keepSealed: (summary: ProjectSummary) => boolean, ids?: readonly string[]) => Promise<Reread>
  /** Returns the way to stop. */
  onOutsideChange: (listener: (named: OutsideChange) => void) => () => void
  /** Notes, synchronously, each write not yet landed for the next start (ADR 0012). */
  noteClosing: () => void
}
