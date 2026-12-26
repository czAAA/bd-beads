import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { mountAt } from '../testUtils/browserFit'
import EnlargeablePicture from './EnlargeablePicture.vue'

const WIDTH = 340
/** A picture `WIDTH` px wide. */
const Pictured = defineComponent(() => () =>
  h(EnlargeablePicture, { title: 'The chart' }, () => h('span', { style: { display: 'block', width: `${WIDTH}px`, height: '200px' } }, 'chart')))

async function enlarged(width: number, press: (button: HTMLElement) => Promise<void>) {
  const { root } = await mountAt(Pictured, {}, { locale: 'en', width })
  const button = root.querySelector<HTMLElement>('[data-testid="academy-enlarge"]')!
  await press(button)
  await expect.poll(() => root.querySelector<HTMLElement>('[data-testid="academy-enlarged-picture"]')?.style.zoom).toMatch(/\d/)
  const picture = root.querySelector<HTMLElement>('[data-testid="academy-enlarged-picture"]')!
  return { root, button, picture, view: picture.parentElement! }
}

describe('an Article’s picture, enlarged (ticket 1523)', () => {
  it('is whole and twice its size where the screen has room, and gives the focus back when Escape closes it', async () => {
    const { root, button, picture, view } = await enlarged(1280, async (one) => {
      one.focus()
      await userEvent.keyboard('{Enter}')
    })
    expect(picture.getBoundingClientRect().width).toBeCloseTo(2 * WIDTH, 0)
    expect(view.scrollWidth).toBe(view.clientWidth)
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => root.querySelector('[data-testid="academy-enlarged"]')).toBeNull()
    expect(document.activeElement).toBe(button)
  })

  it('scrolls on a phone, inside the dialog, starting from the place that was tapped', async () => {
    const { root, view } = await enlarged(390, (one) => userEvent.click(one, { position: { x: WIDTH - 5, y: 100 } }))
    expect(view.scrollWidth).toBeGreaterThan(view.clientWidth)
    await expect.poll(() => view.scrollLeft).toBeGreaterThan((view.scrollWidth - view.clientWidth) * 0.9)
    expect(view.tabIndex).toBe(0)
    expect(root.querySelector<HTMLElement>('[role="dialog"]')!.getBoundingClientRect().right).toBeLessThanOrEqual(390)
  })
})
