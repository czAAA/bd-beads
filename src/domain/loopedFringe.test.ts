import { describe, expect, it } from 'vitest'
import { frameIdIn, FRAME_ID } from '../testUtils/frameId'
import { findBead } from './beads'
import { colorAt } from './canvas'
import { changeFrame, relaidInBead, type FrameChange } from './changeFrame'
import { createProject } from './createProject'
import { cellOfBead } from './customSelection'
import { paintCells } from './drawing'
import { fillArea } from './fill'
import { fringeLayout, type FrameLayout, type FringeTop } from './frameLayout'
import { frameLayoutOf, settingValuesOf, type FrameSettings } from './frameShape'
import { shapedFrame } from './frameGeometryOf'
import { withFrameSheet } from './frameSheet'
import { frameGeometryOf, layerSheet, onLayer } from './layers'
import { frameOf } from './layerRecord'
import { counterparts, MIRROR_OFF, type MirrorSetting } from './mirror'
import type { Project } from './project'
import { replaceBead } from './projectBead'
import { parseProjectsFile, serializeProject } from './projectFile'
import { rotateFrame, rotateLayerSelection } from './rotate'
import { frameRowOrder } from './rowProgress'
import { copyLayerSelection, paintLayerSelection, pasteLostCount, pasteOnLayer, selectionBetween, selectionCells, type Selection } from './selection'
import { frameBoxesOf } from './sheets'
import { beadCell, type Technique } from './weave'

// A Looped fringe (ticket 1436): nested loops under a Fringe earring's top, the only fringe beads that lie at an angle.

const RED = '#ff0000'
const BRICK: FringeTop = { lines: 'shiftedRows', drop: 1, twoPasses: false }
const PEYOTE: FringeTop = { lines: 'columns', drop: 1, twoPasses: true }
const depthOf = (id: string, technique: Technique) => beadCell(findBead(id), technique)!.aspect
const DELICA = depthOf('miyuki/delica/11-0', 'brick')

const looped = (topWidth: number, loopDrop = 0, depth = DELICA, top = BRICK) => fringeLayout({ topWidth, topRows: topWidth, fringeStyle: 'looped', loopDrop }, top, depth)
const nameOf = ({ row, column }: { row: number; column: number }) => `${row}:${column}`
const loopBeads = (layout: FrameLayout) => layout.positions.filter(({ row }) => row >= 1000)
/** Each loop's beads in stringing order, the outermost first, an odd Width's middle strand last. */
const loopsOf = (layout: FrameLayout) => layout.panels.flatMap((panel, at) => (panel.strand ? [{ joins: panel.loop, beads: layout.positions.filter(({ panel }) => panel === at) }] : []))

/** The pairs of beads whose outlines overlap by more than a rounding error: some axis of either parts any other two. */
function overlapping({ positions, beadDepth }: FrameLayout): string[] {
  const reach = Math.hypot(1, beadDepth)
  const buckets = new Map<string, number[]>()
  const bucket = ({ x, y }: { x: number; y: number }) => [Math.floor(x / reach), Math.floor(y / reach)] as const
  positions.forEach((bead, at) => {
    const key = bucket(bead).join()
    buckets.set(key, [...(buckets.get(key) ?? []), at])
  })
  const parted = (a: (typeof positions)[number], b: (typeof positions)[number]) =>
    [a.angle, a.angle + Math.PI / 2, b.angle, b.angle + Math.PI / 2].some((axis) => {
      const half = ({ angle }: { angle: number }) => (Math.abs(Math.cos(angle - axis)) + beadDepth * Math.abs(Math.sin(angle - axis))) / 2
      return Math.abs((b.x - a.x) * Math.cos(axis) + (b.y - a.y) * Math.sin(axis)) >= half(a) + half(b) - 1e-6
    })
  return positions.flatMap((bead, at) => {
    const [across, down] = bucket(bead)
    const near = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].flatMap((dy) => buckets.get([across + dx, down + dy].join()) ?? []))
    return near.filter((other) => other > at && !parted(bead, positions[other]!)).map((other) => `${nameOf(bead)} ${nameOf(positions[other]!)}`)
  })
}

describe('a Looped fringe\'s loops (ticket 1436)', () => {
  const depths = [
    ['Delica', 'miyuki/delica/11-0'],
    ['round Bead', 'toho/round/11-0'],
  ] as const
  const cases = depths.flatMap(([name, id]) => [3, 4, 9, 10, 74, 75].flatMap((width) => [0, 1, 100].map((drop) => [name, width, drop, id] as const)))

  it.each(cases)('overlaps no two beads of a %s at Width %i and Loop drop %i', (_name, width, drop, id) => {
    expect(overlapping(looped(width, drop, depthOf(id, 'brick')))).toEqual([])
    if (width % 2) expect(overlapping(looped(width, drop, depthOf(id, 'peyote'), PEYOTE))).toEqual([])
  })

  it('joins the first base bead to the last, the second to the last but one and so on in, a middle one hanging a short strand', () => {
    expect(loopsOf(looped(6)).map(({ joins }) => joins)).toEqual([[0, 5], [1, 4], [2, 3]])
    const odd = loopsOf(looped(7))
    expect(odd.map(({ joins }) => joins)).toEqual([[0, 6], [1, 5], [2, 4], undefined])
    expect(odd.at(-1)!.beads.map(nameOf)).toEqual(['1000:3'])
    expect(loopsOf(looped(7, 4)).at(-1)!.beads).toHaveLength(4)
  })

  it('fills a half circle under the top: loops round one centre, a bead\'s width apart, each bead turned to follow its loop', () => {
    const layout = looped(10)
    const loops = loopsOf(layout)
    const top = Math.min(...layout.positions.filter(({ row }) => row === 0).map(({ x }) => x))
    const centre = { x: top + 4.5, y: loops[4]!.beads[0]!.y - 0.5 }
    const radii = loops.map(({ beads }) => {
      const out = beads.map(({ x, y }) => Math.hypot(x - centre.x, y - centre.y))
      expect(Math.max(...out) - Math.min(...out)).toBeLessThan(1e-9)
      for (const { x, y, angle } of beads) expect(Math.abs(Math.sin(angle - Math.atan2(y - centre.y, x - centre.x)))).toBeLessThan(1e-9)
      return out[0]!
    })
    radii.forEach((radius, at) => expect(Math.abs(radius - (4.5 - at))).toBeLessThan(0.2))
  })

  it('holds as many beads as a loop has room for, its slack shared out evenly', () => {
    const { beads } = loopsOf(looped(10))[0]!
    const gaps = beads.slice(1).map((bead, at) => Math.hypot(bead.x - beads[at]!.x, bead.y - beads[at]!.y))
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(1e-9)
    // They meet at their inner corners, so they stand a little further apart than a bead's depth, by less than one more would take.
    expect(gaps[0]!).toBeGreaterThan(DELICA)
    expect((gaps[0]! * beads.length) / (beads.length + 1)).toBeLessThan(DELICA * 1.2)
  })

  it('hangs Loop drop beads straight on each side before the curve, which stays as it was', () => {
    const [plain, dropped] = [loopsOf(looped(10))[0]!.beads, loopsOf(looped(10, 3))[0]!.beads]
    expect(dropped).toHaveLength(plain.length + 6)
    const straight = [...dropped.slice(0, 3), ...dropped.slice(-3)]
    expect(new Set(straight.map(({ angle }) => angle))).toEqual(new Set([0]))
    dropped.slice(3, -3).forEach(({ angle }, at) => expect(angle).toBeCloseTo(plain[at]!.angle, 9))
  })

  it('keeps the widest, longest pair within 30,000 beads (ticket 1347)', () => {
    const { max } = settingValuesOf({ shape: 'fringeEarring', settings: { fringeStyle: 'looped' } }).find(({ name }) => name === 'loopDrop')!
    expect(fringeLayout({ topWidth: 75, topRows: 75, fringeStyle: 'looped', loopDrop: max, pair: true }, BRICK, depthOf('toho/round/11-0', 'brick')).positions.length).toBeLessThanOrEqual(30_000)
  })
})

describe('an earring with a Looped fringe', () => {
  const settings = { topWidth: 7, topRows: 7, fringeStyle: 'looped', loopDrop: 0 } as const satisfies FrameSettings
  function changed(project: Project, change: FrameChange): Project {
    const result = changeFrame(project, change, frameIdIn(project))
    if (result.kind !== 'changed') throw new Error(`expected a change, got ${result.kind}`)
    return result.project
  }
  function earring(given: FrameSettings = settings): Project {
    const made = createProject({ technique: 'brick', beadId: 'miyuki/delica/11-0', size: { width: 4, height: 4, unit: 'beads' } })
    const open = withFrameSheet(made, undefined, { frame: frameIdIn(made) })
    return changed(open, { custom: { shape: 'fringeEarring', settings: given, centre: { row: 20, column: 30 }, weave: { technique: 'brick' } } })
  }
  const layoutOf = (project: Project) => frameLayoutOf(shapedFrame(project, FRAME_ID))!
  const loopNames = (project: Project) => loopBeads(layoutOf(project)).map(nameOf)
  const paintLoops = (project: Project) => onLayer(project, FRAME_ID, (sheet) => paintCells(sheet, loopBeads(layoutOf(project)), RED))
  const painted = (beads: ReturnType<typeof beadsShown>) => Object.entries(beads).flatMap(([row, held]) => Object.keys(held).map((column) => `${row}:${column}`)).sort()
  const beadsShown = (project: Project) => frameOf(project)!.beads

  it('has a Loop drop of 0 to 100 in place of Fringe length', () => {
    expect(settingValuesOf(frameOf(earring())!).map(({ name }) => name)).toEqual(['topWidth', 'topRows', 'loopDrop'])
    expect(settingValuesOf(frameOf(earring())!).at(-1)).toEqual({ name: 'loopDrop', value: 0, min: 0, max: 100 })
  })

  it('finds every loop bead where it is drawn, turned a quarter or not', () => {
    for (const turned of [earring(), changed(earring(), { settings: { loopDrop: 3 } })]) {
      const geometry = frameGeometryOf(turned, frameIdIn(turned))
      for (const position of geometry.positions()) {
        const { box, angle } = geometry.place(position)!
        // Its middle and a point near one end, along the way it lies.
        const [x, y, near] = [box.x + box.width / 2, box.y + box.height / 2, box.height * 0.4]
        expect(geometry.positionAt({ x, y })).toEqual(position)
        expect(geometry.positionAt({ x: x - Math.sin(angle) * near, y: y + Math.cos(angle) * near })).toEqual(position)
      }
    }
  })

  it('fills all its loops from one of them, and not its top', () => {
    const project = earring()
    const filled = beadsShown(onLayer(project, FRAME_ID, (sheet) => fillArea(sheet, 1000, 0, RED)))
    expect(painted(filled)).toEqual(loopNames(project).sort())
  })

  it('keeps the beads that still have a place as Width or Loop drop changes, folding the rest until they come back', () => {
    for (const [wide, small] of [[{ topWidth: 10 }, { topWidth: 7 }], [{ loopDrop: 4 }, { loopDrop: 0 }]] as const) {
      const before = paintLoops(earring({ ...settings, ...wide }))
      const smaller = changed(before, { settings: small })
      const kept = new Set(loopNames(smaller))
      expect(painted(beadsShown(smaller))).toEqual(loopNames(before).filter((name) => kept.has(name)).sort())
      expect(painted(frameOf(smaller)!.folded!)).toEqual(loopNames(before).filter((name) => !kept.has(name)).sort())
      expect(beadsShown(changed(smaller, { settings: wide }))).toEqual(beadsShown(before))
    }
  })

  it('holds as many of a new Bead as fit once Replace Bead has laid it out again, folding the rest until the old one is back', () => {
    const before = paintLoops(earring())
    const rebeaded = (project: Project, id: string) => relaidInBead(project, replaceBead(project, findBead(id)!, FRAME_ID), FRAME_ID)
    // A cube is deeper than a Delica on the loops' thread, so fewer fit.
    const cubes = rebeaded(before, 'toho/cube/1.5mm')
    expect(painted(beadsShown(cubes))).toEqual(loopNames(cubes).sort())
    expect(loopNames(cubes).length).toBeLessThan(loopNames(before).length)
    expect(beadsShown(rebeaded(cubes, 'miyuki/delica/11-0'))).toEqual(beadsShown(before))
  })

  it('takes Loop drop from its bottom handle and Width from its sides', () => {
    const project = earring()
    const { rows, columns } = frameOf(project)!
    const down = changed(project, { set: { row: 0, column: 0, rows: rows + 3, columns } })
    expect(frameOf(down)!.settings).toEqual({ ...settings, loopDrop: 3 })
    // An odd Width's first bead of drop takes up the room its middle strand had, no row more; the handle goes past it.
    const eleven = earring({ ...settings, topWidth: 11, topRows: 11 })
    const { rows: tall, columns: across } = frameOf(eleven)!
    expect(frameOf(changed(eleven, { settings: { loopDrop: 1 } }))!.rows).toBe(tall)
    expect(frameOf(changed(eleven, { set: { row: 0, column: 0, rows: tall + 2, columns: across } }))!.settings).toMatchObject({ loopDrop: 3 })
    const wide = changed(project, { set: { row: 0, column: 0, rows, columns: columns + 4 } })
    expect(frameOf(wide)!.settings).toEqual({ ...settings, topWidth: 10 })
    // Deeper loops hang lower, the top staying where it is.
    const boxOf = (each: Project) => frameBoxesOf(each, FRAME_ID)!.frame
    expect(boxOf(wide).top).toBeCloseTo(boxOf(project).top)
    expect(boxOf(wide).bottom).toBeGreaterThan(boxOf(project).bottom)
  })

  it('weaves its top and then its loops, each from its left base bead round to its right one, the outermost first', () => {
    const project = earring({ ...settings, pair: true })
    const order = frameRowOrder(project, frameIdIn(project))
    const passes = Array.from({ length: order.count }, (_unused, pass) => ({ step: order.stepOf!(pass)!, beads: order.positionsOf(pass) }))
    expect(passes.flatMap(({ beads }) => beads.map(nameOf)).sort()).toEqual(layoutOf(project).positions.map(nameOf).sort())
    const fringe = passes.filter(({ step }) => step.kind !== 'row')
    const each = [
      { kind: 'loop', number: 1, beads: [1, 7] },
      { kind: 'loop', number: 2, beads: [2, 6] },
      { kind: 'loop', number: 3, beads: [3, 5] },
      { kind: 'strand', number: 4 },
    ]
    expect(fringe.map(({ step }) => step)).toEqual([...each, ...each])
    const [first] = fringe
    expect([first!.beads[0], first!.beads.at(-1)]).toEqual([{ row: 1000, column: 0 }, { row: 1000, column: 6 }])
  })

  describe('under a Selection (ticket 1437)', () => {
    const single = { ...settings, topWidth: 10, topRows: 10 } as const
    const pair = { ...single, pair: true } as const
    const sheetOf = (project: Project) => layerSheet(project, FRAME_ID)
    const loopsOn = (project: Project, index = 0) => sheetOf(project).geometry.parts!.loops[index]!
    /** The names of one earring's loop beads. */
    const ownNames = (project: Project, index = 0) => loopNames(project).filter((name) => Number(name.split(':')[1]) >= 1000 === (index === 1))
    const positionsOf = (names: readonly string[]) => names.map((name) => ({ row: Number(name.split(':')[0]), column: Number(name.split(':')[1]) }))
    const paintNames = (project: Project, names: readonly string[], color = RED) => onLayer(project, FRAME_ID, (sheet) => paintCells(sheet, positionsOf(names), color))
    const cellAt = (project: Project, name: string) => ({ ...cellOfBead(sheetOf(project), positionsOf([name])[0]!), layer: FRAME_ID })
    /** The Selection a drag from one bead to another marks out. */
    const dragged = (project: Project, from: string, to: string): Selection => selectionBetween(cellAt(project, from), cellAt(project, to), FRAME_ID)
    /** One far past an earring on every side, begun on its loops. */
    const past = (project: Project, index = 0): Selection => ({ top: -100, left: loopsOn(project, index).base - 100, rows: 300, columns: 300, layer: FRAME_ID })
    const heldBy = (project: Project, selection: Selection) => selectionCells(sheetOf(project), selection, () => true).map(nameOf)
    const inMode = (mode: MirrorSetting['mode']): MirrorSetting => ({ ...MIRROR_OFF, mode, axes: { ...MIRROR_OFF.axes, leftRight: true }, place: { layer: 'frame' } })

    it.each([0, 1])('holds only the loops of the earring it began on, %i, however far it goes, turned or not', (index) => {
      for (const project of [earring(pair), rotateFrame(earring(pair), FRAME_ID)!]) {
        expect(heldBy(project, past(project, index)).sort()).toEqual(ownNames(project, index).sort())
      }
    })

    it('holds the beads whose centres lie in its rectangle on screen', () => {
      const project = earring(pair)
      const { place } = sheetOf(project).geometry
      const middle = (name: string) => {
        const { box } = place(positionsOf([name])[0]!)!
        return { y: box.y + box.height / 2 }
      }
      // From the outermost loop's left end across to its right one, down two of its beads.
      const held = heldBy(project, dragged(project, '1000:0', '1001:9'))
      const deepest = Math.max(...held.map((name) => middle(name).y))
      expect(held).toEqual(expect.arrayContaining(['1000:0', '1001:0', '1000:9', '1001:9', '1000:4']))
      expect(held.length).toBeLessThan(ownNames(project).length)
      for (const name of ownNames(project)) if (middle(name).y < middle('1001:0').y) expect(held).toContain(name)
      expect(deepest).toBeLessThan(middle('1004:0').y)
    })

    it('fills and clears the loops it holds, and leaves the top and the other earring', () => {
      const project = earring(pair)
      const filled = paintLayerSelection(project, past(project, 1), RED)
      expect(painted(beadsShown(filled))).toEqual(ownNames(project, 1).sort())
      expect(painted(beadsShown(paintLayerSelection(filled, past(project, 1), null)))).toEqual([])
    })

    it.each([[0, 1], [1, 0]])('pastes earring %i\'s loops bead for bead onto earring %i\'s', (from, onto) => {
      const made = earring(pair)
      const some = ownNames(made, from).filter((_name, at) => at % 3 !== 1)
      const project = paintNames(made, some)
      const block = copyLayerSelection(project, past(project, from))!
      const first = heldBy(project, past(project, from)).find((name) => some.includes(name))!
      const moved = (name: string) => nameOf({ ...positionsOf([name])[0]!, column: positionsOf([name])[0]!.column + (onto - from) * 1000 })
      const at = cellAt(project, moved(first))
      expect(pasteLostCount(project, block, at)).toEqual({ count: 0, loss: 'shape' })
      expect(painted(beadsShown(pasteOnLayer(project, block, at)))).toEqual([...some, ...some.map(moved)].sort())
    })

    it('drops and counts what a Paste puts past the loops, never onto the top or the other earring', () => {
      const made = earring(pair)
      const project = paintNames(made, ownNames(made))
      const block = copyLayerSelection(project, past(project))!
      // Its first bead aimed at the bottom of the outermost loop: nearly all of it hangs past the shape.
      const at = cellAt(project, '1012:0')
      const { count, loss } = pasteLostCount(project, block, at)
      expect(loss).toBe('shape')
      expect(count).toBeGreaterThan(0)
      const cleared = paintLayerSelection(project, past(project), null)
      const landed = painted(beadsShown(pasteOnLayer(cleared, block, at)))
      expect(landed).toHaveLength(ownNames(project).length - count)
      expect(ownNames(project)).toEqual(expect.arrayContaining(landed))
    })

    it('takes a block of the top\'s beads by where they lie, whatever their Technique and direction', () => {
      const made = earring(pair)
      const project = paintNames(made, ['0:3', '0:4', '0:5'])
      const top = sheetOf(project).geometry.parts!.all[0]!
      const block = copyLayerSelection(project, { top: top.span.row, left: top.base + top.span.column, rows: top.span.rows, columns: top.span.columns, layer: FRAME_ID })!
      const at = cellAt(project, '1000:0')
      expect(pasteLostCount(project, block, at)).toEqual({ count: 0, loss: 'shape' })
      expect(painted(beadsShown(pasteOnLayer(project, block, at)))).toEqual(['0:3', '0:4', '0:5', '1000:0', '1000:1', '1000:2'])
    })

    it('turns its beads a quarter on the loops alone, each on the nearest free place', () => {
      const made = earring(pair)
      const left = ownNames(made).filter((name) => Number(name.split(':')[1]) < 5)
      const project = paintNames(paintNames(made, left), ['0:2'])
      const { box, cellAt: at } = loopsOn(project)
      const round = selectionBetween(at(box), at({ x: box.x + box.width, y: box.y + box.height }), FRAME_ID)
      const { project: turned, dropped, selection } = rotateLayerSelection(project, round)
      expect(sheetOf(turned).geometry.parts!.of(selection.left)).toMatchObject({ base: loopsOn(made).base })
      const after = painted(beadsShown(turned))
      expect(after).toContain('0:2')
      expect(after).toHaveLength(1 + left.length - dropped)
      // The left half comes to lie at the top: some of it on the loops' other side, some past them.
      const loops = after.filter((name) => name !== '0:2')
      expect([loops.length > 0, dropped > 0, loops.some((name) => !left.includes(name))]).toEqual([true, true, true])
      expect(ownNames(made)).toEqual(expect.arrayContaining(loops))
    })

    it('pastes under Mirror and Repeat too: on the other side of one earring, and across a pair', () => {
      const landed = (project: Project, mode: MirrorSetting['mode']) => {
        const block = copyLayerSelection(paintNames(project, ['1001:1']), dragged(project, '1001:1', '1001:1'))!
        return painted(beadsShown(pasteOnLayer(project, block, cellAt(project, '1003:0'), inMode(mode))))
      }
      expect(landed(earring(single), 'mirror')).toEqual(['1003:0', '1003:9'])
      expect(landed(earring(pair), 'mirror')).toEqual(['1003:0', '1003:1009'])
      expect(landed(earring(pair), 'repeat')).toEqual(['1003:0', '1003:1000'])
    })

    it.each([7, 10])('numbers both ends of each loop at Width %i as Row progress counts it, and a middle strand last', (topWidth) => {
      const project = earring({ ...pair, topWidth, topRows: topWidth })
      const order = frameRowOrder(project, frameIdIn(project))
      for (const { ends, layout } of sheetOf(project).geometry.parts!.loops) {
        const names = new Set(layout.positions.map(nameOf))
        for (let pass = 0; pass < order.count; pass += 1) {
          const [step, beads] = [order.stepOf!(pass)!, order.positionsOf(pass)]
          if ((step.kind !== 'loop' && step.kind !== 'strand') || !names.has(nameOf(beads[0]!))) continue
          const joined = step.kind === 'loop' ? step.beads.map((bead) => bead - 1) : [(topWidth - 1) / 2]
          expect(ends.filter(({ number }) => number === step.number).map(({ column }) => column)).toEqual(joined)
        }
        expect(ends.map(({ column }) => column)).toEqual(Array.from({ length: topWidth }, (_unused, at) => at))
      }
    })
  })

  it('lands every counterpart of every bead of a pair in Repeat mode', () => {
    const project = earring({ ...settings, topWidth: 10, pair: true })
    const setting = { ...MIRROR_OFF, mode: 'repeat' as const, axes: { ...MIRROR_OFF.axes, leftRight: true }, place: { layer: 'frame' as const } }
    const first = loopBeads(layoutOf(project)).filter(({ column }) => column < 1000)
    const { positions, dropped } = counterparts(layerSheet(project, FRAME_ID), setting, first.map(({ row, column }) => ({ row, column })))
    expect([dropped, positions.map(nameOf).sort()]).toEqual([0, loopNames(project).sort()])
  })

  it('lays the second earring as the first\'s reflection under the Mirror', () => {
    const project = earring({ ...settings, topWidth: 10, pair: true })
    const setting = { ...MIRROR_OFF, mode: 'mirror' as const, axes: { ...MIRROR_OFF.axes, leftRight: true }, place: { layer: 'frame' as const } }
    const first = loopBeads(layoutOf(project)).filter(({ column }) => column < 1000)
    const { positions, dropped } = counterparts(layerSheet(project, FRAME_ID), setting, first.map(({ row, column }) => ({ row, column })))
    expect(dropped).toBe(0)
    expect(positions.map(nameOf).sort()).toEqual(loopNames(project).sort())
  })

  it('comes back from the Project file with every bead where it was', () => {
    const project = paintLoops(earring({ ...settings, loopDrop: 2 }))
    const [opened] = parseProjectsFile(serializeProject(project)).projects
    expect(frameOf(opened!)!.settings).toEqual(frameOf(project)!.settings)
    expect(beadsShown(opened!)).toEqual(beadsShown(project))
    expect(colorAt(beadsShown(opened!), 1001, 0)).toBe(RED)
  })
})
