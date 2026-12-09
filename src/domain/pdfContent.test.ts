import { describe, expect, it } from 'vitest'
import { PdfContent } from './pdfContent'

/** A path's points `[x, y]` in page points from the top left, read back from its operators on a `height` page. */
function pointsOf(operators: string, height: number): [number, number][] {
  const numbers = operators.replace(/\b[a-zA-Z]+\b/g, ' ').trim().split(/\s+/).map(Number)
  const points: [number, number][] = []
  for (let index = 0; index + 1 < numbers.length; index += 2) points.push([numbers[index]!, height - numbers[index + 1]!])
  return points
}

describe('a rounded rectangle turned round its centre (ticket 1344)', () => {
  it('lies a quarter turn round its centre, a 20 × 10 box standing 10 wide and 20 tall', () => {
    const content = new PdfContent(100)
    content.roundRect(0, 0, 20, 10, 3, { stroke: '#000000', lineWidth: 1 }, Math.PI / 2)
    const path = content.toString().split('\n').at(-1)!
    const points = pointsOf(path.replace(/ S$/, ''), 100)
    const xs = points.map(([x]) => x)
    const ys = points.map(([, y]) => y)

    expect(Math.min(...xs)).toBeCloseTo(5, 2)
    expect(Math.max(...xs)).toBeCloseTo(15, 2)
    expect(Math.min(...ys)).toBeCloseTo(-5, 2)
    expect(Math.max(...ys)).toBeCloseTo(15, 2)
  })

  it('draws the same path unturned as with no angle', () => {
    const [plain, turned] = [new PdfContent(100), new PdfContent(100)]
    plain.roundRect(4, 6, 20, 10, 3, { fill: '#ff0000' })
    turned.roundRect(4, 6, 20, 10, 3, { fill: '#ff0000' }, 0)
    expect(turned.toString()).toBe(plain.toString())
  })
})
