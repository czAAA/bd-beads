// @vitest-environment node
import { frameIdIn } from '../testUtils/frameId'
import { describe, expect, it } from 'vitest'
import { withColors } from '../domain/canvas'
import { createProject } from '../domain/createProject'
import { moveToRow } from '../domain/rowProgress'
import { rotateFrame } from '../domain/rotate'
import { LIGHT_THEME, type DrawingContext, type ProjectTheme } from './beadLook'
import { drawFrameEditing, drawRulers, type RulerDrawInput } from './rulerRenderer'
import { MARGIN_PX } from './marginSizes'
import { ROW_MOTION } from './rowMotion'
import { rulerLayout } from './rulers'
import { OPEN_SPACE } from './space'
import { surfaceView } from './surfaceView'
import { beadsOfLayer, frameOf } from '../domain/layerRecord'
import { withFrameSheet } from '../domain/frameSheet'
import { changeFrame } from '../domain/changeFrame'
import { withLayers } from '../testUtils/layerFields'
import { placedFrame } from '../domain/layerWeave'

/** A context that writes down each rectangle drawn with `roundRect`, the style it was stroked or filled in and its text. */
function fakeContext() {
  const strokes: { style: unknown; rect: number[] }[] = []
  const fills: { style: unknown; rect: number[] }[] = []
  const texts: string[] = []
  const textStyles: unknown[] = []
  let current: number[] = []
  const state = { strokeStyle: '', fillStyle: '' }
  const context = {
    setTransform: () => {},
    setLineDash: () => {},
    save: () => {},
    restore: () => {},
    translate: () => {},
    rotate: () => {},
    beginPath: () => {},
    arc: (...args: number[]) => {
      current = args
    },
    // A path of points (a hot corner's bracket) is written down as the points it passes.
    moveTo: (x: number, y: number) => {
      current = [x, y]
    },
    lineTo: (x: number, y: number) => {
      current = [...current, x, y]
    },
    arcTo: (x: number, y: number) => {
      current = [...current, x, y]
    },
    closePath: () => {},
    fillRect: () => {},
    roundRect: (...args: number[]) => {
      current = args
    },
    stroke: () => strokes.push({ style: state.strokeStyle, rect: current }),
    fill: () => fills.push({ style: state.fillStyle, rect: current }),
    fillText: (text: string) => {
      texts.push(text)
      textStyles.push(state.fillStyle)
    },
    set strokeStyle(value: string) {
      state.strokeStyle = value
    },
    set fillStyle(value: string) {
      state.fillStyle = value
    },
    lineWidth: 1,
    lineCap: 'butt',
    globalAlpha: 1,
    font: '',
    textAlign: '',
    textBaseline: '',
  } as unknown as DrawingContext
  return { context, strokes, fills, texts, textStyles }
}

const base = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 3, height: 3, unit: 'beads' } })
const surfaceAt = (zoom: number) => surfaceView({ space: OPEN_SPACE, technique: 'loom', rotation: 0, zoom, viewport: { width: 800, height: 600 } })

/** What the overlay hands drawRulers: the view's surface and the Ruler layout made for it. */
function drawn(project: RulerDrawInput['project'], { zoom, numbers, theme = LIGHT_THEME }: { zoom: number; numbers: boolean; theme?: ProjectTheme }): Pick<RulerDrawInput, 'project' | 'surface' | 'layout' | 'pixelRatio' | 'theme' | 'rowMarks'> {
  const surface = surfaceAt(zoom)
  return { project, surface, layout: rulerLayout(project, surface, { fontPx: 11, numbers }, frameIdIn(project)), pixelRatio: 1, theme, rowMarks: false }
}

describe('drawRulers', () => {
  const open = withFrameSheet(base, undefined, { frame: frameIdIn(base) })
  const twoPieces = withLayers(open, { beads: withColors({}, [0, 1, 2].flatMap((row) => [0, 1, 2].flatMap((column) => [{ row, column, color: '#ff0000' }, { row: row + 10, column: column + 10, color: '#00ff00' }]))) })

  it('draws every Piece rectangle `line-strong`, whichever Piece is being drawn', () => {
    const { context, strokes } = fakeContext()
    drawRulers(context, drawn(twoPieces as typeof base, { zoom: 1, numbers: true }), frameIdIn(twoPieces))

    expect(strokes.map((stroke) => stroke.style)).toEqual([LIGHT_THEME.pieceLine, LIGHT_THEME.pieceLine])
  })

  it('numbers the box round every bead of a layer whose Pieces are not counted yet, without its line (ticket 0716)', () => {
    const surface = surfaceAt(1)
    const pieces = { beads: beadsOfLayer(twoPieces, 'canvas'), touch: 1, areas: [{ row: 0, column: 0, rows: 13, columns: 13 }], named: [], uncounted: true as const }
    const layout = rulerLayout(twoPieces, surface, { fontPx: 11, numbers: true, pieces }, frameIdIn(twoPieces))
    const { context, strokes, texts } = fakeContext()

    drawRulers(context, { project: twoPieces, surface, layout, pixelRatio: 1, theme: LIGHT_THEME, rowMarks: false }, frameIdIn(twoPieces))

    expect(layout.boxes).toMatchObject([{ row: 0, column: 0, rows: 13, columns: 13, outlined: false }])
    expect(strokes).toHaveLength(0)
    expect(texts.length).toBeGreaterThan(0)
  })

  it('draws no Piece rectangle with Rulers off, and both rectangles and numbers with Rulers on', () => {
    const off = fakeContext()
    drawRulers(off.context, drawn(twoPieces as typeof base, { zoom: 1, numbers: false }), frameIdIn(twoPieces))
    expect(off.strokes).toHaveLength(0)
    expect(off.texts).toHaveLength(0)

    const on = fakeContext()
    drawRulers(on.context, drawn(twoPieces as typeof base, { zoom: 1, numbers: true }), frameIdIn(twoPieces))
    expect(on.strokes).toHaveLength(2)
    expect(on.texts.length).toBeGreaterThan(0)
  })

  it('still draws the Frame\'s line and numbers with Rulers off (ticket 1012)', () => {
    const { context, strokes, texts } = fakeContext()
    drawRulers(context, drawn(base, { zoom: 1, numbers: false }), frameIdIn(base))

    expect(strokes.map((stroke) => stroke.style)).toEqual([LIGHT_THEME.frameLine])
    expect(texts.length).toBeGreaterThan(0)
  })

  it('draws a Frame\'s numbers in the margin\'s greys and the Pieces around it in the Canvas\'s, the Pieces\' hidden with Rulers off (ticket 1012)', () => {
    const theme = { ...LIGHT_THEME, margin: { ...LIGHT_THEME.margin, ruler: '#111111', rulerStrong: '#222222' } }
    const beside = withLayers(twoPieces, { frame: { technique: 'loom' as const, row: 30, column: 30, rows: 3, columns: 3, beads: {} } })
    const on = fakeContext()
    drawRulers(on.context, { ...drawn(beside as typeof base, { zoom: 1, numbers: true }), theme }, frameIdIn(beside))
    expect(on.strokes.map((stroke) => stroke.style)).toEqual([theme.frameLine, theme.pieceLine, theme.pieceLine])
    expect(on.textStyles).toContain('#111111')
    expect(on.textStyles).toContain(theme.ruler)

    const off = fakeContext()
    drawRulers(off.context, { ...drawn(beside as typeof base, { zoom: 1, numbers: false }), theme }, frameIdIn(beside))
    expect(off.strokes.map((stroke) => stroke.style)).toEqual([theme.frameLine])
    expect(new Set(off.textStyles)).toEqual(new Set(['#111111']))
  })

  it('sets the Frame\'s numbers in the greys that read on its margin, and a Piece\'s in the Canvas\'s (ticket 0656)', () => {
    const theme = { ...LIGHT_THEME, margin: { ...LIGHT_THEME.margin, ruler: '#111111', rulerStrong: '#222222' } }
    const framed = fakeContext()
    drawRulers(framed.context, { ...drawn(withLayers(base, { frame: { ...frameOf(base)!, rows: 12, columns: 12 } }), { zoom: 1, numbers: true }), theme }, frameIdIn(base))
    expect(new Set(framed.textStyles)).toEqual(new Set(['#111111', '#222222']))

    const pieces = fakeContext()
    drawRulers(pieces.context, { ...drawn(twoPieces as typeof base, { zoom: 1, numbers: true }), theme }, frameIdIn(twoPieces))
    expect(pieces.textStyles.every((style) => style === LIGHT_THEME.ruler || style === LIGHT_THEME.rulerStrong)).toBe(true)
  })

  it('draws the Frame\'s line in `ink` and no Piece rectangles once there is a Frame', () => {
    const { context, strokes } = fakeContext()
    drawRulers(context, drawn(base, { zoom: 1, numbers: false }), frameIdIn(base))

    expect(strokes.map((stroke) => stroke.style)).toEqual([LIGHT_THEME.frameLine])
  })
})

describe('the Ruler dots', () => {
  const framed = withLayers(base, { frame: { technique: 'loom' as const, row: 0, column: 0, rows: 3, columns: 40, beads: {} } })
  const radii = (fills: { rect: number[] }[]) => fills.filter((fill) => fill.rect.length === 5).map((fill) => fill.rect[2])

  it('draw a small dot for every bead without a number, in the number colours', () => {
    const { context, fills } = fakeContext()
    drawRulers(context, drawn(framed, { zoom: 0.7, numbers: true }), frameIdIn(framed))

    expect(new Set(radii(fills))).toEqual(new Set([1]))
    expect(fills.filter((fill) => fill.rect.length === 5).every((fill) => fill.style === LIGHT_THEME.ruler)).toBe(true)
  })

  it('draw only bolder 5th-bead dots under 6px of bead pitch', () => {
    const { context, fills } = fakeContext()
    drawRulers(context, drawn(framed, { zoom: 0.1, numbers: true }), frameIdIn(framed))

    expect(radii(fills).length).toBeGreaterThan(0)
    expect(new Set(radii(fills))).toEqual(new Set([1.75]))
  })

  it('draw on a Frame with Rulers off (ticket 1012)', () => {
    const { context, fills } = fakeContext()
    drawRulers(context, drawn(framed, { zoom: 0.7, numbers: false }), frameIdIn(framed))

    expect(radii(fills).length).toBeGreaterThan(0)
  })
})

describe('the current pass\'s mark (MarginSheet and Rulers cards, ticket 0685)', () => {
  const marks = (fills: { style: unknown; rect: number[] }[]) => fills.filter((fill) => fill.style === LIGHT_THEME.marker)
  const holds = (rect: number[], point: { x: number; y: number }) => point.x > rect[0]! && point.x < rect[0]! + rect[2]! && point.y > rect[1]! && point.y < rect[1]! + rect[3]!
  const at = (project: RulerDrawInput['project'], sheet: 'full' | 'bare', { zoom = 1, numbers = true, rowMarks = true } = {}) => {
    // The Frame lies where it is placed, turned or not, so its beads stand apart on its rulers.
    const surface = surfaceView({ space: OPEN_SPACE, technique: 'loom', rotation: 0, zoom, viewport: { width: 800, height: 600 }, frame: placedFrame(project, frameIdIn(project)) })
    return { project, surface, layout: rulerLayout(project, surface, { fontPx: 11, numbers, sheet }, frameIdIn(project)), pixelRatio: 1, theme: LIGHT_THEME, rowMarks }
  }
  it('marks every row of a brick stitch Drop of 2 block on its numbers, not only the first', () => {
    const drop = createProject({ technique: 'brick', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' }, techniqueSettings: { brickDrop: 2 } })
    const { context, texts, fills } = fakeContext()
    drawRulers(context, at(drop, 'full'), frameIdIn(drop))
    expect(marks(fills)).toHaveLength(2)
    expect(texts).toEqual(expect.arrayContaining(['3', '4']))
  })
  it('sets the current row\'s number, on the left (ticket 1170), on a `marker` pill in the canvas\'s ink, and draws no triangle', () => {
    const input = at(moveToRow(base, 1, frameIdIn(base)), 'full')
    const { context, fills, texts, textStyles } = fakeContext()
    drawRulers(context, input, frameIdIn(input.project))

    const numbers = input.layout.labels.filter((label) => label.axis === 'row' && label.index === 1)
    expect(numbers).toHaveLength(1)
    expect(marks(fills)).toHaveLength(1)
    for (const number of numbers) expect(marks(fills).some((fill) => holds(fill.rect, number))).toBe(true)
    expect(textStyles.filter((_style, index) => texts[index] === '2')).toContain(LIGHT_THEME.canvas)
  })

  it('leaves a Piece\'s ruler number on the Frame\'s current line plain (ticket 1115)', () => {
    // A Piece well clear of the Frame and its margin, its rows running past the Frame's current line, row 11.
    const beside = withLayers(base, {
      frame: { ...frameOf(base)!, centre: undefined, row: 10, column: 0 },
      beads: withColors({}, [8, 9, 10, 11, 12, 13].map((row) => ({ row, column: 20, color: '#ff0000' }))),
    })
    const input = at(moveToRow(beside, 1, frameIdIn(beside)), 'full')
    const { context, fills } = fakeContext()
    drawRulers(context, input, frameIdIn(input.project))

    const pieceNumbers = input.layout.labels.filter((label) => label.kind === 'piece' && label.axis === 'row')
    expect(pieceNumbers.length).toBeGreaterThan(0)
    expect(marks(fills)).toHaveLength(1)
    for (const number of pieceNumbers) expect(marks(fills).some((fill) => holds(fill.rect, number))).toBe(false)
  })

  it('marks nothing with the Row progress look off, nor once every pass is done', () => {
    const off = fakeContext()
    drawRulers(off.context, at(moveToRow(base, 1, frameIdIn(base)), 'full', { rowMarks: false }), frameIdIn(base))
    expect(marks(off.fills)).toEqual([])
    expect(off.textStyles).not.toContain(LIGHT_THEME.canvas)

    const done = fakeContext()
    drawRulers(done.context, at(moveToRow(base, 3, frameIdIn(base)), 'full'), frameIdIn(base))
    expect(marks(done.fills)).toEqual([])
  })

  it('keeps the pass on its numbers with Rulers off, as the Frame\'s rulers stay (ticket 1012)', () => {
    const off = fakeContext()
    drawRulers(off.context, at(moveToRow(base, 1, frameIdIn(base)), 'full', { numbers: false }), frameIdIn(base))
    expect(off.texts).toContain('2')
    expect(marks(off.fills)).toHaveLength(1)
  })

  it('ticks the line where the full form shows no number of the pass: a Ruler step past it, and numbers a Frame turned a quarter as any other (ticket 0667)', () => {
    const turned = fakeContext()
    drawRulers(turned.context, at(rotateFrame(moveToRow(base, 1, frameIdIn(base)), frameIdIn(base))!, 'full'), frameIdIn(base))
    // A Frame lying turned numbers its passes as any other does (spec 1234): the pill stands on the number, no tick.
    expect(marks(turned.fills)).toHaveLength(1)
    expect(marks(turned.fills).map((fill) => fill.rect[2])).not.toEqual([MARGIN_PX.pass.tick])
    expect(turned.textStyles).toContain(LIGHT_THEME.canvas)

    // Under 50% only the end numbers are drawn, and the current row's whatever the step (ticket 1508).
    const skipped = fakeContext()
    drawRulers(skipped.context, at(moveToRow(base, 1, frameIdIn(base)), 'full', { zoom: 0.3 }), frameIdIn(base))
    expect(skipped.texts).toContain('2')
    expect(marks(skipped.fills)).toHaveLength(1)
    // The compact sheet of a zoomed-out Frame draws no numbers: the ticks mark the line.
    const compact = fakeContext()
    drawRulers(compact.context, at(moveToRow(base, 1, frameIdIn(base)), 'compact' as never, { zoom: 0.3 }), frameIdIn(base))
    expect(compact.texts).not.toContain('2')
    expect(marks(compact.fills)).toHaveLength(2)
  })

  it('marks nothing where the margin sheet is not, under a 31px band (ticket 0682)', () => {
    const { context, fills } = fakeContext()
    drawRulers(context, at(moveToRow(base, 1, frameIdIn(base)), 'bare', { zoom: 0.25 }), frameIdIn(base))
    expect(marks(fills)).toEqual([])
  })
})

describe('the marker gliding on after Row done (Rulers card, ticket 0730)', () => {
  const marks = (fills: { style: unknown; rect: number[] }[]) => fills.filter((fill) => fill.style === LIGHT_THEME.marker)
  const at = (project: RulerDrawInput['project'], sheet: 'full', glide: RulerDrawInput['glide'], zoom = 1) => {
    const surface = surfaceAt(zoom)
    return { project, surface, layout: rulerLayout(project, surface, { fontPx: 11, numbers: true, sheet }, frameIdIn(project)), pixelRatio: 1, theme: LIGHT_THEME, rowMarks: true, glide }
  }
  const centreY = (rect: number[]) => rect[1]! + rect[3]! / 2

  it('glides the pill from the number of the pass left toward the next one\'s, and rests on it once the glide is over', () => {
    const project = moveToRow(base, 2, frameIdIn(base))
    const numberY = (index: number) => at(project, 'full', undefined).layout.labels.find((label) => label.axis === 'row' && label.index === index)!.y
    const midway = fakeContext()
    drawRulers(midway.context, at(project, 'full', { from: 1, elapsed: ROW_MOTION.glide / 2 }), frameIdIn(base))
    expect(marks(midway.fills)).toHaveLength(1)
    for (const pill of marks(midway.fills)) {
      expect(centreY(pill.rect)).toBeGreaterThan(numberY(1))
      expect(centreY(pill.rect)).toBeLessThan(numberY(2))
    }

    const over = fakeContext()
    drawRulers(over.context, at(project, 'full', { from: 1, elapsed: ROW_MOTION.glide }), frameIdIn(base))
    for (const pill of marks(over.fills)) expect(centreY(pill.rect)).toBeCloseTo(numberY(2))
  })

  it('fades the pill out where it was once every pass is done', () => {
    const { context, fills } = fakeContext()
    drawRulers(context, at(moveToRow(base, 3, frameIdIn(base)), 'full', { from: 2, elapsed: ROW_MOTION.markFade / 2 }), frameIdIn(base))
    expect(marks(fills)).toHaveLength(1)
    const gone = fakeContext()
    drawRulers(gone.context, at(moveToRow(base, 3, frameIdIn(base)), 'full', { from: 2, elapsed: ROW_MOTION.markFade }), frameIdIn(base))
    expect(marks(gone.fills)).toEqual([])
  })
})

describe('drawFrameEditing (MarginSheet card, ticket 0657)', () => {
  const frame = { row: 0, column: 0, rows: 3, columns: 3 }
  const accent = (marks: { style: unknown; rect: number[] }[]) => marks.filter((mark) => mark.style === LIGHT_THEME.accent)

  it('draws an accent bracket at each corner of the Frame\'s line and a bar at each edge\'s middle, with the size tooltip', () => {
    const { context, strokes, fills, texts } = fakeContext()
    drawFrameEditing(context, { frame, surface: surfaceAt(1), pixelRatio: 1, theme: LIGHT_THEME, touch: false, tooltip: '3×3 ≈ 0.5 × 0.5 cm' })

    expect(accent(strokes)).toHaveLength(4)
    const bars = accent(fills)
    expect(bars).toHaveLength(4)
    expect(bars.map((bar) => [bar.rect[2], bar.rect[3]])).toEqual([[12, 4], [4, 12], [12, 4], [4, 12]])
    expect(texts).toEqual(['3×3 ≈ 0.5 × 0.5 cm'])
  })

  it('draws no size tooltip when it is empty (the Rulers toggle is off)', () => {
    const { context, fills, texts } = fakeContext()
    drawFrameEditing(context, { frame, surface: surfaceAt(1), pixelRatio: 1, theme: LIGHT_THEME, touch: false, tooltip: '' })

    expect(fills).toHaveLength(4)
    expect(texts).toEqual([])
  })

  it('draws the four corners alone on touch', () => {
    const { context, strokes, fills } = fakeContext()
    drawFrameEditing(context, { frame, surface: surfaceAt(1), pixelRatio: 1, theme: LIGHT_THEME, touch: true, tooltip: '' })

    expect(accent(strokes)).toHaveLength(4)
    expect(fills).toEqual([])
  })

  it('grows the corner under the pointer on a 32px disc, its arms 18px, and sets the size tooltip beside it', () => {
    const { context, strokes, fills } = fakeContext()
    const surface = surfaceAt(1)
    drawFrameEditing(context, { frame, surface, pixelRatio: 1, theme: LIGHT_THEME, touch: false, tooltip: '3×3 ≈ 0.5 × 0.5 cm', hot: 'bottom-right' })

    const box = surface.frameBox(frame)
    const corner = { x: box.x + box.width, y: box.y + box.height }
    const disc = fills.find((fill) => fill.rect.length === 5 && fill.rect[2] === 16)!
    expect(disc.rect.slice(0, 2)).toEqual([corner.x, corner.y])
    // The hot bracket: its arms run 18px from its corner, 5px outside the line (3px clear, half its 4px stroke).
    const hot = strokes.find((stroke) => stroke.rect.includes(corner.x + 5) && stroke.rect.includes(corner.y + 5 - 18))!
    expect(hot).toBeDefined()
    // The tooltip stands out from the Frame, right of and below the disc.
    const tip = fills.at(-1)!
    expect(tip.rect[0]).toBe(corner.x + 16)
    expect(tip.rect[1]).toBe(corner.y + 16)
  })
})

describe('the current pass\'s mark on a Fringe earring (ticket 1371)', () => {
  const made = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } })
  const open = withFrameSheet(made, undefined, { frame: frameIdIn(made) })
  const settings = { topWidth: 6, topRows: 4, fringeStyle: 'straight', fringeLength: 9 } as const
  const placed = changeFrame(open, { custom: { shape: 'fringeEarring', settings, centre: { row: 20, column: 30 }, weave: { technique: 'brick' } } }, frameIdIn(open))
  if (placed.kind !== 'changed') throw new Error(placed.kind)
  const earring = placed.project
  const ref = frameIdIn(earring)

  /** The ruler numbers on a `marker` pill at a pass, each by its axis. */
  function marked(project: typeof earring, pass: number) {
    const at = moveToRow(project, pass, ref)
    const surface = surfaceView({ space: OPEN_SPACE, technique: 'loom', frame: placedFrame(at, ref)!, rotation: 0, zoom: 1 })
    const layout = rulerLayout(at, surface, { fontPx: 11, numbers: true }, ref)
    const { context, fills, texts, textStyles } = fakeContext()
    drawRulers(context, { project: at, surface, layout, pixelRatio: 1, theme: LIGHT_THEME, rowMarks: true }, ref)
    const pills = fills.filter((fill) => fill.style === LIGHT_THEME.marker).map(({ rect: [x, y, width, height] }) => ({ x: x! + width! / 2, y: y! + height! / 2 }))
    return { layout, pills, numbers: texts.filter((_, i) => textStyles[i] === LIGHT_THEME.canvas) }
  }

  // The top's base row is the first woven, however it lies (ticket 1508); the 6th pass is the second strand.
  it.each([['upright', earring, '1'], ['turned', rotateFrame(earring, ref)!, '1']] as const)('is on the top\'s ruler for a top row and the strand ruler for a strand, %s', (_name, project, base) => {
    for (const [pass, axis, number] of [[0, 'row', base], [5, 'column', '2']] as const) {
      const { layout, pills, numbers } = marked(project, pass)
      expect(numbers).toEqual([number])
      const label = layout.labels.find((each) => Math.abs(each.x - pills[0]!.x) < 0.5 && Math.abs(each.y - pills[0]!.y) < 0.5)!
      expect(label.axis).toBe(axis)
    }
  })

  it.each([0, 1])('is on every row of a 2-drop top\'s block, and on the one row of a short one, turned %i quarters (ticket 1438)', (turns) => {
    const placed = changeFrame(open, { custom: { shape: 'fringeEarring', settings: { ...settings, topRows: 5 }, centre: { row: 20, column: 30 }, weave: { technique: 'brick', techniqueSettings: { brickDrop: 2 } } } }, ref)
    if (placed.kind !== 'changed') throw new Error(placed.kind)
    const project = turns ? rotateFrame(placed.project, ref)! : placed.project
    const shown = [0, 1, 2, 3].map((pass) => marked(project, pass).numbers.map(Number).sort())
    // Numbered from the base row, however it lies (ticket 1508); the 4th pass is the first strand.
    expect(shown).toEqual([[1, 2], [3, 4], [5], [1]])
  })

  describe('on a Looped fringe (ticket 1437)', () => {
    const looped = changeFrame(open, { custom: { shape: 'fringeEarring', settings: { topWidth: 7, topRows: 7, fringeStyle: 'looped', loopDrop: 1 }, centre: { row: 20, column: 30 }, weave: { technique: 'brick' } } }, ref)
    if (looped.kind !== 'changed') throw new Error(looped.kind)
    const drawn = (pass: number, glide?: RulerDrawInput['glide'], numbered = true, project = looped.project) => {
      const at = moveToRow(project, pass, ref)
      const surface = surfaceView({ space: OPEN_SPACE, technique: 'loom', frame: placedFrame(at, ref)!, rotation: 0, zoom: 1 })
      const layout = rulerLayout(at, surface, { fontPx: 11, numbers: true }, ref)
      const recorded = fakeContext()
      drawRulers(recorded.context, { project: at, surface, layout: numbered ? layout : { ...layout, labels: [] }, pixelRatio: 1, theme: LIGHT_THEME, rowMarks: true, glide }, ref)
      return { layout, surface, ...recorded, pills: recorded.fills.filter((fill) => fill.style === LIGHT_THEME.marker).map(({ rect }) => rect) }
    }

    // Its 7 rows, then loop by loop: the second is the 9th pass, its middle strand the 11th.
    it.each([['upright', looped.project], ['turned', rotateFrame(looped.project, ref)!]])('is on both ends of the current loop, and once on the middle strand, %s', (_name, project) => {
      const { texts, textStyles, pills } = drawn(8, undefined, true, project)
      expect(texts.filter((_, i) => textStyles[i] === LIGHT_THEME.canvas)).toEqual(['2', '2'])
      expect(pills).toHaveLength(2)
      expect(drawn(10, undefined, true, project).pills).toHaveLength(1)
    })

    it('is a tick over each end where the loop has no number', () => {
      const { pills, layout } = drawn(8, undefined, false)
      const { shown, ends } = layout.boxes.find(({ loops }) => loops)!.loops!
      expect(pills.map(([x, , width]) => x! + width! / 2)).toEqual([1, 5].map((column) => ends[column]!.x))
      for (const [, y, , height] of pills) expect(y! + height!).toBeCloseTo(shown.y)
    })

    it('comes back from the middle strand to both ends of the loop round it', () => {
      const { layout, pills } = drawn(9, { from: 10, elapsed: ROW_MOTION.glide / 2 })
      const [left, right] = layout.labels.filter(({ axis, text }) => axis === 'column' && text === '3').map(({ x }) => x).sort((a, b) => a - b)
      const xs = pills.map(([x, , width]) => x! + width! / 2)
      // One on its way from the middle strand to its end, the other already at rest on its own.
      expect(xs).toHaveLength(2)
      expect(xs.filter((x) => Math.abs(x - left!) < 0.5 || Math.abs(x - right!) < 0.5)).toHaveLength(1)
      expect(xs.every((x) => x > left! - 0.5 && x < right! + 0.5)).toBe(true)
    })
  })

  it('is a tick at the strand\'s own first bead where a strand in a Diamond top\'s notch has no number, none across the diamond (ticket 1433)', () => {
    const diamond = changeFrame(open, { custom: { shape: 'fringeEarring', settings: { topWidth: 9, topRows: 9, topShape: 'diamond', fringeStyle: 'v', fringeLength: 30 }, centre: { row: 20, column: 30 }, weave: { technique: 'brick' } } }, ref)
    if (diamond.kind !== 'changed') throw new Error(diamond.kind)
    // Its 17 rows, then the strands: the fifth is the middle one.
    const at = moveToRow(diamond.project, 21, ref)
    const surface = surfaceView({ space: OPEN_SPACE, technique: 'loom', frame: placedFrame(at, ref)!, rotation: 0, zoom: 1 })
    const layout = { ...rulerLayout(at, surface, { fontPx: 11, numbers: true }, ref), labels: [] }
    const { context, fills } = fakeContext()
    drawRulers(context, { project: at, surface, layout, pixelRatio: 1, theme: LIGHT_THEME, rowMarks: true }, ref)
    const ticks = fills.filter((fill) => fill.style === LIGHT_THEME.marker).map(({ rect }) => rect)
    const first = surface.beadBox({ row: 8, column: 20_004, rows: 1, columns: 1 }, ref)
    expect(ticks).toHaveLength(1)
    expect(ticks[0]![1]! + ticks[0]![3]!).toBeCloseTo(first.y)
  })
})

