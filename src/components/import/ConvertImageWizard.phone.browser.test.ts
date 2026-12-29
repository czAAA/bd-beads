import { describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'
import { CONVERT_STEPS } from '../../composables/import/useConvertSteps'
import { fitProblems, mountAt } from '../../testUtils/browserFit'
import ConvertPageHost from '../../testUtils/ConvertPageHost.vue'
import { flatColorsPicture, goToStep, pictureSet } from '../../testUtils/convertPicture'
import { settleForMeasuring } from '../../testUtils/textFitInPage'
import { tokenPx } from '../../testUtils/tokenPx'

const props = {
  start: { draft: { technique: 'peyote', beadId: 'miyuki/delica/11-0', name: '', makerName: '' }, file: new File(['x'], 'fox.png', { type: 'image/png' }) },
  decodeImage: async () => flatColorsPicture(),
  loadCatalog: async () => undefined,
  readClipboardImage: async () => undefined,
}

const SIZES = [
  [390, 844],
  [360, 640],
] as const

const byId = (root: HTMLElement, id: string) => root.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
const box = (root: HTMLElement, id: string) => byId(root, id).getBoundingClientRect()

/** A page of this size, a picture set; the layout answers once the page has been measured. */
async function mountPhone(width: number, height: number, locale: 'en' | 'longest' = 'en') {
  const mounted = await mountAt(ConvertPageHost, props, { locale, width })
  await page.viewport(width, height)
  await pictureSet(mounted.root)
  await settleForMeasuring()
  return mounted.root
}

// The stepped converter on a phone in portrait (ConvertImage card, The panel, ticket 1353): the folding sheet under the
// picture and the step footer in two rows.
describe('the Convert image page on a phone', () => {
  for (const [width, height] of SIZES) {
    for (const locale of ['en', 'longest'] as const) {
      it(`fits every step's sheet under the picture, at most its share of the room, at ${width} × ${height} in ${locale}`, async () => {
        const root = await mountPhone(width, height, locale)
        expect(root.querySelector('.convert-page')!.getAttribute('data-layout')).toBe('phone')
        for (const step of CONVERT_STEPS) {
          await goToStep(root, step)
          await settleForMeasuring()
          const room = root.querySelector('.convert-page__main')!.getBoundingClientRect()
          const sheet = box(root, 'convert-panel')
          const preview = root.querySelector('.convert-page__preview')!.getBoundingClientRect()
          expect(sheet.height, step).toBeLessThanOrEqual(room.height * 0.6 + 1)
          expect(preview.bottom, step).toBeLessThanOrEqual(sheet.top + 1)
          expect(box(root, 'convert-step-footer').bottom, step).toBeLessThanOrEqual(height)
          expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width)
          expect(await fitProblems(`Convert image phone step ${step}`, locale, width)).toEqual([])
        }
      })
    }
  }

  it('folds the sheet to its bar, the picture taking the room, and every step starts open', async () => {
    const root = await mountPhone(390, 844)
    const bar = byId(root, 'convert-sheet-fold')
    const open = box(root, 'convert-panel').height
    expect(bar.getAttribute('aria-expanded')).toBe('true')

    bar.click()
    await settleForMeasuring()
    expect(bar.getAttribute('aria-expanded')).toBe('false')
    expect(box(root, 'convert-panel').height).toBeLessThan(open)
    expect(box(root, 'convert-panel').height).toBeCloseTo(box(root, 'convert-sheet-fold').height, -1)

    await goToStep(root, 'grid')
    await settleForMeasuring()
    expect(byId(root, 'convert-sheet-fold').getAttribute('aria-expanded')).toBe('true')
  })

  it('gives each step’s circle, Back and Next a touch target, with numbers only', async () => {
    const root = await mountPhone(360, 640)
    const least = tokenPx(document.body, '--touch-target')
    for (const step of CONVERT_STEPS) {
      const target = box(root, `convert-step-${step}`)
      expect([target.width >= least - 0.5, target.height >= least - 0.5], step).toEqual([true, true])
    }
    for (const id of ['convert-back', 'convert-next']) expect(box(root, id).height).toBeGreaterThanOrEqual(least - 0.5)
    expect(byId(root, 'convert-step-footer').classList.contains('step-footer--numbers')).toBe(true)
  })
})
