import { frameIdIn, FRAME_ID } from '../testUtils/frameId'
import { describe, expect, it } from 'vitest'
import { findBead } from './beads'
import { beadCount } from './canvas'
import { changeFrame, turnedCustomFrame, type FrameChangeResult } from './changeFrame'
import { FRAME_SHAPE_IDS, frameShapeOf, frameLayoutOf, settingsOf, settingValuesOf, techniquesOf, type FrameSettings } from './frameShape'
import { createProject } from './createProject'
import { weaveOf } from './layerWeave'
import { beadCell, TECHNIQUES, withCell } from './weave'
import {
  designSizes,
  placedStarter,
  STARTER_BEAD_ID,
  STARTER_CATEGORIES,
  starterBeadCount,
  starterById,
  starterFrameSize,
  starterMeasure,
  starterProject,
  starterSizeRanges,
  sizesWith,
  usRingSize,
  type StarterManifest,
} from './starters'
import { beadsOfLayer, canvasOf, frameOf, withBackground } from './layerRecord'
import { withTableTurned } from './framePlacement'
import { STARTER_DELICA_HEX } from './starterDesigns/starterColors'
import { frameGeometryOf } from './layers'
import { laidFrame } from './frameOrientation'
import { rotateCanvas } from './rotate'
import { frameSheetOf, layersView, withLayers } from '../testUtils/layerFields'
import { placeOf } from '../testUtils/placeOf'

const beadId = 'miyuki/delica/11-0'
const delica = findBead(beadId)!
const allStarters = STARTER_CATEGORIES.flatMap((category) => category.starters)
const asDesigned = (id: Parameters<typeof starterById>[0]) => ({ sizes: designSizes(starterById(id)) })

describe('the Starter registry', () => {
  it('has the Shapes, Earrings, Rings and Bands, each with its best design', () => {
    expect(STARTER_CATEGORIES.map((category) => [category.id, category.best.id])).toEqual([
      ['shapes', 'star'],
      ['earrings', 'vFringe'],
      ['rings', 'ringChevrons'],
      ['bands', 'bandDiamonds'],
    ])
    expect(STARTER_CATEGORIES[0]!.starters.map((starter) => starter.id)).toEqual(['triangle', 'warpedSquare', 'kite', 'star', 'kaleidocycle'])
    expect(STARTER_CATEGORIES[1]!.starters.map((starter) => starter.id)).toEqual(['straightFringe', 'vFringe', 'longV', 'loopedFringe', 'diamondTop', 'slantedFringe', 'arrowheadTop', 'longDiamond'])
    expect(STARTER_CATEGORIES[2]!.starters.map((starter) => starter.id)).toEqual(['ringStripes', 'ringChevrons', 'ringDiamonds', 'ringPlaid'])
    expect(STARTER_CATEGORIES[3]!.starters.map((starter) => starter.id)).toEqual(['bandStripes', 'bandChevrons', 'bandDiamonds', 'bandPlaid'])
  })

  it('makes each design for its own size: a Triangle of 10 rounds holds 165 beads, a Warped Square of 8 holds 144', () => {
    expect(designSizes(starterById('triangle'))).toEqual({ rounds: 10 })
    expect(starterBeadCount(starterById('triangle'), asDesigned('triangle'), delica)).toBe(165)
    expect(starterBeadCount(starterById('warpedSquare'), asDesigned('warpedSquare'), delica)).toBe(144)
  })

  it('estimates a Kite of 15, 21 and 30 rows at 128, 242 and 480 beads, about as wide as it is tall (ticket 0874)', () => {
    const kite = starterById('kite')
    const estimates = [15, 21, 30].map((rows) => {
      const choice = { sizes: { rows } }
      const measure = starterMeasure(kite, choice, delica)
      return [starterBeadCount(kite, choice, delica), measure.shape === 'frame' && Math.round(measure.widthMm), measure.shape === 'frame' && Math.round(measure.heightMm)]
    })
    expect(estimates).toEqual([
      [128, 23, 23],
      [242, 31, 33],
      [480, 42, 46],
    ])
  })

  it('measures a Star of Part size 10 in Delica 11/0 about 5 cm across, as a MiniStar is (ticket 0875)', () => {
    const { widthMm } = starterMeasure(starterById('star'), { sizes: { partSize: 10 } }, delica) as { widthMm: number }
    // The bead centres span 36.8 bead widths; the box adds half a bead's diagonal each side.
    expect(widthMm).toBeGreaterThan(48)
    expect(widthMm).toBeLessThan(51)
  })

  for (const starter of allStarters) {
    it(`lays the ${starter.id} pattern on every position of its Frame, in its four Delica colors and nowhere beyond it`, () => {
      const project = starterProject(starter, { name: 'Piece', beadId, ...asDesigned(starter.id) })
      const beads = frameOf(project)!.beads
      const layout = frameLayoutOf({ shape: starter.shape, settings: { ...designSizes(starter), ...(starter.fringeStyle ? { fringeStyle: starter.fringeStyle } : {}), ...(starter.topShape ? { topShape: starter.topShape } : {}), ...(starter.pair ? { pair: true } : {}) } as FrameSettings, ...withCell(starter.weave, beadCell(delica, starter.weave.technique)) })
      const { rows, columns } = starterFrameSize(starter, { sizes: designSizes(starter) }, delica)
      const positions = layout ? layout.positions : Array.from({ length: rows * columns }, (_unused, index) => ({ row: Math.floor(index / columns), column: index % columns }))
      expect(beadCount(beads)).toBe(positions.length)
      const colors = new Set(Object.values(STARTER_DELICA_HEX))
      for (const { row, column } of positions) expect(colors.has(beads[row]?.[column] ?? '')).toBe(true)
    })

    it(`keeps every size of ${starter.id} on a range its default is inside, with a stepper that can always move`, () => {
      for (const { default: size, min, max } of starter.sizes) expect(size >= min && size <= max).toBe(true)
    })
  }
})

describe('the Starter manifests (ticket 0633)', () => {
  const files = import.meta.glob<StarterManifest>('../data/starters/*.starter.json', { eager: true, import: 'default' })
  const manifests = Object.entries(files).map(([path, manifest]) => ({ file: path.split('/').pop()!, manifest }))

  it('lists every manifest in one category, once, each under its own file name', () => {
    for (const { file, manifest } of manifests) expect(file, 'its file name').toBe(`${manifest.id}.starter.json`)
    expect(allStarters.map((starter) => starter.id).sort(), 'listed once each').toEqual(manifests.map(({ manifest }) => manifest.id).sort())
    for (const category of STARTER_CATEGORIES) expect(category.starters, `${category.id}'s best`).toContain(category.best)
  })

  it('names each pattern and its palette by role in Delica codes the catalog has (ticket 1336)', () => {
    for (const starter of allStarters) {
      expect(['fox', 'ombre', 'ombreTurning', 'stripes', 'chevrons', 'diamonds', 'plaid'], starter.id).toContain(starter.pattern)
      const codes = Object.values(starter.palette)
      expect(codes.length, starter.id).toBeGreaterThanOrEqual(3)
      expect(codes.length, starter.id).toBeLessThanOrEqual(5)
      for (const code of codes) expect(STARTER_DELICA_HEX[code], `${starter.id} ${code}`).toMatch(/^#[0-9a-f]{6}$/)
    }
  })

  for (const starter of allStarters) {
    it(`gives the ${starter.id} Starter a known Frame shape or none, one Weave its shape supports, and the sizes its measuring rule reads`, () => {
      const custom = frameShapeOf(starter)
      if (starter.shape) expect(FRAME_SHAPE_IDS).toContain(starter.shape)
      expect(TECHNIQUES).toContain(starter.weave.technique)
      expect(techniquesOf(starter), 'its shape supports its Technique').toContain(starter.weave.technique)
      const ids = starter.sizes.map((size) => size.id)
      expect(new Set(ids).size).toBe(ids.length)
      if (starter.measure === 'frame') {
        expect(ids).toEqual(settingValuesOf({ shape: starter.shape, settings: { fringeStyle: starter.fringeStyle, topShape: starter.topShape } }).map(({ name }) => name))
      } else {
        expect(custom).toBeUndefined()
        expect(ids).toEqual(starter.measure === 'ring' ? ['width', 'ringSize'] : ['width', 'wrist'])
      }
      for (const size of starter.sizes) {
        expect(size.labelKey, `${size.id}'s words`).toEqual(expect.any(String))
        expect(size.step, `${size.id}'s step`).toBeGreaterThan(0)
        expect(size.default, `${size.id}'s default`).toBeGreaterThanOrEqual(size.min)
        expect(size.default, `${size.id}'s default`).toBeLessThanOrEqual(size.max)
      }
    })
  }
})

describe('a new Project from a Starter', () => {
  it('puts the design in place in the Frame, named as asked, on the chosen Bead, its colors in the Palette with their Delica codes', () => {
    const project = starterProject(starterById('triangle'), { name: 'Sun', beadId, ...asDesigned('triangle') })
    expect(layersView(project)).toMatchObject({ name: 'Sun', beadId, frame: { shape: 'triangle', settings: { rounds: 10 } } })
    expect(beadCount(frameOf(project)!.beads)).toBe(165)
    expect(beadsOfLayer(project, 'canvas')).toEqual({})
    const held = Object.values(project.paletteCodes ?? {}).filter((code) => code.catalog === 'miyuki-delica').map((code) => code.code)
    expect(held).toEqual(expect.arrayContaining(['DB310', 'DB1221', 'DB233', 'DB741']))
  })

  it('draws its design at any size set, never an empty Frame', () => {
    expect(beadCount(frameOf(starterProject(starterById('star'), { name: 'Star', beadId, sizes: { partSize: 5 } }))!.beads)).toBeGreaterThan(0)
    const seven = frameOf(starterProject(starterById('star'), { name: 'Star', beadId, sizes: { partSize: 7 } }))!
    expect(seven).toMatchObject({ settings: { partSize: 7 } })
    expect(beadCount(seven.beads)).toBeGreaterThan(beadCount(frameOf(starterProject(starterById('star'), { name: 'Star', beadId, sizes: { partSize: 5 } }))!.beads))
  })

  it('starts a round shape on a Delica 11/0, packed by it, its rectangle covering its layout a bead to a cell (ticket 0723)', () => {
    expect(STARTER_BEAD_ID).toBe(beadId)
    for (const id of ['triangle', 'warpedSquare', 'star', 'kaleidocycle'] as const) {
      const starter = starterById(id)
      const project = starterProject(starter, { name: 'Piece', beadId: STARTER_BEAD_ID, ...asDesigned(id) })
      expect(frameOf(project)).toMatchObject({ beadId, ...starterFrameSize(starter, asDesigned(id), delica) })
      const geometry = frameGeometryOf(project, frameIdIn(project))
      const place = geometry.place(geometry.positions()[0]!)!
      expect(place.box.width).toBeCloseTo(1, 9)
      expect(place.box.height).toBeCloseTo(1.6 / 1.3, 9)
      // Added to a Project in a Cube, it is laid out in the Delica it is given.
      const added = placedStarter(createProject({ technique: 'loom', beadId: 'toho/cube/1.5mm', size: { width: 40, height: 40, unit: 'beads' } }), starter, { ...asDesigned(id), beadId }, { row: 20, column: 20 }, frameIdIn(createProject({ technique: 'loom', beadId: 'toho/cube/1.5mm', size: { width: 40, height: 40, unit: 'beads' } })))
      expect(frameOf((added as { project: typeof project }).project)).toMatchObject(starterFrameSize(starter, asDesigned(id), delica))
    }
  })

  it('stands a shape as it is charted (ticket 0872): its peyote Canvas upright, not turned the quarter peyote starts with, and its Frame unturned', () => {
    for (const id of ['triangle', 'warpedSquare', 'kite', 'star', 'kaleidocycle'] as const) {
      const project = starterProject(starterById(id), { name: 'Piece', beadId, ...asDesigned(id) })
      expect(layersView(project), id).toMatchObject({ technique: 'peyote', orientation: 0 })
      expect(frameOf(project)!.quarterTurns, id).toBeUndefined()
    }
  })

  it('opens a Fringe earring as its Technique\'s Canvas starts, laid in its lines: brick stitch upright, peyote turned', () => {
    expect(canvasOf(starterProject(starterById('vFringe'), { name: 'Drop', beadId, ...asDesigned('vFringe') })).orientation).toBe(0)
    const peyote = starterProject(starterById('vFringe'), { name: 'Drop', beadId, ...asDesigned('vFringe'), weave: { technique: 'peyote' } })
    expect(canvasOf(peyote).orientation).toBe(90)
    // Its quarter turn is the one it is seen at on the Table, whatever the Canvas's (spec 1234).
    expect(frameOf(peyote)!.quarterTurns).toBe(1)
  })

  it('records nothing of the Starter', () => {
    for (const id of ['kite', 'vFringe', 'bandPlaid'] as const) {
      expect(JSON.stringify(starterProject(starterById(id), { name: 'Piece', beadId, ...asDesigned(id) }))).not.toMatch(/starter/i)
    }
  })
})

describe('the Frame\'s Layer settings from a Starter\'s setup (ADR 0079, ticket 0671)', () => {
  const toho = 'toho/cube/1.5mm'
  const set = { beadId: toho, background: '#123456' }

  it('gives a new Project\'s Frame the setup\'s Weave, Bead and Background, and the Canvas copies them', () => {
    const project = starterProject(starterById('bandStripes'), { name: 'Band', ...asDesigned('bandStripes'), weave: { technique: 'loom' }, ...set })
    for (const layer of [canvasOf(project), frameOf(project)!]) {
      expect(layer).toMatchObject({ technique: 'loom', beadId: toho, background: '#123456' })
    }
  })

  it('on an open Project sets only the Frame: the Canvas keeps its Weave, Bead and Background', () => {
    const open = withBackground(createProject({ technique: 'loom', beadId, name: 'Open' }), 'canvas', 2)
    const result = placedStarter(open, starterById('triangle'), { ...asDesigned('triangle'), ...set }, { row: 20, column: 20 }, frameIdIn(open))
    if (result.kind !== 'changed') throw new Error(result.kind)
    expect(frameOf(result.project)).toMatchObject({ shape: 'triangle', technique: 'peyote', beadId: toho, background: '#123456' })
    expect(beadCount(frameOf(result.project)!.beads)).toBe(165)
    expect(canvasOf(result.project)).toEqual(canvasOf(open))
  })

  it('replaces a Frame\'s own Bead and Background with the setup\'s', () => {
    const open = createProject({ technique: 'peyote', beadId, name: 'Open', size: { unit: 'beads', width: 10, height: 10 } })
    const framed = withBackground(open, FRAME_ID, 4)
    const result = placedStarter(framed, starterById('kite'), { ...asDesigned('kite'), ...set }, { row: 30, column: 30 }, frameIdIn(framed))
    if (result.kind !== 'changed') throw new Error(result.kind)
    expect(frameOf(result.project)).toMatchObject({ shape: 'kite', beadId: toho, background: '#123456' })
  })

  it('measures a Ring\'s length in the setup\'s Bead, not the Project\'s', () => {
    const open = createProject({ technique: 'loom', beadId, name: 'Open' })
    const result = placedStarter(open, starterById('ringStripes'), { sizes: { width: 7, ringSize: 54 }, ...set }, { row: 50, column: 50 }, frameIdIn(open))
    if (result.kind !== 'changed') throw new Error(result.kind)
    // 58 mm of 1.5 mm cubes: 39 rows.
    expect(frameSheetOf(result.project)).toMatchObject({ rows: 39, columns: 7 })
  })

  it('sizes and counts a Starter in the Technique the setup chose', () => {
    const ring = { sizes: { width: 7, ringSize: 54 } }
    // Peyote counts each row twice round; loom once.
    expect(starterMeasure(starterById('ringStripes'), { ...ring, weave: { technique: 'loom' } }, delica)).toMatchObject({ rows: 36 })
    expect(starterBeadCount(starterById('ringStripes'), { ...ring, weave: { technique: 'loom' } }, delica)).toBe(252)
    expect(starterBeadCount(starterById('triangle'), { ...asDesigned('triangle'), weave: { technique: 'peyote' } }, delica)).toBe(165)
  })
})

describe('an Earring Starter (ticket 0597)', () => {
  it('is a brick-stitch Fringe earring of its top and fringe, its Fringe style the Starter\'s, a pair laid as Fox', () => {
    const project = starterProject(starterById('vFringe'), { name: 'Drop', beadId, ...asDesigned('vFringe') })
    expect(layersView(project)).toMatchObject({ technique: 'brick', frame: { shape: 'fringeEarring', technique: 'brick', settings: { topWidth: 7, topRows: 7, fringeStyle: 'v', fringeLength: 12 } } })
    const one = starterBeadCount(starterById('vFringe'), asDesigned('vFringe'), delica)
    expect(beadCount(frameOf(project)!.beads)).toBe(2 * one)
    expect(starterBeadCount(starterById('straightFringe'), asDesigned('straightFringe'), delica)).toBeGreaterThan(one)
  })

  it('makes a Long V a 2-drop top cut off three beads wide over a steep V (ticket 1431)', () => {
    const project = starterProject(starterById('longV'), { name: 'Drop', beadId, ...asDesigned('longV') })
    expect(frameOf(project)).toMatchObject({
      technique: 'brick',
      techniqueSettings: { brickDrop: 2 },
      settings: { topWidth: 11, topRows: 18, fringeStyle: 'v', fringeLength: 48, fringeStep: 4, pair: true },
    })
    // The top's rows of 11 to 3 beads, each twice, and strands of 28 to 48 and back.
    expect(starterBeadCount(starterById('longV'), asDesigned('longV'), delica)).toBe(126 + 408)
    expect(starterSizeRanges(starterById('longV'), {}).fringeStep).toEqual({ min: 1, max: 6 })
    expect(sizesWith(starterById('longV'), designSizes(starterById('longV')), 'topWidth', 13)).toMatchObject({ topWidth: 13, fringeLength: 52, fringeStep: 4 })
  })

  it('makes a Diamond top a whole diamond over strands of one length, whole at any Width (ticket 1433)', () => {
    const starter = starterById('diamondTop')
    const made = frameOf(starterProject(starter, { name: 'Drop', beadId, ...asDesigned('diamondTop') }))!
    expect(made).toMatchObject({ technique: 'brick', settings: { topWidth: 9, topRows: 9, topShape: 'diamond', fringeStyle: 'v', fringeLength: 57, fringeStep: 2, pair: true } })
    expect(starterBeadCount(starter, asDesigned('diamondTop'), delica)).toBe(81 + 9 * 57)
    expect(sizesWith(starter, designSizes(starter), 'topWidth', 12)).toEqual({ topWidth: 12, topRows: 12, fringeLength: 57, fringeStep: 2 })
  })

  it('makes a Slanted fringe a whole point over strands from 68 to 95 beads, the shortest kept at any Width (ticket 1432)', () => {
    const starter = starterById('slantedFringe')
    const made = frameOf(starterProject(starter, { name: 'Drop', beadId, ...asDesigned('slantedFringe') }))!
    expect(made).toMatchObject({ technique: 'brick', settings: { topWidth: 10, topRows: 10, fringeStyle: 'slanted', fringeLength: 95, fringeStep: 3, pair: true } })
    expect(starterBeadCount(starter, asDesigned('slantedFringe'), delica)).toBe(55 + 5 * (68 + 95))
    expect(beadCount(made.beads)).toBe(2 * (55 + 5 * (68 + 95)))
    expect(sizesWith(starter, designSizes(starter), 'topWidth', 12)).toEqual({ topWidth: 12, topRows: 12, fringeLength: 101, fringeStep: 3 })
  })

  it('makes a Long diamond fourteen rows between its points, over a tail of seven strands (ticket 1435)', () => {
    const starter = starterById('longDiamond')
    const made = frameOf(starterProject(starter, { name: 'Drop', beadId, ...asDesigned('longDiamond') }))!
    expect(made).toMatchObject({ technique: 'brick', settings: { topWidth: 15, topRows: 15, bodyRows: 14, topShape: 'longDiamond', fringeStyle: 'tail', fringeLength: 70, tailLength: 28, pair: true } })
    // Two points round the widest row, seven pairs of body rows, a tail of 7 strands of 70 and 4 of 44 on each side.
    const each = 225 + 7 * 29 + 7 * 70 + 8 * 44
    expect(starterBeadCount(starter, asDesigned('longDiamond'), delica)).toBe(each)
    expect(beadCount(made.beads)).toBe(2 * each)
    expect(sizesWith(starter, designSizes(starter), 'topWidth', 16)).toEqual({ topWidth: 16, topRows: 16, bodyRows: 14, fringeLength: 70, tailLength: 28 })
    expect(starterSizeRanges(starter, {})).toMatchObject({ bodyRows: { min: 0, max: 60 }, tailLength: { min: 1, max: 71 } })
  })

  it('makes an Arrowhead top four rows past its widest, over a V of 13 strands (ticket 1434)', () => {
    const starter = starterById('arrowheadTop')
    const made = frameOf(starterProject(starter, { name: 'Drop', beadId, ...asDesigned('arrowheadTop') }))!
    expect(made).toMatchObject({ technique: 'brick', settings: { topWidth: 17, topRows: 17, lowerRows: 4, topShape: 'arrowhead', fringeStyle: 'v', fringeLength: 66, fringeStep: 3, pair: true } })
    // The point's 153 beads, 16 + 15 + 14 + 13 under it, and strands of 48 to 66 and back.
    const each = 153 + 58 + 66 + 2 * (48 + 51 + 54 + 57 + 60 + 63)
    expect(starterBeadCount(starter, asDesigned('arrowheadTop'), delica)).toBe(each)
    expect(beadCount(made.beads)).toBe(2 * each)
    // A bead a side wider, a strand a side more, the outer ones as long; as when two Lower rows go.
    expect(sizesWith(starter, designSizes(starter), 'topWidth', 19)).toEqual({ topWidth: 19, topRows: 19, lowerRows: 4, fringeLength: 69, fringeStep: 3 })
    expect(sizesWith(starter, designSizes(starter), 'lowerRows', 2)).toEqual({ topWidth: 17, topRows: 17, lowerRows: 2, fringeLength: 69, fringeStep: 3 })
    expect(starterSizeRanges(starter, {}).lowerRows).toEqual({ min: 1, max: 14 })
  })

  it('hangs a Looped fringe\'s loops with no straight beads, its sizes Width, Top rows and Loop drop (ticket 1436)', () => {
    const looped = starterById('loopedFringe')
    const made = frameOf(starterProject(looped, { name: 'Drop', beadId, ...asDesigned('loopedFringe') }))!
    expect(made.settings).toEqual({ topWidth: 10, topRows: 10, fringeStyle: 'looped', loopDrop: 0, pair: true })
    expect(starterSizeRanges(looped, {}).loopDrop).toEqual({ min: 0, max: 100 })
    expect(sizesWith(looped, designSizes(looped), 'topWidth', 12)).toEqual({ topWidth: 12, topRows: 12, loopDrop: 0 })
    const each = starterBeadCount(looped, asDesigned('loopedFringe'), delica)
    expect(starterBeadCount(looped, { sizes: { loopDrop: 2 } }, delica)).toBe(each + 5 * 2 * 2)
    expect(beadCount(made.beads)).toBe(2 * each)
  })

  it('draws the same earring at another length, in the Fringe style its Starter has', () => {
    const straight = starterById('straightFringe')
    const made = frameOf(starterProject(straight, { name: 'Drop', beadId, sizes: { fringeLength: 14 } }))!
    expect(made).toMatchObject({ settings: { fringeStyle: 'straight', fringeLength: 14 } })
    expect(beadCount(made.beads)).toBeGreaterThan(0)
  })

  it('offers Top rows 3 to the widest point it can grow, Width 3 to 75, and Fringe length 4 to 200 (tickets 1336, 1347)', () => {
    const straight = starterById('straightFringe')
    expect(starterSizeRanges(straight, { topWidth: 6 }).topRows).toEqual({ min: 3, max: 75 })
    expect(starterSizeRanges(straight, {}).topWidth).toEqual({ min: 3, max: 75 })
    expect(starterSizeRanges(straight, {}).fringeLength).toEqual({ min: 4, max: 200 })
  })

  it('links Width and Top rows: + at the point\'s height grows the Width a stitch and the point with it, - below cuts it flat (ticket 1336)', () => {
    const straight = starterById('straightFringe')
    expect(sizesWith(straight, { topWidth: 7, topRows: 7 }, 'topRows', 8)).toMatchObject({ topWidth: 8, topRows: 8 })
    expect(sizesWith(straight, { topWidth: 7, topRows: 7 }, 'topRows', 5)).toMatchObject({ topWidth: 7, topRows: 5 })
    // Width keeps a whole point whole, and a cut one its rows.
    expect(sizesWith(straight, { topWidth: 7, topRows: 7 }, 'topWidth', 9)).toMatchObject({ topWidth: 9, topRows: 9 })
    expect(sizesWith(straight, { topWidth: 7, topRows: 5 }, 'topWidth', 9)).toMatchObject({ topWidth: 9, topRows: 5 })
    // + goes dead only at the range's end.
    expect(sizesWith(straight, { topWidth: 75, topRows: 75 }, 'topRows', 76)).toMatchObject({ topWidth: 75, topRows: 75 })
  })

  it('moves a V fringe\'s length with its Width, and a straight one\'s not (ticket 0816)', () => {
    expect(sizesWith(starterById('vFringe'), { topWidth: 7, topRows: 7, fringeLength: 12 }, 'topWidth', 9)).toMatchObject({ topWidth: 9, fringeLength: 14 })
    expect(sizesWith(starterById('straightFringe'), { topWidth: 7, topRows: 7, fringeLength: 12 }, 'topWidth', 9)).toMatchObject({ fringeLength: 12 })
  })
})

describe('a Ring or Band Starter (ticket 0597)', () => {
  const toho = findBead('toho-cube-1.5mm')!
  const ringAt = (ringSize: number) => ({ sizes: { width: 7, ringSize } })

  it('is woven across its width in peyote, its length in rows of the Bead and its Width in columns: a 54 mm Ring 7 wide is 36 beads long (ticket 0832)', () => {
    // EU 54 is 54 mm round; 58 mm of Delica 11/0 on their sides, 1.6 mm a row, is 36 rows, each two lines of the zig-zag.
    expect(starterFrameSize(starterById('ringStripes'), ringAt(54), delica)).toEqual({ rows: 36, columns: 7 })
    const measure = starterMeasure(starterById('ringStripes'), ringAt(54), delica)
    expect(measure).toMatchObject({ shape: 'ring', insideMm: 54 / Math.PI, rows: 72 })
    expect(measure.widthMm).toBeCloseTo(9.1)
    expect(starterBeadCount(starterById('ringStripes'), ringAt(54), delica)).toBe(252)
  })

  it('lies across on a new Project: the Canvas turned the quarter a peyote Project starts with, the Frame turned a quarter on the Table', () => {
    const project = starterProject(starterById('ringStripes'), { name: 'Ring', beadId, ...asDesigned('ringStripes') })
    expect(layersView(project)).toMatchObject({ technique: 'peyote', orientation: 90, frame: { rows: 36, columns: 7, technique: 'peyote' } })
    expect(frameOf(project)!.quarterTurns).toBe(1)
  })

  it('lies the way each Technique works a strip: loom as peyote on a Canvas turned a quarter, brick stitch along its rows unturned', () => {
    const loom = { ...ringAt(54), weave: { technique: 'loom' as const } }
    expect(starterFrameSize(starterById('ringStripes'), loom, delica)).toEqual({ rows: 36, columns: 7 })
    expect(layersView(starterProject(starterById('ringStripes'), { name: 'Ring', beadId, ...loom }))).toMatchObject({ technique: 'loom', orientation: 90, frame: { rows: 36, columns: 7 } })
    const brick = { ...ringAt(54), weave: { technique: 'brick' as const } }
    expect(starterFrameSize(starterById('ringStripes'), brick, delica)).toEqual({ rows: 7, columns: 36 })
    expect(starterMeasure(starterById('ringStripes'), brick, delica)).toMatchObject({ widthMm: 7 * 1.3, rows: 72 })
    expect(layersView(starterProject(starterById('ringStripes'), { name: 'Ring', beadId, ...brick }))).toMatchObject({ technique: 'brick', orientation: 0, frame: { rows: 7, columns: 36 } })
  })

  it('draws a strip in brick stitch from its bead centres: the same motif along its rows, mirrored across its width (ticket 1336)', () => {
    const ring = starterById('ringChevrons')
    const beads = frameOf(starterProject(ring, { name: 'Ring', beadId, ...asDesigned('ringChevrons'), weave: { technique: 'brick' } }))!.beads
    expect(beadCount(beads)).toBe(252)
    // 7 rows across the width: the middle row is its own mirror, the ones either side match.
    for (let column = 0; column < 36; column += 1) for (let row = 0; row < 3; row += 1) expect(beads[row]![column], `row ${row} column ${column}`).toBe(beads[6 - row]![column])
  })

  it('makes a Band of the wrist and a fixed ease, less 1.5 cm for the clasp', () => {
    // A 16 cm wrist with 1.5 cm of ease, less the clasp: 160 mm, 100 rows of 1.6 mm, 200 lines.
    const band = { sizes: { width: 11, wrist: 16 } }
    expect(starterFrameSize(starterById('bandStripes'), band, delica)).toEqual({ rows: 100, columns: 11 })
    expect(starterMeasure(starterById('bandStripes'), band, delica)).toMatchObject({ shape: 'band', lengthMm: 160, rows: 200 })
    expect(starterFrameSize(starterById('bandStripes'), band, toho).rows).toBe(107)
  })

  it('gives a Ring size in US sizes for its hint: US 7 is EU 54, US 9 is EU 59', () => {
    expect(usRingSize(54)).toBe(7)
    expect(usRingSize(59)).toBe(9)
  })

  it('works a Ring\'s or Band\'s length from its size and the Bead, always: on another Bead the Frame is longer or shorter, its design drawn the whole length', () => {
    const project = starterProject(starterById('bandDiamonds'), { name: 'Band', beadId: 'toho-cube-1.5mm', ...asDesigned('bandDiamonds') })
    expect(frameOf(project)).toMatchObject({ rows: 107, columns: 11, technique: 'peyote' })
    expect(beadCount(frameOf(project)!.beads)).toBe(107 * 11)
  })
})

describe('a Starter put on an open Project', () => {
  const open = createProject({ technique: 'loom', beadId, name: 'Open' })

  it('puts the design in place round the centre, over the Canvas, Row progress at the first pass', () => {
    const painted = withLayers(open, { beads: { 3: { 3: '#00ff00' } } })
    const result = placedStarter(painted, starterById('warpedSquare'), asDesigned('warpedSquare'), { row: 20, column: 30 }, frameIdIn(painted))
    if (result.kind !== 'changed') throw new Error(result.kind)
    expect(frameOf(result.project)).toMatchObject({ shape: 'warpedSquare', settings: { rounds: 8 } })
    expect(beadCount(frameOf(result.project)!.beads)).toBe(144)
    expect(beadsOfLayer(result.project, 'canvas')).toBe(beadsOfLayer(painted, 'canvas'))
    expect(canvasOf(result.project).technique).toBe('loom')
  })

  it('is the same Frame as a Custom frame of that Frame shape and size, with the design\'s beads', () => {
    const frameOf = (result: FrameChangeResult) => (result.kind === 'changed' ? frameSheetOf(result.project) : undefined)
    const empty = frameOf(placedStarter(open, starterById('kaleidocycle'), { sizes: { partSize: 9 } }, { row: 0, column: 0 }, frameIdIn(open)))
    expect(empty).toMatchObject({ shape: 'kaleidocycle' })
    expect({ ...empty, beads: {} }).toEqual(frameOf(changeFrame(open, { custom: { shape: 'kaleidocycle', size: 9, centre: { row: 0, column: 0 } } }, frameIdIn(open))))
  })

  it('puts a Ring in place through the Frame change that places any Frame, holding its design', () => {
    const ring = starterById('ringDiamonds')
    const frameOf = (result: FrameChangeResult) => (result.kind === 'changed' ? frameSheetOf(result.project) : undefined)
    const turned = rotateCanvas(open)
    const frame = { rows: 36, columns: 7 }
    const beads = frameSheetOf(starterProject(ring, { name: 'Ring', beadId, ...asDesigned('ringDiamonds') }))!.beads
    const placed = frameOf(changeFrame(turned, { place: { frame, centre: { row: 50, column: 50 }, weave: weaveOf({ technique: 'peyote' }), beads, quarterTurns: 1 } }, frameIdIn(turned)))
    expect(placed?.beads).toEqual(beads)
    expect(frameOf(placedStarter(turned, ring, asDesigned('ringDiamonds'), { row: 50, column: 50 }, frameIdIn(turned)))?.beads).toEqual(placed?.beads)
  })

  it('lays a Ring across on an unturned Canvas too (ticket 0832): its Frame turned a quarter round the centre, in its own Technique', () => {
    const result = placedStarter(open, starterById('ringDiamonds'), asDesigned('ringDiamonds'), { row: 50, column: 50 }, frameIdIn(open))
    if (result.kind !== 'changed') throw new Error(result.kind)
    const frame = frameOf(result.project)!
    expect(frame).toMatchObject({ rows: 36, columns: 7, technique: 'peyote', quarterTurns: 1 })
    // As it lies it covers 6 rows of 45 columns of its own cells, round row 50, column 50.
    expect(laidFrame(result.project, frameIdIn(result.project))).toEqual({ row: 0, column: 0, rows: 6, columns: 45 })
    // Its drawn size, not the whole-cell rectangle round it (ticket 1241), decides which Canvas beads it lies over.
    expect(placeOf(result.project)).toMatchObject({ row: 48, column: 28, rows: 5, columns: 45 })
    expect(settingsOf(frame)).toBeUndefined()
    expect(beadCount(frame.beads)).toBe(36 * 7)
    expect(canvasOf(result.project).technique).toBe('loom')
  })

  it('turns the Frame as its Starter shows it, whatever turn the Canvas has (spec 1234)', () => {
    const turnsOn = (project: typeof open, technique: 'peyote' | 'brick') => {
      const result = placedStarter(project, starterById('ringDiamonds'), { ...asDesigned('ringDiamonds'), weave: { technique } }, { row: 50, column: 50 }, frameIdIn(project))
      return result.kind === 'changed' ? (frameOf(result.project)!.quarterTurns ?? 0) : undefined
    }
    const [quarter, half] = [rotateCanvas(open), rotateCanvas(rotateCanvas(open))]
    expect([open, quarter, half].map((project) => turnsOn(project, 'peyote'))).toEqual([1, 1, 1])
    expect([open, quarter, half].map((project) => turnsOn(project, 'brick'))).toEqual([0, 0, 0])
  })

  it('stands a shape as charted at any Canvas turn, and Rotate Frame turns it on from there (ticket 0872, spec 1234)', () => {
    const turnsOf = (project: typeof open, id: 'triangle' | 'vFringe') => {
      const result = placedStarter(project, starterById(id), asDesigned(id), { row: 50, column: 50 }, frameIdIn(project))
      return result.kind === 'changed' ? result.project : undefined
    }
    const peyote = createProject({ technique: 'peyote', beadId, name: 'Open' })
    const canvases = [open, rotateCanvas(open), rotateCanvas(rotateCanvas(open)), peyote]
    expect(canvases.map((project) => frameOf(turnsOf(project, 'triangle')!)!.quarterTurns ?? 0)).toEqual([0, 0, 0, 0])
    // A Fringe earring is laid in its Technique's lines, so it lies as the Canvas shows them.
    expect(canvases.map((project) => frameOf(turnsOf(project, 'vFringe')!)!.quarterTurns ?? 0)).toEqual([0, 1, 2, 1])
    const placed = turnsOf(peyote, 'triangle')!
    expect(beadCount(frameOf(placed)!.beads)).toBe(165)
    expect(frameOf(turnedCustomFrame(placed, frameIdIn(placed))!)!.quarterTurns).toBe(1)
  })

  it('lands seen on screen as charted after one, two and three Table turns and Rotate canvas (ticket 1336)', () => {
    const peyote = createProject({ technique: 'peyote', beadId, name: 'Open' })
    const turns = (project: typeof open) => [project, ...[90, 180, 270].map((angle) => withTableTurned(project, angle)), rotateCanvas(project), withTableTurned(rotateCanvas(project), 180)]
    const onScreen = (project: typeof open, id: 'triangle' | 'ringDiamonds' | 'vFringe') => {
      const result = placedStarter(project, starterById(id), asDesigned(id), { row: 50, column: 50 }, frameIdIn(project))
      if (result.kind !== 'changed') throw new Error(result.kind)
      return (((frameOf(result.project)!.quarterTurns ?? 0) + Math.round((canvasOf(result.project).tableTurn ?? 0) / 90)) % 4 + 4) % 4
    }
    for (const base of [open, peyote]) {
      // A shape stands upright and a ring lies across, whatever the Table is turned to; an earring is laid as its Weave's lines on the Canvas stand, the Table turn never moving it.
      for (const project of turns(base)) {
        expect(onScreen(project, 'triangle')).toBe(0)
        expect(onScreen(project, 'ringDiamonds')).toBe(1)
        expect(onScreen(project, 'vFringe')).toBe((canvasOf(project).orientation / 90) % 4)
      }
    }
  })

  it('lands seen as charted on New Project too, its Table unturned', () => {
    for (const id of ['triangle', 'ringDiamonds'] as const) {
      const project = starterProject(starterById(id), { name: 'New', beadId, ...asDesigned(id) })
      expect(canvasOf(project).tableTurn ?? 0).toBe(0)
      expect(frameOf(project)!.quarterTurns ?? 0).toBe(id === 'triangle' ? 0 : 1)
    }
  })
})
