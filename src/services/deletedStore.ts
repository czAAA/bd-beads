import { readDeleted, type DeletedItem } from '../domain/recentlyDeleted'
import { keptRecord, type KeptRecord } from './keptRecord'

// A database of its own, never in a library file.

export type DeletedStore = KeptRecord<DeletedItem>

export const browserDeletedStore: DeletedStore = keptRecord('openbeads-deleted', 'deleted', 'deleted', readDeleted)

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
