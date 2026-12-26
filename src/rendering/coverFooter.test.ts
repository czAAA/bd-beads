import { describe, expect, it } from 'vitest'
import { COVER_URL, inLogo } from './coverFooter'
import { markCurves } from './printPages'
import { qrMatrix } from './qrCode'

/** The signed-off code as the prototype drew and decoded it, the cells cleared for the logo as dots (ticket 1522). */
const SIGNED_OFF = `
11111110011111100101101111111
10000010100111010010101000001
10111010111011110101101011101
10111010100110001110001011101
10111010111000111010001011101
10000010100011000110001000001
11111110101010101010101111111
00000000000000100100000000000
00100111110010011101110111110
01111001001011001000101101011
1111111100.........0110100101
1000110010.........1101111000
1010111110.........0011001010
0010100100.........1101001001
0001011110.........1011001101
1111100111.........1111001001
0011101101.........0101100011
0010110000.........0001000001
11100110110.......01000000101
00011001000011101100111001010
11110011111001110000111111001
00000000111110111100100011001
11111110111001101110101011101
10000010101110101001100011001
10111010000000011111111110000
10111010010010110001100111010
10111010100011100100010011111
10000010011010010110111001000
11111110011010010110100110001
`

describe("the Cover page's QR code", () => {
  it('is the signed-off matrix around the cells the logo clears', () => {
    const drawn = qrMatrix(COVER_URL).map((row, r) => row.map((dark, c) => (inLogo(r, c) ? '.' : dark ? '1' : '0')).join(''))

    expect(drawn).toEqual(SIGNED_OFF.trim().split('\n'))
  })
})

describe("the logo's curves for the PDF", () => {
  it("are the mark's two threads and three beads, placed and sized", () => {
    const [left, , top] = markCurves(10, 20, 96)
    const rounded = (points: readonly (readonly number[])[]) => points.map((point) => point.map((value) => Math.round(value * 100) / 100))

    expect(markCurves(0, 0, 48)).toHaveLength(5)
    // "M6.16 28V16C6.16 11 35.84 8 40.84 3": the straight part as a cubic with its control points on its ends.
    expect(rounded(left!)).toEqual([[22.32, 76], [22.32, 76], [22.32, 52], [22.32, 52], [22.32, 42], [81.68, 36], [91.68, 26]])
    // The top bead, a circle of four cubics that closes where it starts.
    expect(top).toHaveLength(13)
    expect(rounded([top![0]!, top![12]!])).toEqual([[64.8, 37.6], [64.8, 37.6]])
  })
})
