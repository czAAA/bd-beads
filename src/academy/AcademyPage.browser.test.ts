import { describe, expect, it } from 'vitest'
import { mountAt } from '../testUtils/browserFit'
import { fakeFeedback } from '../testUtils/fakeFeedback'
import AcademyPage from './AcademyPage.vue'

// The Academy's strip stays at the top while the page scrolls (ticket 1406).
describe('the Academy’s strip', () => {
  it('is opaque, in the page’s ground, so nothing shows through', async () => {
    const { root } = await mountAt(AcademyPage, { slug: '', projectCount: 0, feedback: fakeFeedback() }, { locale: 'en', width: 1024 })
    const strip = getComputedStyle(root.querySelector('.academy__strip')!)
    const page = getComputedStyle(root.querySelector('[data-testid="academy"]')!)
    expect(strip.backgroundColor).toBe(page.backgroundColor)
    expect(strip.backgroundColor).not.toBe('rgba(0, 0, 0, 0)')
  })
})
