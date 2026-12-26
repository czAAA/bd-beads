import { describe, expect, it } from 'vitest'
import { BEAD_CATALOG } from './beads'
import { beadsPerGram } from './printGrams'

const delica = BEAD_CATALOG.find((bead) => bead.id === 'miyuki/delica/11-0')!
const round = BEAD_CATALOG.find((bead) => bead.id === 'toho/round/11-0')!

describe('beads in a gram (ticket 162)', () => {
  it('says how many beads make a gram, for the note', () => {
    expect(beadsPerGram(delica)).toBe(200)
    expect(beadsPerGram(round)).toBe(105)
    expect(beadsPerGram({ beadsPerKg: undefined })).toBeUndefined()
  })
})
