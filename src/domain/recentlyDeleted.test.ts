import { describe, expect, it } from 'vitest'
import { daysLeft, deletedBytes, deletedId, expired, newestFirst, readDeleted, type DeletedItem } from './recentlyDeleted'
import type { SealedProject } from './sealedProject'
import type { Motif } from './shelf'

const DAY = 24 * 60 * 60 * 1000
const motif: Motif = { id: 'm1', name: 'Rose', technique: 'loom', gridSettings: {}, beadId: 'toho-cube-1.5mm', cells: [{ row: 0, column: 0, color: '#e63746' }], codes: {}, addedAt: 1 }
const project: SealedProject = { id: 'p1', name: 'Owl', createdAt: 1, updatedAt: 2, layerBeads: [3], beads: 3, stored: '{"layers":[]}' }
const gone = (deletedAt: number): DeletedItem => ({ kind: 'motif', deletedAt, motif })

describe('Recently deleted (ticket 1318)', () => {
  it('waits 7 days, then is over', () => {
    expect(expired(gone(0), 7 * DAY - 1)).toBe(false)
    expect(expired(gone(0), 7 * DAY)).toBe(true)
  })

  it('counts the days left in whole days, one at least while it waits', () => {
    expect(daysLeft(gone(0), 0)).toBe(7)
    expect(daysLeft(gone(0), DAY + 1)).toBe(6)
    expect(daysLeft(gone(0), 7 * DAY - 1)).toBe(1)
  })

  it('takes the id of the Project or the Motif, and the newest first', () => {
    expect(deletedId({ kind: 'project', deletedAt: 1, project })).toBe('p1')
    expect(deletedId(gone(1))).toBe('m1')
    expect(newestFirst([gone(1), gone(3), gone(2)]).map((item) => item.deletedAt)).toEqual([3, 2, 1])
  })

  it('sizes a Project by its stored JSON', () => {
    expect(deletedBytes({ kind: 'project', deletedAt: 1, project })).toBe(project.stored.length)
    expect(deletedBytes(gone(1))).toBe(JSON.stringify(motif).length)
  })

  it('reads what it stored, and drops what it cannot use', () => {
    const items: DeletedItem[] = [{ kind: 'project', deletedAt: 5, project }, gone(6)]
    expect(readDeleted(JSON.parse(JSON.stringify(items)))).toEqual(items)
    expect(readDeleted([null, 3, { kind: 'project', deletedAt: 1 }, { kind: 'motif', deletedAt: 1, motif: { id: 'x' } }, { kind: 'motif', motif }])).toEqual([])
    expect(readDeleted('nope')).toEqual([])
  })
})
