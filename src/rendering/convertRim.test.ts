import { describe, expect, it } from 'vitest'
import { drawPatches, type PatchLook } from './convertRim'

/** Every rect filled, with its color. */
function drawn(gap?: number) {
  const rects: [string, number, number, number, number][] = []
  const context = {
    fillStyle: '',
    setTransform: () => {},
    fillRect(this: { fillStyle: string }, x: number, y: number, width: number, height: number) {
      rects.push([this.fillStyle, x, y, width, height])
    },
  }
  const look: PatchLook = { place: { x: 0, y: 0, cell: { width: 10, height: 20 } }, pixelRatio: 1, rim: 2, rimColor: 'rim', fill: 'grey', board: 'board', gap }
  // Two marked beads side by side on one row.
  drawPatches(context as unknown as CanvasRenderingContext2D, { marked: Uint8Array.of(1, 1), columns: 2, rows: 1, down: false, shifts: Uint8Array.of(0) }, look)
  return (color: string) => rects.filter(([fill]) => fill === color).map(([, ...rect]) => rect)
}

describe('a hovered color’s patches (ticket 1356)', () => {
  it('puts the board under tiles a gap apart, then one rim round both beads', () => {
    const of = drawn(2)
    expect(of('board')).toEqual([[0, 0, 20, 20]])
    expect(of('grey')).toEqual([[1, 1, 8, 18], [11, 1, 8, 18]])
    // Top, bottom, left and right, each 2 wide and centred on the beads' edge: nothing between the two.
    expect(of('rim').sort()).toEqual([[-1, -1, 2, 22], [-1, -1, 22, 2], [-1, 19, 22, 2], [19, -1, 2, 22]].sort())
  })

  it('fills a run as one rect in the draft look, whose beads leave no gap', () => {
    const of = drawn()
    expect(of('board')).toEqual([])
    expect(of('grey')).toEqual([[0, 0, 20, 20]])
  })
})
