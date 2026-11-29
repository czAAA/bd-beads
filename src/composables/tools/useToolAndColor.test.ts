import { nextTick, ref, shallowRef } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { createPalette, defaultPaletteIds } from '../../domain/palette'
import { useToolAndColor } from './useToolAndColor'

function setup() {
  const palette = createPalette(defaultPaletteIds())
  const deps = { leaveSelectTool: vi.fn(), palette: () => palette, projectOpen: () => true }
  return { deps, ...useToolAndColor(deps) }
}

/** The two ways of picking a paint color, shared by the tests about what a pick does to the active tool. */
const colorPicks: [string, (flow: ReturnType<typeof setup>) => void][] = [
  ['a Palette swatch', (flow) => flow.onSelectColor('blue')],
  ['a Custom color', (flow) => flow.onSelectCustomColor('#123456')],
]

describe('useToolAndColor', () => {
  it('starts on Paint with the Palette’s default color', () => {
    const { deps, activeTool, selectedColorId, selectedColorHex, previewColor } = setup()
    expect(activeTool.value).toBe('paint')
    expect(selectedColorId.value).toBe(deps.palette().defaultColorId)
    expect(selectedColorHex()).toBe(deps.palette().byId(selectedColorId.value)!.hex)
    expect(previewColor.value).toBe(selectedColorHex())
  })

  it('opens on the remembered color’s swatch when the Palette has it', () => {
    const palette = createPalette(defaultPaletteIds())
    const blue = palette.byId('blue')!
    const onSwatch = useToolAndColor({ leaveSelectTool: vi.fn(), palette: () => palette, projectOpen: () => true, paintColor: ref(blue.hex) })
    expect(onSwatch.selectedColorId.value).toBe('blue')
  })

  it('opens on the remembered color as a Custom color when the Palette lacks it', () => {
    const palette = createPalette(defaultPaletteIds())
    const onCustom = useToolAndColor({ leaveSelectTool: vi.fn(), palette: () => palette, projectOpen: () => true, paintColor: ref('#123456') })
    expect(onCustom.selectedColorId.value).toBeUndefined()
    expect(onCustom.selectedColorHex()).toBe('#123456')
  })

  describe('opened with no Project (ticket 1273)', () => {
    function openLater(remembered?: string) {
      // The Palette with no Project open, then the one the opened Project holds, which shares no swatch with it.
      const palette = shallowRef(createPalette(['red', 'blue']))
      const open = ref(false)
      const paintColor = ref(remembered)
      const flow = useToolAndColor({ leaveSelectTool: vi.fn(), palette: () => palette.value, projectOpen: () => open.value, paintColor })
      const openProject = (ids = ['green', 'yellow']) => {
        palette.value = createPalette(ids)
        open.value = true
      }
      return { ...flow, open, openProject, paintColor }
    }

    it('takes the opened Project’s default swatch', async () => {
      const flow = openLater()
      await nextTick()
      expect(flow.paintColor.value).toBeUndefined()
      flow.openProject()
      expect(flow.selectedColorId.value).toBe('green')
    })

    it('selects the remembered color’s swatch in the opened Project’s Palette', () => {
      const yellow = createPalette(['yellow']).byId('yellow')!.hex
      const flow = openLater(yellow)
      flow.openProject()
      expect(flow.selectedColorId.value).toBe('yellow')
      expect(flow.customColor.value).toBeUndefined()
    })

    it('keeps the chosen color when another Project opens later', () => {
      const flow = openLater()
      flow.openProject()
      flow.onSelectColor('yellow')
      flow.open.value = false
      flow.openProject(['red', 'yellow'])
      expect(flow.selectedColorId.value).toBe('yellow')
    })
  })

  it('remembers each color painted with', async () => {
    const palette = createPalette(defaultPaletteIds())
    const paintColor = ref<string | undefined>(undefined)
    const flow = useToolAndColor({ leaveSelectTool: vi.fn(), palette: () => palette, projectOpen: () => true, paintColor })
    flow.onSelectCustomColor('#123456')
    await nextTick()
    expect(paintColor.value).toBe('#123456')
  })

  it('takes the color a new Project starts with on its Background, on the tool in hand (ticket 0838)', () => {
    const { activeTool, selectedColorId, onSelectTool, onSelectCustomColor, onStartOn } = setup()
    onSelectCustomColor('#123456')
    onSelectTool('erase')
    onStartOn('#202020')
    // The twelve built-in colors have no gold, so yellow (the Bead's own set is domain/palette.test.ts's).
    expect(selectedColorId.value).toBe('yellow')
    expect(activeTool.value).toBe('erase')
    onStartOn('#fafafa')
    expect(selectedColorId.value).toBe('red')
  })

  describe('choosing a tool', () => {
    it('makes it active, and leaving Select forgets what it held', () => {
      const { deps, activeTool, onSelectTool } = setup()
      onSelectTool('fill')
      expect(activeTool.value).toBe('fill')
      expect(deps.leaveSelectTool).toHaveBeenCalledTimes(1)
    })

    it('keeps the Selection when switching between Select and Piece, and forgets it on leaving both (ticket 414)', () => {
      const { deps, onSelectTool } = setup()
      onSelectTool('select')
      onSelectTool('piece')
      onSelectTool('select')
      expect(deps.leaveSelectTool).not.toHaveBeenCalled()
      onSelectTool('piece')
      onSelectTool('paint')
      expect(deps.leaveSelectTool).toHaveBeenCalledTimes(1)
    })

    it('keeps the Selection and clipboard when Select is chosen again', () => {
      const { deps, activeTool, onSelectTool } = setup()
      onSelectTool('select')
      onSelectTool('select')
      expect(activeTool.value).toBe('select')
      expect(deps.leaveSelectTool).not.toHaveBeenCalled()
    })
  })

  describe('choosing a color', () => {
    it('a Palette swatch deselects the Custom color but the Custom slot keeps its hex', () => {
      const { customColor, selectedColorId, onSelectCustomColor, onSelectColor } = setup()
      onSelectCustomColor('#123456')
      onSelectColor('blue')
      expect(selectedColorId.value).toBe('blue')
      expect(customColor.value).toBe('#123456')
    })

    it('a Custom color becomes the paint color and deselects the Palette swatch', () => {
      const { selectedColorId, selectedColorHex, onSelectCustomColor } = setup()
      onSelectCustomColor('#123456')
      expect(selectedColorId.value).toBeUndefined()
      expect(selectedColorHex()).toBe('#123456')
    })

    it('a Custom color the Palette already holds selects its swatch, whatever the hex\'s case (ticket 227)', () => {
      const { deps, customColor, selectedColorId, onSelectCustomColor } = setup()
      const blue = deps.palette().byId('blue')!
      onSelectCustomColor(blue.hex.toUpperCase())
      expect(selectedColorId.value).toBe('blue')
      expect(customColor.value).toBe(blue.hex.toUpperCase())
    })

    it('has no paint color when nothing is selected', () => {
      const { selectedColorId, selectedColorHex, previewColor } = setup()
      selectedColorId.value = undefined
      expect(selectedColorHex()).toBeNull()
      expect(previewColor.value).toBeNull()
    })

    it.each(colorPicks)('picking %s while a tool that paints nothing is active switches to Paint', (_name, pick) => {
      for (const tool of ['erase', 'select', 'hand'] as const) {
        const flow = setup()
        flow.onSelectTool(tool)
        pick(flow)
        expect(flow.activeTool.value).toBe('paint')
      }
    })

    it.each(colorPicks)('picking %s while Fill is active leaves Fill active', (_name, pick) => {
      const flow = setup()
      flow.onSelectTool('fill')
      pick(flow)
      expect(flow.activeTool.value).toBe('fill')
    })

    it('stays on Paint without leaving Select when a color is picked on Paint', () => {
      const flow = setup()
      flow.onSelectColor('blue')
      expect(flow.deps.leaveSelectTool).not.toHaveBeenCalled()
    })
  })
})
