import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { deleteAll } from '../../domain/drawing'
import { rowMarksOn, withRowMarks } from '../../domain/layerRecord'
import { addedColorId } from '../../domain/palette'
import { frameIdIn } from '../../testUtils/frameId'
import { NEW, OLD, replaceColorHarness, TEAL } from '../../testUtils/replaceColorHarness'

function setup(options?: Parameters<typeof replaceColorHarness>[0]) {
  const { flow, ...rest } = replaceColorHarness(options)
  return { ...flow, ...rest }
}

describe('replacing a color (ticket 1470)', () => {
  it('applies each choice at once to the beads it opened with, and stays open', () => {
    const { open, choose, replacing, canvas, palette } = setup()
    open(OLD, 'edit-palette')
    expect(replacing.value).toMatchObject({ color: { hex: OLD }, worn: { hex: OLD }, count: 2 })
    choose(TEAL)
    expect(canvas()).toEqual({ 0: { 0: TEAL, 1: TEAL, 2: TEAL } })
    choose(NEW, { catalog: 'delica', code: 'DB200' })
    expect(canvas()).toEqual({ 0: { 0: NEW, 1: NEW, 2: TEAL } })
    expect(palette()).toEqual([TEAL, NEW])
    expect(replacing.value?.worn).toMatchObject({ hex: NEW, code: 'DB200' })
    expect(replacing.value?.offered.colors.map((color) => color.hex)).toEqual([OLD, TEAL, NEW])
  })

  it('closes with one Undo step for the visit and a toast that counts the beads and undoes them', () => {
    const { open, choose, close, replacing, showToast, harness, start, canvas } = setup()
    open(OLD, 'edit-palette')
    choose(TEAL)
    choose(NEW)
    close()
    expect(replacing.value).toBeUndefined()
    expect(showToast).toHaveBeenCalledExactlyOnceWith('color-replaced', '2 beads replaced', 'info', { label: 'Undo', run: expect.any(Function) })
    showToast.mock.lastCall![3].run()
    expect(canvas()).toEqual(start.layers[0].beads)
    expect(harness.project).toMatchObject({ palette: start.palette, paletteLetters: start.paletteLetters })
    expect(harness.history.canUndo.value).toBe(false)
  })

  it('leaves no step and no toast when the old color was chosen last', () => {
    const { open, choose, close, showToast, harness, start, canvas } = setup()
    open(OLD, 'edit-palette')
    choose(NEW)
    choose(OLD)
    close()
    expect(canvas()).toEqual(start.layers[0].beads)
    expect(harness.history.canUndo.value).toBe(false)
    expect(showToast).not.toHaveBeenCalled()
  })

  it('changes a color no bead is painted in, as an Undo step without a toast', () => {
    const { open, choose, close, showToast, harness, palette } = setup({ beads: {} })
    open(OLD, 'edit-palette')
    choose(NEW)
    close()
    expect(palette()).toEqual([TEAL, NEW])
    expect(harness.history.canUndo.value).toBe(true)
    expect(showToast).not.toHaveBeenCalled()
  })

  it('goes on painting with the new color, and with the old one again after Undo', async () => {
    const { open, choose, close, harness, selectedColorId } = setup()
    open(OLD, 'edit-palette')
    choose(NEW)
    expect(selectedColorId.value).toBe(addedColorId(NEW))
    close()
    await nextTick()
    harness.history.onUndo()
    await nextTick()
    expect(selectedColorId.value).toBe(addedColorId(OLD))
    harness.history.onRedo()
    await nextTick()
    expect(selectedColorId.value).toBe(addedColorId(NEW))
  })

  it('leaves another painting color alone', () => {
    const { open, choose, selectedColorId } = setup({ selected: TEAL })
    open(OLD, 'edit-palette')
    choose(NEW)
    expect(selectedColorId.value).toBe(addedColorId(TEAL))
  })

  it('closes when its opener is pressed again, and goes on to another color when that one is', () => {
    const { open, choose, replacing, showToast } = setup()
    open(OLD, 'colors-used')
    open(OLD, 'colors-used')
    expect(replacing.value).toBeUndefined()
    open(OLD, 'colors-used')
    choose(NEW)
    open(TEAL, 'colors-used')
    expect(showToast).toHaveBeenCalledOnce()
    expect(replacing.value).toMatchObject({ color: { hex: TEAL }, count: 1 })
  })

  it('goes without a toast when another edit changes the Project under it', () => {
    const { open, choose, replacing, showToast, harness, canvas } = setup()
    open(OLD, 'colors-used')
    choose(NEW)
    harness.edit('exempt', deleteAll)
    expect(replacing.value).toBeUndefined()
    expect(showToast).not.toHaveBeenCalled()
    harness.history.onUndo()
    expect(canvas()).toEqual({ 0: { 0: NEW, 1: NEW, 2: TEAL } })
  })

  it('stays open when what is no bead and no color changes, and keeps that', () => {
    const { open, choose, replacing, harness, canvas } = setup()
    open(OLD, 'colors-used')
    harness.replaceProject(withRowMarks(harness.project, 'canvas', false))
    choose(NEW)
    expect(replacing.value).toBeDefined()
    expect(rowMarksOn(harness.project, 'canvas')).toBe(false)
    expect(canvas()).toEqual({ 0: { 0: NEW, 1: NEW, 2: TEAL } })
  })

  it('closes without a toast when the Project is open elsewhere, and does not open there', async () => {
    const { open, choose, replacing, readOnly, showToast } = setup()
    open(OLD, 'colors-used')
    choose(NEW)
    readOnly.value = true
    await nextTick()
    expect(replacing.value).toBeUndefined()
    expect(showToast).not.toHaveBeenCalled()
    open(TEAL, 'colors-used')
    expect(replacing.value).toBeUndefined()
  })
})

describe('replacing the colors of a Selection (ticket 1471)', () => {
  /** Two of OLD and one TEAL, a third OLD below them. */
  const beads = { 0: { 0: OLD, 1: OLD, 2: TEAL }, 2: { 0: OLD } }
  const selection = { top: 0, left: 0, rows: 2, columns: 3 }

  it('gives every selected bead the color, keeps the old ones in the Palette and goes on painting with its own', () => {
    const { openSelection, choose, close, replacing, canvas, palette, showToast, selectedColorId } = setup({ beads })
    openSelection(selection)
    expect(replacing.value).toMatchObject({ color: undefined, worn: undefined, count: 3 })
    expect(replacing.value?.colors.map(({ color, count }) => [color.hex, count])).toEqual([[OLD, 2], [TEAL, 1]])
    choose(NEW)
    expect(replacing.value?.worn?.hex).toBe(NEW)
    expect(canvas()).toEqual({ 0: { 0: NEW, 1: NEW, 2: NEW }, 2: { 0: OLD } })
    expect(palette()).toEqual([OLD, TEAL, NEW])
    expect(selectedColorId.value).toBe(addedColorId(OLD))
    close()
    expect(showToast.mock.lastCall![1]).toBe('3 beads replaced')
  })

  it('narrows to one color, and each keeps its own replacement', () => {
    const { openSelection, narrow, choose, close, replacing, canvas, showToast, harness, start } = setup({ beads })
    openSelection(selection)
    narrow(OLD)
    expect(replacing.value).toMatchObject({ color: { hex: OLD }, worn: { hex: OLD }, count: 2 })
    choose(NEW, { catalog: 'delica', code: 'DB200' })
    narrow(TEAL)
    choose(NEW)
    narrow(OLD)
    choose(TEAL)
    expect(canvas()).toEqual({ 0: { 0: TEAL, 1: TEAL, 2: NEW }, 2: { 0: OLD } })
    expect(harness.project.paletteCodes?.[NEW]).toEqual({ catalog: 'delica', code: 'DB200' })
    narrow(TEAL)
    expect(replacing.value?.worn?.hex).toBe(NEW)
    choose(TEAL)
    close()
    expect(showToast.mock.lastCall![1]).toBe('2 beads replaced')
    harness.history.onUndo()
    expect(canvas()).toEqual(start.layers[0].beads)
    expect(harness.history.canUndo.value).toBe(false)
  })

  it('has no choice to make with one color, closes when its button is pressed again, and does not open on empty positions', () => {
    const { openSelection, replacing } = setup({ beads })
    openSelection({ top: 0, left: 0, rows: 1, columns: 2 })
    expect(replacing.value).toMatchObject({ color: { hex: OLD }, count: 2 })
    openSelection(selection)
    expect(replacing.value).toBeUndefined()
    openSelection({ top: 1, left: 0, rows: 1, columns: 3 })
    expect(replacing.value).toBeUndefined()
  })
})

describe('showing a color before it is chosen (ticket 1473)', () => {
  const selection = { top: 0, left: 0, rows: 1, columns: 3 }
  /** What stands out on the Canvas. */
  const standing = (flow: ReturnType<typeof setup>) => flow.look.value?.beads.get(flow.start.layers[0].id)

  it('dims the beads that stay from opening to a press, and again when the old color is pressed', () => {
    const flow = setup()
    expect(flow.look.value).toBeUndefined()
    flow.open(OLD, 'edit-palette')
    expect(flow.look.value).toMatchObject({ dims: true, shown: undefined })
    expect(standing(flow)).toEqual({ 0: { 0: OLD, 1: OLD } })
    flow.choose(NEW)
    expect(flow.look.value).toBeUndefined()
    flow.choose(OLD)
    expect(flow.look.value).toMatchObject({ dims: true })
    flow.close()
    expect(flow.look.value).toBeUndefined()
  })

  it('shows the color pointed at with its letter, after a press too, and edits nothing', () => {
    const flow = setup()
    flow.preview(TEAL)
    expect(flow.look.value).toBeUndefined()
    flow.open(OLD, 'edit-palette')
    flow.preview(NEW)
    expect(flow.look.value).toMatchObject({ dims: true, shown: { hex: NEW, letter: 'C' } })
    expect(flow.harness.project).toEqual(flow.start)
    expect(flow.harness.history.canUndo.value).toBe(false)
    flow.preview()
    expect(flow.look.value?.shown).toBeUndefined()

    flow.choose(NEW)
    flow.preview(TEAL)
    expect(flow.look.value).toMatchObject({ dims: true, shown: { hex: TEAL } })
    expect(standing(flow)).toEqual({ 0: { 0: OLD, 1: OLD } })
    flow.choose(TEAL)
    expect(flow.look.value).toBeUndefined()
  })

  it("dims all but the Selection's color that is chosen, after a press on all of them too", () => {
    const flow = setup()
    flow.openSelection(selection)
    expect(standing(flow)).toEqual({ 0: { 0: OLD, 1: OLD, 2: TEAL } })
    flow.choose(NEW)
    flow.narrow(TEAL)
    expect(standing(flow)).toEqual({ 0: { 2: TEAL } })
    flow.choose(OLD)
    flow.narrow(TEAL)
    expect(flow.look.value).toBeUndefined()
  })

  it("traces a pointed row's beads without the dim, only while the menu is closed", () => {
    const flow = setup({ framed: { 0: { 0: OLD } } })
    flow.trace(OLD, { frame: frameIdIn(flow.start) })
    expect(flow.look.value).toMatchObject({ dims: false })
    expect(standing(flow)).toEqual({})
    flow.open(OLD, 'colors-used')
    flow.trace(TEAL)
    flow.close()
    expect(flow.look.value).toBeUndefined()
  })
})
