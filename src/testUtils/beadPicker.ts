import { nextTick } from 'vue'
import type { VueWrapper } from '@vue/test-utils'
import { findBead } from '../domain/beads'
import { choosePanelOption } from './choosePanelOption'

type Wrapper = { get: (selector: string) => { trigger: (event: string) => Promise<unknown> }; find: (selector: string) => { exists: () => boolean } }

/** As a person does, stopping once a pick has closed the picker. `testid` is the picker's own. */
export async function chooseBead(wrapper: Wrapper, beadId: string, testid = 'bead-picker'): Promise<void> {
  const bead = findBead(beadId)
  if (!bead) throw new Error(`no Bead ${beadId}`)
  if (!wrapper.find(`[data-testid="${testid}-steps"]`).exists()) {
    await wrapper.get(`[data-testid="${testid}-toggle"]`).trigger('click')
  }
  const steps: [string, string][] = [
    ['brand', bead.brand.id],
    ['form-factor', bead.formFactor.id],
    ['size', bead.id],
  ]
  for (const [step, id] of steps) {
    if (!wrapper.find(`[data-testid="${testid}-steps"]`).exists()) return // a step with one choice took it and closed
    await wrapper.get(`[data-testid="${testid}-${step}"]`).trigger('click')
    await nextTick()
    await wrapper.get(`[data-testid="${testid}-${step}-${id}"]`).trigger('click')
    await nextTick()
  }
}

/** Each PanelPicker narrows the next. */
export async function chooseBeadInSection(wrapper: Pick<VueWrapper, 'find'>, beadId: string): Promise<void> {
  const bead = findBead(beadId)
  if (!bead) throw new Error(`no Bead ${beadId}`)
  await choosePanelOption(wrapper, 'bead-brand', bead.brand.id)
  await choosePanelOption(wrapper, 'bead-type', bead.formFactor.id)
  await choosePanelOption(wrapper, 'bead-size', bead.id)
  await nextTick()
}
