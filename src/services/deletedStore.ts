import { readDeleted, type DeletedItem } from '../domain/recentlyDeleted'
import { keptRecord, type KeptRecord } from './keptRecord'

// Recently deleted on the device (ticket 1318): one record in a database of its own, as the Shelf's. Never in a library file.

export type DeletedStore = KeptRecord<DeletedItem>

export const browserDeletedStore: DeletedStore = keptRecord('openbeads-deleted', 'deleted', 'deleted', readDeleted)

/** Recently deleted kept in memory: the demo's, and tests'. */
export function memoryDeletedStore(start: readonly DeletedItem[] = []): DeletedStore {
  let items = [...start]
  return {
    read: async () => [...items],
    update: async (change) => {
      items = [...change(items)]
      return { items, kept: true }
    },
  }
}
