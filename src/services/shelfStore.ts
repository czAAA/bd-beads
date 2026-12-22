import { readShelf, type Motif, type Shelf } from '../domain/shelf'
import { keptRecord } from './keptRecord'

// A database of its own: a version of `openbeads` would be held back by a tab of an older build. Never throws.

export interface ShelfStore {
  /** None also when the device refuses. */
  read(): Promise<Motif[]>
  /** In one step, so two tabs never write over each other. A refusing device answers `change` of `held`, not kept. */
  update(change: (kept: Shelf) => Shelf, held: Shelf): Promise<{ shelf: Shelf; kept: boolean }>
}

const shelf = keptRecord('openbeads-shelf', 'shelf', 'shelf', readShelf)

export const browserShelfStore: ShelfStore = {
  read: shelf.read,
  update: async (change, held) => {
    const { items, kept } = await shelf.update(change, held)
    return { shelf: items, kept }
  },
}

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
