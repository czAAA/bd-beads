import { readShelf, type Motif, type Shelf } from '../domain/shelf'
import { keptRecord } from './keptRecord'

// The Shelf on the device (spec 1284): one record in a database of its own beside the Project library, since a version of
// `openbeads` would be held back by a tab of an older build. Never throws.

export interface ShelfStore {
  /** The Motifs kept on this device; none where there are none or the device refuses. */
  read(): Promise<Motif[]>
  /** Changes the kept Shelf in one step, so two tabs never write over each other, and answers it with whether it was
   * kept; a refusing device answers `change` of `held`, not kept. */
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
