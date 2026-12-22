// A database of its own: a version of `openbeads` would be held back by a tab of an older build. Never throws.

export interface KeptRecord<T> {
  read(): Promise<T[]>
  /** In one step, so two tabs never write over each other. A refusing device answers `change` of `held`, not kept. */
  update(change: (kept: readonly T[]) => readonly T[], held: readonly T[]): Promise<{ items: readonly T[]; kept: boolean }>
}

/** `parse` makes sense of whatever is there. */
export function keptRecord<T>(database: string, store: string, record: string, parse: (stored: unknown) => T[]): KeptRecord<T> {
  let opening: Promise<IDBDatabase | undefined> | undefined
  const openDatabase = () =>
    new Promise<IDBDatabase | undefined>((resolve) => {
      try {
        if (typeof indexedDB === 'undefined') return resolve(undefined)
        const request = indexedDB.open(database, 1)
        request.onupgradeneeded = () => void request.result.createObjectStore(store)
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => resolve(undefined)
        request.onblocked = () => resolve(undefined)
      } catch {
        resolve(undefined)
      }
    })

  return {
    async read() {
      const db = await (opening ??= openDatabase())
      if (!db) return []
      return new Promise((resolve) => {
        try {
          const request = db.transaction(store, 'readonly').objectStore(store).get(record)
          request.onsuccess = () => resolve(parse(request.result))
          request.onerror = () => resolve([])
        } catch {
          resolve([])
        }
      })
    },
    async update(change, held) {
      const refused = () => ({ items: change(held), kept: false })
      const db = await (opening ??= openDatabase())
      if (!db) return refused()
      return new Promise((resolve) => {
        try {
          const transaction = db.transaction(store, 'readwrite')
          const objects = transaction.objectStore(store)
          const request = objects.get(record)
          let items: readonly T[] = []
          request.onsuccess = () => {
            items = change(parse(request.result))
            objects.put([...items], record)
          }
          transaction.oncomplete = () => resolve({ items, kept: true })
          transaction.onerror = () => resolve(refused())
          transaction.onabort = () => resolve(refused())
        } catch {
          resolve(refused())
        }
      })
    },
  }
}
