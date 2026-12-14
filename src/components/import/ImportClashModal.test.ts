import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createProject } from '../../domain/createProject'
import { classifyImport } from '../../domain/importClash'
import type { Project } from '../../domain/project'
import ImportClashModal from './ImportClashModal.vue'

const make = (name: string, updatedAt: number): Project => ({
  ...createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name, size: { width: 3, height: 3, unit: 'beads' } }),
  updatedAt,
})

function clashesOf(...pairs: [number, number][]) {
  const mine = pairs.map(([held], index) => make(`Fox ${index}`, held))
  const incoming = pairs.map(([, file], index) => ({ ...mine[index]!, updatedAt: file }))
  return classifyImport(incoming, mine).clashes
}

const mountModal = (clashes: ReturnType<typeof clashesOf>) => mount(ImportClashModal, { props: { clashes }, attachTo: document.body })

describe('ImportClashModal (ticket 1308)', () => {
  it('starts each row on Replace where the file is newer and on Keep current where it is not, tagging the newer side', () => {
    const wrapper = mountModal(clashesOf([1000, 2000], [2000, 1000]))
    const rows = wrapper.findAll('[data-testid="import-clash-row"]')
    expect(rows[0]!.get('[data-testid="import-clash-replace"]').attributes('aria-pressed')).toBe('true')
    expect(rows[1]!.get('[data-testid="import-clash-keep"]').attributes('aria-pressed')).toBe('true')
    expect(rows[0]!.get('[data-testid="import-clash-file"]').text()).toContain('Newer')
    expect(rows[0]!.get('[data-testid="import-clash-mine"]').text()).not.toContain('Newer')
    wrapper.unmount()
  })

  it('answers with the choices pressed, and nothing is answered before Import', async () => {
    const wrapper = mountModal(clashesOf([1000, 2000], [1000, 2000]))
    await wrapper.findAll('[data-testid="import-clash-copy"]')[1]!.trigger('click')
    expect(wrapper.emitted('answer')).toBeUndefined()
    await wrapper.get('[data-testid="import-clash-import"]').trigger('click')
    expect(wrapper.emitted('answer')).toEqual([[['replace', 'copy']]])
    wrapper.unmount()
  })

  it('applies one choice to every row, or Replace only where the file is newer', async () => {
    const wrapper = mountModal(clashesOf([1000, 2000], [2000, 1000]))
    await wrapper.get('[data-testid="import-clash-all-replace"]').trigger('click')
    await wrapper.get('[data-testid="import-clash-import"]').trigger('click')
    await wrapper.get('[data-testid="import-clash-all-newer"]').trigger('click')
    await wrapper.get('[data-testid="import-clash-import"]').trigger('click')
    expect(wrapper.emitted('answer')).toEqual([[['replace', 'replace']], [['replace', 'keep']]])
    wrapper.unmount()
  })

  it.each(['replace', 'keep', 'copy'] as const)('answers one Project at a press of %s, with no Import button', async (choice) => {
    const wrapper = mountModal(clashesOf([1000, 2000]))
    expect(wrapper.find('[data-testid="import-clash-import"]').exists()).toBe(false)
    const button = wrapper.get(`[data-testid="import-clash-${choice}"]`)
    expect(button.attributes('aria-pressed')).toBeUndefined()
    await button.trigger('click')
    expect(wrapper.emitted('answer')).toEqual([[[choice]]])
    wrapper.unmount()
  })

  it.each([
    [1000, 2000, 'replace'],
    [2000, 1000, 'keep'],
  ])('puts focus on the safe answer for one Project held at %i and filed at %i: %s', (held, file, safe) => {
    const wrapper = mountModal(clashesOf([held, file]))
    expect(wrapper.findAll('[data-autofocus]').map((button) => button.attributes('data-testid'))).toEqual([`import-clash-${safe}`])
    wrapper.unmount()
  })

  it('offers Apply to all only where there is more than one row', () => {
    const wrapper = mountModal(clashesOf([1000, 2000]))
    expect(wrapper.find('[data-testid="import-clash-all"]').exists()).toBe(false)
    wrapper.unmount()
  })
})
