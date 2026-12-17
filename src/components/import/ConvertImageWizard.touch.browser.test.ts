import { describe, expect, it } from 'vitest'
import { mountAt } from '../../testUtils/browserFit'
import ConvertPageHost from '../../testUtils/ConvertPageHost.vue'
import { flatColorsPicture, goToStep } from '../../testUtils/convertPicture'
import { byTestid, expectTouchScreen, hitAreaProblems } from '../../testUtils/hitAreas'
import { settleForMeasuring } from '../../testUtils/textFitInPage'
import { tokenPx } from '../../testUtils/tokenPx'

const props = {
  start: { draft: { technique: 'peyote', beadId: 'miyuki/delica/11-0', name: '', makerName: '' }, file: new File(['x'], 'fox.png', { type: 'image/png' }) },
  decodeImage: async () => flatColorsPicture(),
  loadCatalog: async () => undefined,
  readClipboardImage: async () => undefined,
}

// On touch the converter's small controls take a finger (tickets 0962, 1356): the Colors step's Beads from and Finish
// buttons and the Colors stepper's −, number and +, each across `touch-target`, none over another.
describe('the Convert image page on touch (ticket 0962)', () => {
  it('gives Beads from, Finish and the Colors stepper a touch-target hit area each', async () => {
    expectTouchScreen()
    const { root } = await mountAt(ConvertPageHost, props, { locale: 'en', width: 1366 })
    await goToStep(root, 'colors')
    await settleForMeasuring()
    const controls = byTestid(root, ['bead-choice-source', 'bead-choice-finish', 'bead-choice-fewer', 'bead-choice-more'])
    controls.value = root.querySelector('[data-testid="bead-choice-colors"] button')!
    expect(hitAreaProblems(controls, tokenPx(document.body, '--touch-target'))).toEqual([])
  })

  it('gives the Step info button and each section\'s Info a touch-target hit area, unseen and over no other control (ticket 1388)', async () => {
    expectTouchScreen()
    const { root } = await mountAt(ConvertPageHost, props, { locale: 'en', width: 1366 })
    await goToStep(root, 'grid')
    await settleForMeasuring()
    const controls = byTestid(root, ['convert-step-info-button', 'convert-section-info-beadAndTechnique', 'convert-section-info-size'])
    expect(hitAreaProblems(controls, tokenPx(document.body, '--touch-target'))).toEqual([])
    const info = controls['convert-step-info-button']!.getBoundingClientRect()
    expect(info.width).toBeCloseTo(tokenPx(document.body, '--control-height-plain'), 0)
  })
})
