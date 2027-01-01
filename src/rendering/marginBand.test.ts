import { describe, expect, it } from 'vitest'
import { BAND_ORDER, bandRowWidth, bandTools, type BandToolId } from './marginBand'

const ALL: readonly BandToolId[] = BAND_ORDER
const deps = (room: number, over: Partial<Parameters<typeof bandTools>[0]> = {}) => ({ tools: ALL, room, touch: false, ...over })

describe('which Frame tools stand on the band (MarginSheet card, ticket 1195)', () => {
  it('puts every tool on the band in its order, the Frame tools button always beside them (ticket 1220), where the row has the room', () => {
    expect(bandTools(deps(1000))).toEqual({ onBand: ALL, overflow: [] })
  })

  it('does the same on a coarse pointer', () => {
    expect(bandTools(deps(1000, { touch: true }))).toEqual({ onBand: ALL, overflow: [] })
  })

  it('takes tools off, the least used first and Edit Frame last, as the room shrinks', () => {
    const left = (room: number, touch = false) => bandTools(deps(room, { touch }))?.overflow
    const whole = bandRowWidth(ALL, true, false)
    const seen: (readonly BandToolId[] | undefined)[] = []
    for (let room = whole; room >= 0; room--) if (!seen.length || seen.at(-1)?.join() !== left(room)?.join()) seen.push(left(room))
    expect(seen.slice(0, -1).map((gone) => gone!.length)).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    expect(left(whole - 1)).toEqual(['remove'])
    expect(seen[3]).toEqual(['export', 'shelf', 'remove'])
    expect(seen[6]).toContain('rotate')
    expect(seen[6]).not.toContain('edit')
    expect(seen.at(-1)).toBeUndefined()
  })

  it('leaves out a tool the Frame does not offer, and never lists it in the menu', () => {
    const fit = bandTools(deps(1000, { tools: ['export', 'color', 'remove', 'edit'] }))
    expect(fit?.onBand).toEqual(['edit', 'export', 'color', 'remove'])
    expect(fit?.overflow).toEqual([])
  })

  it('stands the tools further apart on a coarse pointer, so fewer fit', () => {
    const room = bandRowWidth(ALL, true, false)
    expect(bandTools(deps(room))?.overflow).toEqual([])
    expect(bandTools(deps(room, { touch: true }))?.overflow.length).toBeGreaterThan(0)
  })

  it('has none where not even the menu button alone fits', () => {
    expect(bandTools(deps(bandRowWidth([], true, false) - 1))).toBeUndefined()
  })
})
