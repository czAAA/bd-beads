import { describe, expect, it } from 'vitest'
import { channelsOf, toCielab } from '../domain/color'
import { recordingContext } from '../testUtils/recordingContext'
import { drawFlatBead, PRINT_THEME, PROJECT_THEMES } from './beadLook'
import { canvasTheme } from './canvasBackgrounds'
import { fillTiles, gapColorOf, markLookAt, markLookOf, TILE_STEP_L, tileColorOf } from './tonalTiles'

describe('the tile color', () => {
  it.each([
    ['dark', 1, '#202020', '#2e2e2e'],
    ['dark', 2, '#0e0e0e', '#1c1c1c'],
    ['dark', 3, '#3b3e43', '#4a4d52'],
    ['light', 1, '#fafafa', '#e7e7e7'],
    ['light', 2, '#e6e3de', '#d4d1cc'],
    ['light', 3, '#cdcac4', '#bbb8b2'],
  ] as const)('gives the BeadBoard card\'s tile on %s background %i (%s → %s)', (theme, choice, background, tile) => {
    const look = canvasTheme(theme, choice)
    expect(look.canvas).toBe(background)
    expect(markLookOf(look)).toMatchObject({ color: tile, tiles: true })
  })

  it('steps a Custom color by the same rule, toward ink in the look it is drawn in, its hue kept', () => {
    for (const [custom, toward] of [['#2a3b5c', 1], ['#f0d8c0', -1]] as const) {
      const look = canvasTheme('light', 'custom', custom)
      const [from, to] = [toCielab(channelsOf(custom)), toCielab(channelsOf(markLookOf(look).color))]
      expect(to.l - from.l).toBeCloseTo(toward * TILE_STEP_L, 0)
      expect(Math.abs(to.a - from.a) + Math.abs(to.b - from.b)).toBeLessThan(1.5)
    }
  })
})

describe('markLookOf', () => {
  it('keeps the Position mark outline in high contrast and exports', () => {
    expect(markLookOf(PROJECT_THEMES.contrast)).toMatchObject({ color: PROJECT_THEMES.contrast.positionMark, tiles: false })
    expect(markLookOf(PRINT_THEME)).toMatchObject({ color: PRINT_THEME.positionMark, tiles: false })
  })

  it('keeps the outline in its own color where tiles are not shown: the draft look, a reference image', () => {
    const look = canvasTheme('light', 2)
    expect(markLookOf(look, false)).toMatchObject({ color: look.positionMark, tiles: false })
  })

  it("carries whether the theme's round beads touch, its own-color look, so an empty tile takes their shape (tickets 1252, 1344)", () => {
    expect(markLookOf(PROJECT_THEMES.dark)).toMatchObject({ ownColorRim: true })
    expect(markLookOf(PRINT_THEME).ownColorRim).toBe(false)
  })

  it("rounds a round bead's empty tile as the touching bead on screen, and as a pill in high contrast (ticket 1252)", () => {
    const cornerOfTile = (theme: typeof PRINT_THEME) => {
      const { context, named } = recordingContext()
      const mark = markLookOf(theme)
      fillTiles(context, [{ x: 0, y: 0, width: 20, height: 30, cornerRadius: 10 }], mark.color, mark)
      return named('arcTo')[0]!.args[4]
    }
    expect(cornerOfTile(PROJECT_THEMES.dark)).toBe(6)
    expect(cornerOfTile(PROJECT_THEMES.contrast)).toBeGreaterThan(9)
  })

  it.each([
    ['a square bead', 4],
    ['a round bead', 10],
  ])('gives the empty position of %s the very shape the painted bead is drawn in', (_, cornerRadius) => {
    const theme = PROJECT_THEMES.dark
    const cell = { x: 0, y: 0, width: 20, height: 22, cornerRadius }
    const tile = recordingContext()
    fillTiles(tile.context, [cell], '#2e2e2e', theme)
    const painted = recordingContext()
    drawFlatBead(painted.context, { ...cell, size: 20, color: '#c0392b', dimmed: false, deviceScale: 1, theme })
    // The painted bead's last shape is its body: x, y, width, height, radius.
    const [x, y, width, height, radius] = painted.named('roundRect').at(-1)!.args as number[]
    const arcs = tile.named('arcTo').map((call) => call.args as number[])
    expect(arcs).toHaveLength(4)
    expect(arcs.every((args) => args[4] === radius)).toBe(true)
    expect([Math.min(...arcs.map((args) => args[0]!)), Math.max(...arcs.map((args) => args[0]!))]).toEqual([x, x! + width!])
    expect([Math.min(...arcs.map((args) => args[1]!)), Math.max(...arcs.map((args) => args[1]!))]).toEqual([y, y! + height!])
  })

  it('gives a page laid beside the drawing the marks the renderer draws at its scale', () => {
    const look = PROJECT_THEMES.dark
    expect(markLookAt(look, 2).tiles).toBe(true)
    // Under 5 device px a bead, the draft look.
    expect(markLookAt(look, 0.2).tiles).toBe(false)
  })
})

describe('the calm gap', () => {
  it('lies between the Background and its tile, never on either, so the grid shows everywhere', () => {
    expect(gapColorOf('#202020')).toBe('#262626')
    expect(gapColorOf('#fafafa')).toBe('#f2f2f2')
    for (const background of ['#202020', '#fafafa', '#3a5f8c']) {
      expect(gapColorOf(background)).not.toBe(background)
      expect(gapColorOf(background)).not.toBe(tileColorOf(background))
    }
  })
})
