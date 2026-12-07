// One list kept on the device as one record in a database of its own beside the Project library (spec 1284, ticket 1318):
// the Shelf and Recently deleted. A version of `openbeads` would be held back by a tab of an older build. Never throws.

export interface KeptRecord<T> {
  /** What is kept; none where there is nothing or the device refuses. */
  read(): Promise<T[]>
  /** Changes the kept list in one step, so two tabs never write over each other, and answers it with whether it was
   * kept; a refusing device answers `change` of `held`, not kept. */
  update(change: (kept: readonly T[]) => readonly T[], held: readonly T[]): Promise<{ items: readonly T[]; kept: boolean }>
}

/** A record of `database`'s object store `store` under `record`, read through `parse` (it makes sense of whatever is there). */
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
