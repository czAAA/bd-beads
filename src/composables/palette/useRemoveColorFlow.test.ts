import { ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import type { BeadMap } from '../../domain/canvas'
import { addedColorId, projectPalette } from '../../domain/palette'
import { createProject } from '../../domain/createProject'
import { lettersOfPalette } from '../../domain/paletteEdits'
import { en } from '../../i18n/en'
import { editHarness } from '../../testUtils/editHarness'
import { useProjectPalette } from '../tools/usePalette'
import { useRemoveColorFlow } from './useRemoveColorFlow'
import { useDialogs } from '../shell/useDialogs'

const base = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 3, height: 3, unit: 'beads' } })
const A = addedColorId('#123456')
const B = addedColorId('#abcdef')

/** A Project whose Palette holds these ids and whose Canvas holds `beads`, the real Palette and Edit over it, and
 * `selected` as the chosen color. */
function setup(ids: string[] = [...[...base.palette], A, B], selected?: string, beads: BeadMap = {}) {
  // Every swatch has its Swatch letter, as a Palette the app made does.
  const layers: typeof base.layers = [{ ...base.layers[0], beads }]
  const harness = editHarness({ ...base, layers, palette: ids, paletteLetters: lettersOfPalette(ids, base.paletteLetters) })
  const { palette, removeAdded, removeSection, paintedBeads } = useProjectPalette({ currentProject: harness.currentProject, edit: harness.edit })
  const selectedColorId = ref(selected)
  const deps = {
    palette,
    removeAdded,
    removeSection,
    paintedBeads,
    selectedColorId,
    onSelectColor: vi.fn((colorId: string) => (selectedColorId.value = colorId)),
    showToast: vi.fn(),
    messages: () => en,
    locale: () => 'en' as const,
    dialogs: useDialogs(),
  }
  /** Presses the Undo in the last toast shown. */
  const undoInToast = () => deps.showToast.mock.lastCall![3].run()
  return { harness, palette, deps, selectedColorId, undoInToast, ...useRemoveColorFlow(deps) }
}

describe('removing an added swatch (tickets 228, 304)', () => {
  it('asks first, naming the color, and Cancel removes nothing', () => {
    const { harness, deps, pendingColorRemovalHex, onRequestRemoveAddedColor, onCancelRemoveAddedColor } = setup()
    onRequestRemoveAddedColor(A)
    expect(pendingColorRemovalHex.value).toBe('#123456')
    onCancelRemoveAddedColor()
    expect(pendingColorRemovalHex.value).toBeUndefined()
    expect(harness.history.canUndo.value).toBe(false)
    expect(deps.showToast).not.toHaveBeenCalled()
  })

  it('confirming removes it as one Edit, steps back to the default color, and the toast\'s Undo puts it back in its slot, selected', () => {
    // Each section's colors stand together (ADR 0103): the default colors', then the Custom colors.
    const ids = [...base.palette, A, B]
    const { harness, palette, deps, selectedColorId, undoInToast, onRequestRemoveAddedColor, onConfirmRemoveAddedColor } = setup(ids, A)
    onRequestRemoveAddedColor(A)
    onConfirmRemoveAddedColor()
    expect(harness.project.palette).toEqual(ids.filter((id) => id !== A))
    expect(selectedColorId.value).toBe(palette.value.defaultColorId)
    expect(deps.showToast).toHaveBeenCalledWith(`palette-removed-${A}`, en.palette.removed, 'info', expect.objectContaining({ label: en.palette.undoButton }))
    undoInToast()
    expect(harness.project.palette).toEqual(ids)
    expect(selectedColorId.value).toBe(A)
    harness.history.onUndo()
    harness.history.onUndo()
    expect(harness.project.palette).toEqual(ids)
  })

  it('removes at once, with no question, where a press is a toggle: the same Edit, toast and Undo (ticket 1092)', () => {
    const { harness, palette, deps, selectedColorId, undoInToast, pendingColorRemovalId, onRemoveAddedColor } = setup(undefined, A)
    const before = harness.project.palette
    onRemoveAddedColor(A)
    expect(pendingColorRemovalId.value).toBeUndefined()
    expect(harness.project.palette).toEqual(before.filter((id) => id !== A))
    expect(selectedColorId.value).toBe(palette.value.defaultColorId)
    expect(deps.showToast).toHaveBeenCalledWith(`palette-removed-${A}`, en.palette.removed, 'info', expect.objectContaining({ label: en.palette.undoButton }))
    undoInToast()
    expect(harness.project.palette).toEqual(before)
  })

  it('gives a color put back by the toast\'s Undo the letter the maker gave it, unless another color took it since (ticket 1092)', () => {
    const { harness, undoInToast, onRemoveAddedColor } = setup()
    const { setLetter } = useProjectPalette({ currentProject: harness.currentProject, edit: harness.edit })
    setLetter('#123456', 'Q')
    onRemoveAddedColor(A)
    undoInToast()
    expect(harness.project.paletteLetters!['#123456']).toBe('Q')

    onRemoveAddedColor(A)
    setLetter('#abcdef', 'Q')
    undoInToast()
    expect(harness.project.paletteLetters!['#abcdef']).toBe('Q')
    expect(harness.project.paletteLetters!['#123456']).not.toBe('Q')
  })

  it('leaves the chosen color alone when another swatch is removed, and its Undo selects nothing', () => {
    const { deps, selectedColorId, undoInToast, onRequestRemoveAddedColor, onConfirmRemoveAddedColor } = setup(undefined, B)
    onRequestRemoveAddedColor(A)
    onConfirmRemoveAddedColor()
    undoInToast()
    expect(selectedColorId.value).toBe(B)
    expect(deps.onSelectColor).not.toHaveBeenCalled()
  })

  it('confirming with nothing pending does nothing', () => {
    const { harness, onConfirmRemoveAddedColor } = setup()
    onConfirmRemoveAddedColor()
    expect(harness.history.canUndo.value).toBe(false)
  })
})

describe('removing a section (tickets 0532, 1226)', () => {
  it('asks first, naming how many leave, and Cancel removes nothing', () => {
    const { harness, pendingSectionRemoval, removeSectionTitle, removeSectionMessage, onRequestRemoveSection, onCancelRemoveSection } = setup([A, ...[...base.palette], B, addedColorId('#fedcba')])
    onRequestRemoveSection('custom')
    expect(pendingSectionRemoval.value).toBe('custom')
    expect([removeSectionTitle.value, removeSectionMessage.value]).toEqual([en.palette.removeAllConfirmTitle, '3 colors will leave the Palette.'])
    onCancelRemoveSection()
    expect(pendingSectionRemoval.value).toBeUndefined()
    expect(harness.history.canUndo.value).toBe(false)
  })

  it('names a catalog\'s section by its own name', () => {
    const { removeSectionTitle, onRequestRemoveSection } = setup()
    onRequestRemoveSection('toho')
    expect(removeSectionTitle.value).toBe('Remove the TOHO colors?')
  })

  it('confirming removes it as one Edit, steps back to the default color, and one Undo in the toast puts each color back in its slot, selected', () => {
    const ids = [...base.palette, A, B]
    const { harness, palette, deps, selectedColorId, undoInToast, onRequestRemoveSection, onConfirmRemoveSection, pendingSectionRemoval } = setup(ids, B)
    onRequestRemoveSection('custom')
    onConfirmRemoveSection()
    expect(pendingSectionRemoval.value).toBeUndefined()
    expect(harness.project.palette).toEqual([...base.palette])
    expect(selectedColorId.value).toBe(palette.value.defaultColorId)
    expect(deps.showToast).toHaveBeenCalledWith('palette-removed-custom', en.palette.removedAll, 'info', expect.objectContaining({ label: en.palette.undoButton }))
    harness.history.onUndo()
    expect(harness.project.palette).toEqual(ids)
    harness.history.onRedo()
    undoInToast()
    expect(harness.project.palette).toEqual(ids)
    expect(selectedColorId.value).toBe(B)
  })

  it('removes a catalog\'s section, its default colors too, and says which one went', () => {
    const { harness, deps, onRequestRemoveSection, onConfirmRemoveSection } = setup([...base.palette, A])
    onRequestRemoveSection('toho')
    onConfirmRemoveSection()
    expect(harness.project.palette).toEqual([A])
    expect(deps.showToast).toHaveBeenCalledWith('palette-removed-toho', 'TOHO colors removed from the Palette.', 'info', expect.anything())
  })

  it('Undo does not select the color again when another was chosen since', () => {
    const { selectedColorId, deps, undoInToast, onRequestRemoveSection, onConfirmRemoveSection } = setup(undefined, A)
    onRequestRemoveSection('custom')
    onConfirmRemoveSection()
    deps.onSelectColor('red')
    undoInToast()
    expect(selectedColorId.value).toBe('red')
  })

  it('keeps a color of another section chosen', () => {
    const { selectedColorId, onRequestRemoveSection, onConfirmRemoveSection } = setup(undefined, 'red')
    onRequestRemoveSection('custom')
    onConfirmRemoveSection()
    expect(selectedColorId.value).toBe('red')
  })

  it('is no Edit and shows no toast for a section the Palette does not show, or with nothing pending', () => {
    const { harness, deps, onRequestRemoveSection, onConfirmRemoveSection } = setup([...base.palette])
    onConfirmRemoveSection()
    onRequestRemoveSection('custom')
    onConfirmRemoveSection()
    expect(harness.history.canUndo.value).toBe(false)
    expect(deps.showToast).not.toHaveBeenCalled()
  })
})

describe('removing a color beads are painted in (ticket 1124)', () => {
  const painted: BeadMap = { 0: { 0: '#123456', 1: '#123456', 2: '#abcdef' }, 1: { 1: '#123456' } }

  it('names the color alone when nothing is painted in it', () => {
    const { removeColorMessage, onRequestRemoveAddedColor } = setup()
    onRequestRemoveAddedColor(A)
    expect(removeColorMessage.value).toBe('#123456 will leave the Palette.')
  })

  it('names how many beads go with it, and confirming takes the color and its beads off as one Undo step', () => {
    const { harness, removeColorMessage, onRequestRemoveAddedColor, onConfirmRemoveAddedColor } = setup(undefined, undefined, painted)
    onRequestRemoveAddedColor(A)
    expect(removeColorMessage.value).toBe('#123456 will leave the Palette. The 3 beads painted in it go too.')
    onConfirmRemoveAddedColor()
    expect(harness.project.palette).not.toContain(A)
    expect(harness.project.layers[0].beads).toEqual({ 0: { 2: '#abcdef' } })
    harness.history.onUndo()
    expect(harness.project.palette).toContain(A)
    expect(harness.project.layers[0].beads).toEqual(painted)
  })

  it("puts the beads back with the color from the toast's Undo, where their places are still empty", () => {
    const { harness, undoInToast, onRemoveAddedColor } = setup(undefined, undefined, painted)
    onRemoveAddedColor(A)
    harness.edit('drawing', (project) => ({ ...project, layers: [{ ...project.layers[0], beads: { ...project.layers[0].beads, 1: { 1: '#abcdef' } } }] }))
    undoInToast()
    expect(harness.project.palette).toContain(A)
    expect(harness.project.layers[0].beads).toEqual({ 0: { 0: '#123456', 1: '#123456', 2: '#abcdef' }, 1: { 1: '#abcdef' } })
  })

  it('asks first where a press would remove it at once', () => {
    const { harness, pendingColorRemovalId, onRemoveAddedColorOrAsk } = setup(undefined, undefined, painted)
    onRemoveAddedColorOrAsk(A)
    expect(pendingColorRemovalId.value).toBe(A)
    expect(harness.history.canUndo.value).toBe(false)
  })

  it('removes at once where a press would and nothing is painted in it', () => {
    const { harness, pendingColorRemovalId, onRemoveAddedColorOrAsk } = setup(undefined, undefined, painted)
    onRemoveAddedColorOrAsk(addedColorId('#fedcba'))
    expect(pendingColorRemovalId.value).toBeUndefined()
    const { harness: plain, onRemoveAddedColorOrAsk: removeOrAsk } = setup()
    removeOrAsk(A)
    expect(plain.project.palette).not.toContain(A)
    expect(harness.history.canUndo.value).toBe(false)
  })

  it('names the beads of every color of a section when all of them go, and takes them all off', () => {
    const { harness, removeSectionMessage, onRequestRemoveSection, onConfirmRemoveSection } = setup(undefined, undefined, painted)
    onRequestRemoveSection('custom')
    expect(removeSectionMessage.value).toBe('2 colors will leave the Palette. The 4 beads painted in them go too.')
    onConfirmRemoveSection()
    expect(harness.project.layers[0].beads).toEqual({})
  })
})

describe('removing a whole section (ADR 0103)', () => {
  it('takes its colors, default ones too, and the beads painted in them in one Edit, and Undo puts both back', () => {
    const black = projectPalette(base).colors[0]!
    const painted: BeadMap = { 0: { 0: black.hex, 1: '#123456' } }
    const layers: typeof base.layers = [{ ...base.layers[0], beads: painted }]
    const ids = [...base.palette, A]
    const harness = editHarness({ ...base, layers, palette: ids, paletteLetters: lettersOfPalette(ids, base.paletteLetters) })
    const { paintedBeads, removeSection } = useProjectPalette({ currentProject: harness.currentProject, edit: harness.edit })
    expect(paintedBeads(base.palette)).toBe(1)

    const undo = removeSection('toho')!
    expect(harness.project.palette).toEqual([A])
    expect(harness.project.paletteCodes).toBeUndefined()
    expect(harness.project.layers[0].beads).toEqual({ 0: { 1: '#123456' } })
    undo()
    expect([harness.project.palette, harness.project.paletteCodes, harness.project.paletteLetters]).toEqual([ids, base.paletteCodes, lettersOfPalette(ids, base.paletteLetters)])
    expect(harness.project.layers[0].beads).toEqual(painted)
    expect(removeSection('miyuki-round')).toBeUndefined()
  })
})
