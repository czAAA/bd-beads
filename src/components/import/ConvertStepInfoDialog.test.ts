import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { en } from '../../i18n/en'
import { fakeMatchMedia } from '../../testUtils/fakeMatchMedia'
import ConvertStepInfoDialog from './ConvertStepInfoDialog.vue'

const words = en.convertImage.wizard

describe('ConvertStepInfoDialog (ticket 1388)', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
  })

  it('opens Grid\'s, by itself, on its demo with Play again, and offers Don\'t show again', () => {
    const wrapper = mount(ConvertStepInfoDialog, { props: { asked: { step: 'grid', onCanvas: false, auto: true } }, attachTo: document.body })
    expect(wrapper.get('h2').text()).toBe(words.steps.names.grid)
    expect(wrapper.findAll('[data-testid="convert-grid-demo"]').map((box) => box.attributes('data-look'))).toEqual(['play'])
    expect(wrapper.get('[data-testid="convert-grid-demo-again"]').text()).toBe(words.stepInfo.playAgain)
    expect(wrapper.get('[data-testid="info-dialog-dont-show"]').text()).toBe(words.stepInfo.dontShowAgain)
  })

  it('plays nothing under reduced motion: two stills side by side, no Play again', () => {
    vi.stubGlobal('matchMedia', fakeMatchMedia({ '(prefers-reduced-motion: reduce)': true }).matchMedia)
    const wrapper = mount(ConvertStepInfoDialog, { props: { asked: { step: 'grid', onCanvas: false, auto: false } }, attachTo: document.body })
    expect(wrapper.findAll('[data-testid="convert-grid-demo"]').map((box) => box.attributes('data-look'))).toEqual(['loupe', 'whole'])
    expect(wrapper.find('[data-testid="convert-grid-demo-again"]').exists()).toBe(false)
  })

  it('has no demo on the Canvas, where Grid has its own texts', () => {
    const wrapper = mount(ConvertStepInfoDialog, { props: { asked: { step: 'grid', onCanvas: true, auto: false } }, attachTo: document.body })
    expect(wrapper.find('[data-testid="convert-grid-demo"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="info-dialog-overview"]').text()).toBe(words.stepInfo.gridOnCanvas.overview)
  })
})
