import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { recordingContext } from '../testUtils/recordingContext'
import { DEFAULT_THEME } from './beadLook'
import { drawLanding, drawTakenPlaces, HELD_FRAME } from './heldFrame'

const sheet = { x: 40, y: 10, width: 100, height: 80, radius: 12 }

describe('a Frame carried over others (ticket 1476)', () => {
  it('tints every other sheet with `danger`, the one it is over the more, and clears all that under itself', () => {
    const { context, calls, named } = recordingContext()
    const far = { x: 300, y: 0, width: 60, height: 60, radius: 12, met: false }
    drawTakenPlaces(context, { sheet, taken: [{ ...sheet, x: 0, met: true }, far] }, 1, DEFAULT_THEME)
    const [met, free] = named('fill')
    expect([met!.fillStyle, free!.fillStyle]).toEqual([DEFAULT_THEME.danger, DEFAULT_THEME.danger])
    expect(met!.globalAlpha).toBeGreaterThan(free!.globalAlpha)
    expect(named('clearRect').map(({ args }) => args)).toEqual([[40, 10, 100, 80]])
    expect(calls.at(-1)!.name).toBe('clearRect')
  })

  it('outlines where it will land in `accent`, inside the edge of that sheet', () => {
    const { context, named } = recordingContext()
    drawLanding(context, sheet, 1, DEFAULT_THEME)
    expect(named('stroke').map(({ strokeStyle }) => strokeStyle)).toEqual([DEFAULT_THEME.accent])
    expect(named('roundRect')[0]!.args).toEqual([41, 11, 98, 78, 11])
  })

  it.each(['src/styles/design-values.css', 'docs/design/system/components/bundle.css'])('has the sizes of the Frame card in %s', (path) => {
    const css = readFileSync(resolve(__dirname, '../..', path), 'utf8')
    const value = (name: string) => css.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1]
    expect([value('--frame-taken-fill'), value('--frame-taken-met-fill'), value('--frame-landing-width')]).toEqual([`${HELD_FRAME.taken}`, `${HELD_FRAME.met}`, `${HELD_FRAME.landingPx}px`])
  })
})
