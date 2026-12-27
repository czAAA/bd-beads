// @vitest-environment node
import { frameIdIn } from '../testUtils/frameId'
import { type OwnRowProgress } from './rowProgress'
import type { Project } from './project'
import { changeFrame } from './changeFrame'
import { describe, expect, it } from 'vitest'
import { createProject } from './createProject'
import { moveToRow, rowProgressOf, type SeenRowProgress } from './rowProgress'
import { decodeProject, encodeProject } from './projectEncoding'
import { normalizeProject } from './storedProject'
import { rotateCanvas, turnTableTo } from './rotate'
import { coversOf } from './sheets'
import { tableTurnOf } from './table'
import { BEAD_CATALOG } from './beads'
import { beadOrderOn, beadsOfLayer, canvasOf, colorCountsOn, frameOf, orientationOf, withBeadOrder, withColorCounts } from './layerRecord'
import { replaceBead } from './projectBead'
import { frameSheetOf, withLayers } from '../testUtils/layerFields'
import { legacyRecordOf } from '../testUtils/legacyFile'
import { MIRROR_OFF, mirrorSettingOf, withMirrorPlace, type MirrorSetting } from './mirror'

const cubeBead = BEAD_CATALOG.find((bead) => bead.id === 'toho/cube/1.5mm')!

describe('normalizeProject', () => {
  it("reads each layer's own Bead back, and the Palette as it was, though the Frame's Bead is another (ticket 0665, ADR 0103)", () => {
    const delica = BEAD_CATALOG.find((bead) => bead.id === 'miyuki/delica/11-0')!
    const framed = replaceBead(createProject({ technique: 'loom', beadId: cubeBead.id, size: { width: 3, height: 4, unit: 'beads' } }), delica)
    const reopened = normalizeProject(decodeProject(JSON.parse(JSON.stringify(encodeProject(framed)))))

    expect([canvasOf(reopened).beadId, frameOf(reopened)!.beadId]).toEqual([cubeBead.id, delica.id])
    expect(reopened.palette).toEqual(framed.palette)
    expect(reopened.paletteLetters).toEqual(framed.paletteLetters)
  })

  it('turns a layer copy of the Delica 11/0 with its old swapped sizes the right way round, and leaves other sizes alone (ticket 0722)', () => {
    const delica = BEAD_CATALOG.find((bead) => bead.id === 'miyuki/delica/11-0')!
    const saved = JSON.parse(JSON.stringify(replaceBead(createProject({ technique: 'loom', beadId: cubeBead.id, size: { width: 3, height: 4, unit: 'beads' } }), delica)))
    const withSizes = (widthMm: number, heightMm: number) => {
      const stored = structuredClone(saved)
      for (const layer of stored.layers) layer.bead = { ...layer.bead, widthMm, heightMm }
      return frameOf(normalizeProject(stored))!.bead
    }

    expect(withSizes(1.6, 1.3)).toMatchObject({ widthMm: 1.3, heightMm: 1.6 })
    expect(withSizes(1.3, 1.6)).toMatchObject({ widthMm: 1.3, heightMm: 1.6 })
    expect(withSizes(1.7, 1.2)).toMatchObject({ widthMm: 1.7, heightMm: 1.2 })
  })

  it('gives a Project saved as a fixed grid beads by position and a Frame the size of that grid (ADR 0026)', () => {
    const { beads: _beads, frame: _frame, ...base } = legacyRecordOf(createProject({ technique: 'loom', beadId: cubeBead.id, size: { width: 3, height: 2, unit: 'beads' } }))
    const legacy = {
      ...base,
      columns: 3,
      rows: 2,
      grid: [
        [{ color: '#f00' }, { color: null }, { color: null }],
        [{ color: null }, { color: null }, { color: '#0f0' }],
      ],
    }

    const normalized = normalizeProject(legacy)

    expect(frameSheetOf(normalized)).toMatchObject({ technique: 'loom', columns: 3, rows: 2, beads: { 0: { 0: '#f00' }, 1: { 2: '#0f0' } } })
    expect(coversOf(normalized)[0]!.frame).toEqual({ row: 0, column: 0, columns: 3, rows: 2 })
    expect(beadsOfLayer(normalized, 'canvas')).toEqual({})
    expect(normalized).not.toHaveProperty('grid')
    expect(normalized).not.toHaveProperty('columns')
    expect(normalized).not.toHaveProperty('rows')
  })

  it('keeps a turned canvas through a save and load, and turns on from there (ticket 471)', () => {
    const turned = rotateCanvas(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 3, height: 2, unit: 'beads' } }))
    const loaded = normalizeProject(JSON.parse(JSON.stringify(turned)))
    expect(orientationOf(loaded)).toBe(90)
    expect(orientationOf(rotateCanvas(rotateCanvas(rotateCanvas(loaded))))).toBe(0)
  })

  it('keeps the Mirror and its place through a save and load, and a closed one closed (ticket 0750; a broken record is readMirrorSetting\'s own test)', () => {
    const placed = withMirrorPlace(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 3, height: 2, unit: 'beads' } }), { layer: 'canvas', area: { row: 1, column: 2, rows: 3, columns: 4 } })
    expect(mirrorSettingOf(normalizeProject(JSON.parse(JSON.stringify(placed))))).toEqual(mirrorSettingOf(placed))
    const closed = withMirrorPlace(placed, undefined)
    expect(mirrorSettingOf(normalizeProject(JSON.parse(JSON.stringify(closed)))).place).toBeNull()
  })

  it('opens a Canvas Area its Mirror does not fit grown right and down to the nearest Fitting size, its settings as saved (ticket 1029)', () => {
    const project = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 3, height: 2, unit: 'beads' } })
    const mirror: MirrorSetting = { ...MIRROR_OFF, mode: 'repeat', axes: { ...MIRROR_OFF.axes, leftRight: true }, counts: { leftRight: 2, topBottom: 1 }, place: { layer: 'canvas', area: { row: 1, column: 2, rows: 4, columns: 25 } } }
    const opened = normalizeProject(JSON.parse(JSON.stringify({ ...project, mirror })))
    expect(mirrorSettingOf(opened)).toEqual({ ...mirror, place: { layer: 'canvas', area: { row: 1, column: 2, rows: 4, columns: 27 } } })
    expect(opened.updatedAt).toBe(project.updatedAt)
  })

  it('keeps the Table turned to any angle through a save and load, and reads a broken one as upright (tickets 0672, 1237)', () => {
    const twisted = turnTableTo(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 3, height: 2, unit: 'beads' } }), 37.5)
    const loaded = normalizeProject(JSON.parse(JSON.stringify(twisted)))
    expect(tableTurnOf(loaded)).toBe(37.5)
    expect(canvasOf(loaded).orientation).toBe(0)
    const broken = JSON.parse(JSON.stringify(twisted))
    broken.layers[0].tableTurn = 'sideways'
    expect(tableTurnOf(normalizeProject(broken))).toBe(0)
    broken.layers[0].tableTurn = 400
    expect(tableTurnOf(normalizeProject(broken))).toBe(40)
  })

  it('opens an older Canvas twisted to any angle as its nearest quarter turn and the Table turn of the rest (ticket 1237)', () => {
    const upright = JSON.parse(JSON.stringify(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 3, height: 2, unit: 'beads' } })))
    for (const [stored, orientation, tableTurn] of [[37.5, 0, 37.5], [50, 90, 320], [90, 90, 0], ['sideways', 0, 0], [400, 0, 40]] as const) {
      upright.layers[0].orientation = stored
      const opened = normalizeProject(upright)
      expect([canvasOf(opened).orientation, tableTurnOf(opened)]).toEqual([orientation, tableTurn])
    }
  })

  it('backfills row progress and the rotation on a Project saved before they existed', () => {
    const { rowProgress: _rowProgress, rotation: _rotation, ...legacy } = legacyRecordOf(
      createProject({
        technique: 'loom',
        beadId: cubeBead.id,
        size: { width: 15, height: 15, unit: 'mm' },
      }),
    )

    const normalized = normalizeProject(legacy as never)

    expect(rowProgressOf(normalized, frameIdIn(normalized))).toBe(0)
    expect(orientationOf(normalized)).toBe(0)
  })

  it('reads ticket 28\'s two-position `rotated` boolean as its nearest quarter turn (ticket 171)', () => {
    const { rotation: _rotation, ...legacy } = legacyRecordOf(
      createProject({
        technique: 'loom',
        beadId: cubeBead.id,
        size: { width: 15, height: 15, unit: 'mm' },
      }),
    )

    expect(orientationOf(normalizeProject({ ...legacy, rotated: false } as never))).toBe(0)
    expect(orientationOf(normalizeProject({ ...legacy, rotated: true } as never))).toBe(90)
  })

  it('drops the color-to-bead override field a Project saved before ticket 36 may still carry (ADR 0007)', () => {
    const legacy = {
      ...legacyRecordOf(
        createProject({
          technique: 'loom',
          beadId: cubeBead.id,
          size: { width: 15, height: 15, unit: 'mm' },
        }),
      ),
      colorBeadOverrides: { red: 'miyuki-delica-11-0' },
    }

    const normalized = normalizeProject(legacy)

    expect((normalized as unknown as { colorBeadOverrides?: unknown }).colorBeadOverrides).toBeUndefined()
  })

  it('drops the stored real-world size a Project saved before ADR 0026 still carries, and keeps its grid', () => {
    const base = createProject({ technique: 'loom', beadId: cubeBead.id, size: { width: 15, height: 30, unit: 'mm' } })
    const legacy = { ...legacyRecordOf(base), widthMm: 15, heightMm: 30 }

    const normalized = normalizeProject(legacy)

    expect(normalized).not.toHaveProperty('widthMm')
    expect(normalized).not.toHaveProperty('heightMm')
    expect(frameOf(normalized)!.columns).toBe(10)
    expect(frameOf(normalized)!.rows).toBe(20)
    expect(beadsOfLayer(normalized, 'canvas')).toBe(beadsOfLayer(base, 'canvas'))
  })

  it('clamps a count that no longer fits the Frame', () => {
    const base = createProject({
      technique: 'loom',
      beadId: cubeBead.id,
      size: { width: 15, height: 30, unit: 'mm' }, // 10 columns x 20 rows
    })

    const normalized = normalizeProject(withLayers(base, { rowProgress: 999 }))

    expect(rowProgressOf(normalized, frameIdIn(normalized))).toBe(20)
  })
})

describe('a Project saved with the retired Lift (ticket 1177, removed)', () => {
  it('still opens, the setting dropped', () => {
    const stored = JSON.parse(JSON.stringify(createProject({ technique: 'loom', beadId: cubeBead.id, size: { width: 3, height: 4, unit: 'beads' } })))
    stored.layers.find((layer: object) => 'rowProgress' in layer).lifted = true
    expect(frameOf(normalizeProject(stored))).not.toHaveProperty('lifted')
  })
})


describe('Row progress saved while the way could be chosen (ticket 1292)', () => {
  const made = (technique: 'loom' | 'peyote' | 'brick') => createProject({ technique, beadId: cubeBead.id, size: { width: 6, height: 8, unit: 'beads' } })
  const opened = (project: Project) => {
    const read = normalizeProject(project)
    return rowProgressOf(read, frameIdIn(read))
  }
  /** A Project as file versions 15 to 18 held it: its Frame `turns` quarters round, the way as seen and its counts. */
  const seen = (technique: 'loom' | 'peyote' | 'brick', turns: number, rowProgress: SeenRowProgress) => {
    const stored = JSON.parse(JSON.stringify(made(technique)))
    Object.assign(stored.layers[1], { angle: 90 * turns, rowProgress })
    return stored as Project
  }

  it.each([
    // The new fixed way as the Frame lies, from file version 15.
    ['loom', 0, 'down'],
    ['loom', 1, 'left'],
    ['peyote', 1, 'right'],
    ['peyote', 0, 'up'],
    ['brick', 0, 'up'],
    ['brick', 2, 'down'],
  ] as const)('keeps a %s Frame\'s count, turned %i quarters, where its saved way runs %s', (technique, turns, way) => {
    expect(opened(seen(technique, turns, { way, [way]: 3 }))).toBe(3)
  })

  it('starts at the first pass where the saved current way runs another way, dropping the other counts', () => {
    expect(opened(seen('loom', 0, { way: 'up', down: 3, up: 2 }))).toBe(0)
    expect(opened(seen('peyote', 1, { way: 'down', down: 3, right: 2 }))).toBe(0)
  })

  /** A Project as a file before version 15 held it: Row progress in the Frame's own rows. */
  const own = (technique: 'loom' | 'peyote' | 'brick', rowProgress: OwnRowProgress) => ({ ...legacyRecordOf(made(technique)), rowProgress }) as unknown as Project

  it('keeps an older file\'s count along the own rows the Technique is woven, however the Frame lies', () => {
    expect(opened(own('loom', { currentRow: 3 }))).toBe(3)
    expect(opened(own('peyote', { reversed: true, currentRow: 0, currentRowBack: 4 }))).toBe(4)
    expect(opened(own('brick', { reversed: true, currentRow: 0, currentRowBack: 2 }))).toBe(2)
  })

  it('starts an older file\'s Frame at the first pass where it ran another end or down its columns', () => {
    expect(opened(own('loom', { reversed: true, currentRow: 3, currentRowBack: 2 }))).toBe(0)
    expect(opened(own('loom', { direction: 'columns', currentRow: 3, currentColumn: 2 }))).toBe(0)
    expect(opened(own('peyote', { currentRow: 4, currentRowBack: 2 }))).toBe(0)
  })

  it('keeps a Custom frame\'s count along its rows whatever way an older file named', () => {
    const open = made('loom')
    const placed = changeFrame(open, { custom: { shape: 'triangle', size: 4, centre: { row: 20, column: 20 } } }, frameIdIn(open))
    if (placed.kind !== 'changed') throw new Error('expected a Triangle')
    const stored = JSON.parse(JSON.stringify(placed.project))
    stored.layers[1].rowProgress = { direction: 'columns', reversed: true, currentRow: 2 }
    delete stored.layers[1].angle
    expect(opened(stored)).toBe(2)
  })

  it('reads back the one count a save of today holds', () => {
    const woven = moveToRow(made('peyote'), 5, frameIdIn(made('peyote')))
    expect(opened(JSON.parse(JSON.stringify(woven)))).toBe(5)
  })
})

describe('Color counts and Bead order, saved with the Frame (tickets 1517, 1518)', () => {
  const project = createProject({ technique: 'loom', beadId: cubeBead.id, size: { width: 3, height: 4, unit: 'beads' } })
  const ref = frameIdIn(project)
  /** Opened again from its save, the Frame's stored fields changed by `fields`. */
  const reopened = (from: Project, fields = {}) => {
    const stored = JSON.parse(JSON.stringify(encodeProject(from)))
    Object.assign(stored.layers[1], fields)
    return normalizeProject(decodeProject(stored))
  }

  it('reads back what a save holds, counts on unless a file says off', () => {
    expect(colorCountsOn(reopened(project), ref)).toBe(true)
    expect(colorCountsOn(reopened(withColorCounts(project, ref, false)), ref)).toBe(false)
    expect(colorCountsOn(reopened(project, { colorCounts: 'no' }), ref)).toBe(true)
  })

  it('reads back the order, off unless a file says on', () => {
    expect(beadOrderOn(reopened(project), ref)).toBe(false)
    expect(beadOrderOn(reopened(withBeadOrder(project, ref, true)), ref)).toBe(true)
    expect(beadOrderOn(reopened(project, { beadOrder: 'yes' }), ref)).toBe(false)
  })
})
