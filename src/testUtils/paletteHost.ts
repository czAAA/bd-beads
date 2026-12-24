import { vi } from 'vitest'
import { computed, defineComponent, h, ref, type Component, type Ref } from 'vue'
import { mount } from '@vue/test-utils'
import { createProject } from '../domain/createProject'
import { provideAddAllColors, provideColorNudge, provideColorPick, provideMoveColor, provideMoveSection, providePaletteLetters, provideRemoveAddedColor, provideRemoveSection, useProjectPalette } from '../composables/tools/usePalette'
import { provideBeadColors, type BeadColors } from '../composables/palette/useBeadColors'
import { provideReplaceColor, type ReplaceColorFlow } from '../composables/palette/useReplaceColorFlow'
import { lettersOfPalette } from '../domain/paletteEdits'
import { editHarness } from './editHarness'

const BEAD_ID = 'toho/round/10-0'

// `letters` is the switch that shows the Project's Swatch letters.
/** Real Palette and Edit; spies for asking to remove a swatch or a section. The Project is on TOHO Round 10/0, whose
 * catalog names no codes, so its default colors are the generic ones the tests name by id. */
export function mountWithPalette(component: Component, ids: string[], props: Record<string, unknown> = {}, options: { attachTo?: HTMLElement; codes?: Record<string, string>; catalog?: string; beadColors?: BeadColors; letters?: Ref<boolean>; replaceColor?: ReplaceColorFlow } = {}) {
  const base = createProject({ technique: 'loom', beadId: BEAD_ID, size: { width: 3, height: 3, unit: 'beads' } })
  // Every swatch has its Swatch letter, as a Palette the app made does. `codes` are of `catalog`, TOHO's when none is
  // named.
  const codes = options.codes && Object.fromEntries(Object.entries(options.codes).map(([hex, code]) => [hex, { catalog: options.catalog ?? 'toho', code }]))
  const harness = editHarness({ ...base, palette: ids, paletteLetters: lettersOfPalette(ids, base.paletteLetters), ...(codes ? { paletteCodes: codes } : {}) })
  const requestRemove = vi.fn()
  const requestRemoveSection = vi.fn()
  let palette!: ReturnType<typeof useProjectPalette>
  const Host = defineComponent({
    setup() {
      palette = useProjectPalette({ currentProject: harness.currentProject, edit: harness.edit })
      provideRemoveAddedColor(requestRemove)
      provideRemoveSection(requestRemoveSection)
      provideMoveColor(palette.moveColor)
      provideMoveSection(palette.moveSection)
      provideColorNudge(palette.nudge, palette.clearNudge)
      provideAddAllColors(palette.addAll)
      provideColorPick({ picking: ref(false), toggle: () => {} })
      if (options.beadColors) provideBeadColors(options.beadColors)
      if (options.replaceColor) provideReplaceColor(options.replaceColor)
      const shown = options.letters
      if (shown) providePaletteLetters({ letters: computed(() => harness.currentProject()?.paletteLetters ?? {}), shown, setShown: (on) => (shown.value = on), setLetter: palette.setLetter })
      return () => h(component, props)
    },
  })
  const wrapper = mount(Host, options.attachTo ? { attachTo: options.attachTo } : {})
  return { wrapper, harness, palette, requestRemove, requestRemoveSection }
}
