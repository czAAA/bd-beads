import { vi } from 'vitest'
import { defineComponent, effectScope, h, ref, type Component } from 'vue'
import { mount } from '@vue/test-utils'
import { provideReplaceColor, useReplaceColorFlow } from '../composables/palette/useReplaceColorFlow'
import type { BeadMap } from '../domain/canvas'
import { createProject } from '../domain/createProject'
import { addedColorId, projectPalette } from '../domain/palette'
import { setPalette } from '../domain/paletteEdits'
import type { FrameLayer, Project } from '../domain/project'
import { en } from '../i18n/en'
import { editHarness } from './editHarness'

export const OLD = '#123456'
export const TEAL = '#008080'
export const NEW = '#abcdef'

/** The real flow on a Project whose Palette is OLD and TEAL, painting with `selected`; with a Frame when it holds
 * `framed`. */
export function replaceColorHarness({ beads = { 0: { 0: OLD, 1: OLD, 2: TEAL } }, selected = OLD, framed }: { beads?: BeadMap; selected?: string; framed?: BeadMap } = {}) {
  const base = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 3, height: 3, unit: 'beads' } })
  const frame: FrameLayer[] = framed ? [{ ...(base.layers[1] as FrameLayer), beads: framed }] : []
  const start: Project = setPalette({ ...base, layers: [{ ...base.layers[0], beads }, ...frame] }, [addedColorId(OLD), addedColorId(TEAL)])
  const readOnly = ref(false)
  const harness = editHarness(start, { readOnly: () => readOnly.value })
  const selectedColorId = ref<string | undefined>(addedColorId(selected))
  const showToast = vi.fn()
  const flow = effectScope().run(() =>
    useReplaceColorFlow({
      currentProject: harness.currentProject,
      messages: () => en,
      locale: () => 'en',
      showToast,
      holdExempt: harness.editing.holdExempt,
      settle: harness.editing.settle,
      onUndo: harness.history.onUndo,
      readOnly: () => readOnly.value,
      selectedColorId,
      selectColor: (id) => (selectedColorId.value = id),
    }),
  )!
  const canvas = () => harness.project.layers[0].beads
  const frameBeads = () => harness.project.layers[1]?.beads
  const palette = () => projectPalette(harness.project).colors.map((color) => color.hex)
  return { flow, harness, start, selectedColorId, showToast, readOnly, canvas, frameBeads, palette }
}

export type ReplaceColorHarness = ReturnType<typeof replaceColorHarness>

/** `component` with the flow of `harness` over it, its props read anew on each change. */
export function mountWithReplaceColor(component: Component, { flow }: ReplaceColorHarness, props: () => Record<string, unknown> | undefined) {
  const Host = defineComponent({
    setup() {
      provideReplaceColor(flow)
      return () => {
        const given = props()
        return given && h(component, given)
      }
    },
  })
  return mount(Host, { attachTo: document.body })
}
