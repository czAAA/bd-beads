import { readShelf, type Motif, type Shelf } from '../domain/shelf'

// The Shelf on the device (spec 1284): one record in a database of its own beside the Project library, since a version of
// `openbeads` would be held back by a tab of an older build. Never throws.

export interface ShelfStore {
  /** The Motifs kept on this device; none where there are none or the device refuses. */
  read(): Promise<Motif[]>
  /** Changes the kept Shelf in one step, so two tabs never write over each other, and answers it with whether it was
   * kept; a refusing device answers `change` of `held`, not kept. */
  update(change: (kept: Shelf) => Shelf, held: Shelf): Promise<{ shelf: Shelf; kept: boolean }>
}

const SHELF_DATABASE = 'openbeads-shelf'
const STORE = 'shelf'
const RECORD = 'shelf'

function openDatabase(): Promise<IDBDatabase | undefined> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(undefined)
      const request = indexedDB.open(SHELF_DATABASE, 1)
      request.onupgradeneeded = () => void request.result.createObjectStore(STORE)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => resolve(undefined)
      request.onblocked = () => resolve(undefined)
    } catch {
      resolve(undefined)
    }
  })
}

let opening: Promise<IDBDatabase | undefined> | undefined

export const browserShelfStore: ShelfStore = {
  async read() {
    const db = await (opening ??= openDatabase())
    if (!db) return []
    return new Promise((resolve) => {
      try {
        const request = db.transaction(STORE, 'readonly').objectStore(STORE).get(RECORD)
        request.onsuccess = () => resolve(readShelf(request.result))
        request.onerror = () => resolve([])
      } catch {
        resolve([])
      }
    })
  },
  async update(change, held) {
    const refused = () => ({ shelf: change(held), kept: false })
    const db = await (opening ??= openDatabase())
    if (!db) return refused()
    return new Promise((resolve) => {
      try {
        const transaction = db.transaction(STORE, 'readwrite')
        const store = transaction.objectStore(STORE)
        const request = store.get(RECORD)
        let shelf: Shelf = []
        request.onsuccess = () => {
          shelf = change(readShelf(request.result))
          store.put([...shelf], RECORD)
        }
        transaction.oncomplete = () => resolve({ shelf, kept: true })
        transaction.onerror = () => resolve(refused())
        transaction.onabort = () => resolve(refused())
      } catch {
        resolve(refused())
      }
    })
  },
}

/** A Shelf kept in memory: the Homepage's demo's, and tests'. */
export function memoryShelfStore(start: Shelf = []): ShelfStore {
  let shelf = [...start]
  return {
    read: async () => [...shelf],
    update: async (change) => {
      shelf = [...change(shelf)]
      return { shelf, kept: true }
    },
  }
}
