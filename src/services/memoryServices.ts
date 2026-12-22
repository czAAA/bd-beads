import type { Project } from '../domain/project'
import { drawablePicture, preparePicture } from './referencePicture'
import { browserDevicePreferences, createDevicePreferences, PREFERENCES, type DevicePreferences, type PreferenceName, type PreferenceStorage } from './devicePreferences'
import { browserFeedback } from './feedback'
import { downloadFile } from './fileDownload'
import { decodeImageFile } from './imageDecode'
import { readClipboardImage } from './clipboardImage'
import { memoryLibraryStore } from './memoryLibraryStore'
import type { ProjectKeyedStore } from './deviceDatabase'
import { browserFileWriter } from './fileWriter'
import type { SinceFiles } from './sinceFileStore'
import type { ActivityLog } from '../domain/activityLog'
import type { Services } from './index'
import { soleProjectLocks } from './projectLocks'
import { memoryAccount } from './memoryAccount'
import { memoryShelfStore } from './shelfStore'
import { memoryDeletedStore } from './deletedStore'

/** The demo shows the page's and never changes them. */
const LIVE: readonly PreferenceName[] = ['locale', 'theme']
/** The demo starts with the device's but keeps changes to itself. */
const SEEDED: readonly PreferenceName[] = ['inputMode', 'handedness', 'penSeen']

function memoryStorage(seed: ReadonlyMap<string, string> = new Map()): PreferenceStorage {
  const kept = new Map(seed)
  return {
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, value) => void kept.set(key, value),
    removeItem: (key) => void kept.delete(key),
  }
}

function memoryPreferences(page: DevicePreferences, pageStorage: () => PreferenceStorage | undefined, start: Partial<Record<PreferenceName, string>>): DevicePreferences {
  const seed = new Map<string, string>()
  for (const [name, raw] of Object.entries(start)) if (raw !== undefined) seed.set(PREFERENCES[name as PreferenceName].key, raw)
  for (const name of SEEDED) {
    const key = PREFERENCES[name].key
    try {
      const raw = pageStorage()?.getItem(key)
      if (raw !== null && raw !== undefined) seed.set(key, raw)
    } catch {
      // Storage blocked: the demo starts on the defaults.
    }
  }
  const own = createDevicePreferences(memoryStorage(seed))
  return {
    get: (name) => (LIVE.includes(name) ? page.get(name) : own.get(name)),
    forget: own.forget,
  }
}

function memoryKeyed<T>(): ProjectKeyedStore<T> {
  const kept = new Map<string, T>()
  return {
    get: async (id) => kept.get(id),
    put: async (id, value) => {
      kept.set(id, value)
      return true
    },
    remove: async (id) => void kept.delete(id),
    keepOnly: async (ids) => {
      for (const id of [...kept.keys()]) if (!ids.has(id)) kept.delete(id)
    },
  }
}

function memoryActivityLog() {
  let kept: ActivityLog = {}
  return { read: () => kept, write: (log: ActivityLog) => void (kept = log) }
}

function memorySinceFiles() {
  let kept: SinceFiles = {}
  return { read: () => kept, write: (records: SinceFiles) => void (kept = records) }
}

interface MemoryServicesOptions {
  page?: DevicePreferences
  pageStorage?: () => PreferenceStorage | undefined
  /** As they are stored. */
  start?: Partial<Record<PreferenceName, string>>
}

/** The library, pictures and preferences live in memory only, so nothing done in the demo reaches the beader's own.
 * A file it exports or saves is a real file. */
export function memoryServices(projects: readonly Project[], options: MemoryServicesOptions = {}): Services {
  const { page = browserDevicePreferences, pageStorage = () => localStorage, start = {} } = options
  return {
    libraryStore: memoryLibraryStore(projects),
    downloadFile,
    decodeImage: decodeImageFile,
    readClipboardImage,
    devicePreferences: memoryPreferences(page, pageStorage, start),
    appUpdates: { onReady: () => () => undefined, apply: () => undefined },
    appSignIn: { onRunOut: () => () => undefined, signIn: () => undefined },
    // Kept already, so the demo never asks the browser to keep a library it doesn't save.
    persistentStorage: { persisted: async () => true, persist: async () => undefined, estimate: async () => undefined },
    feedback: browserFeedback,
    openingNote: { read: () => undefined, write: () => undefined, clear: () => undefined },
    openingAddress: () => ({ savedProjects: false, firstProject: false }),
    // The demo opens at its fit on every visit.
    keptView: { read: () => undefined, write: () => undefined },
    pictureStore: memoryKeyed<Blob>(),
    fileWriter: browserFileWriter,
    linkedFiles: memoryKeyed(),
    sinceFiles: memorySinceFiles(),
    activityLog: memoryActivityLog(),
    projectLocks: soleProjectLocks,
    preparePicture,
    drawablePicture,
    // A Guest's, with no backend behind it: the demo's Menu has no Account section.
    account: memoryAccount(),
    shelfStore: memoryShelfStore(),
    deletedStore: memoryDeletedStore(),
  }
}
