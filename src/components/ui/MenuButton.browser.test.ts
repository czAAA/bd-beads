import { h } from 'vue'
import { expect, it, vi } from 'vitest'
import { mountAt } from '../../testUtils/browserFit'
import MenuButton from './MenuButton.vue'

it('ends a popover above its floor, moving it up over its button (ticket 1471)', async () => {
  const floor = 300
  const { root } = await mountAt(
    { render: () => h('div', { style: { paddingTop: '200px' } }, [h(MenuButton, { label: 'Frame tools', popover: true, popoverWidth: '10rem', floor }, () => h('div', { style: { height: '250px' } }))]) },
    {},
    { locale: 'en', width: 1024, text: false },
  )
  root.querySelector<HTMLElement>('[aria-haspopup="dialog"]')!.click()
  await vi.waitFor(() => {
    const popover = document.querySelector('[role="dialog"]')!.getBoundingClientRect()
    expect(popover.height).toBeGreaterThan(200)
    expect(popover.bottom).toBeLessThanOrEqual(floor)
  })
})
