import { h, ref, type Ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'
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

describe('A tall popover (ticket 1478)', () => {
  const STRIP = 40
  /** Its button `top` px down a window with a Canvas strip, the popover's content `height` tall. */
  async function openAt(top: number, height: Ref<number>) {
    const { root, unmount } = await mountAt(
      {
        render: () => [
          h('div', { 'data-top-bar': '', style: { position: 'fixed', inset: '0 0 auto', height: `${STRIP}px` } }),
          h('div', { style: { position: 'fixed', top: `${top}px`, left: '500px' } }, [
            h(MenuButton, { label: 'Frame tools', popover: true, popoverWidth: '10rem' }, () => h('div', { style: { height: `${height.value}px`, flex: 'none' } })),
          ]),
        ],
      },
      {},
      { locale: 'en', width: 1024, text: false },
    )
    const button = root.querySelector<HTMLElement>('[aria-haspopup="dialog"]')!
    button.click()
    await vi.waitFor(() => expect(document.querySelector<HTMLElement>('[role="dialog"]')?.style.opacity).toBe(''))
    const popover = document.querySelector<HTMLElement>('[role="dialog"]')!
    return { popover, unmount, at: () => ({ button: button.getBoundingClientRect(), box: popover.getBoundingClientRect() }) }
  }

  it('ends at its button and stays on screen under the strip, wherever the button is, as its sections unfold', async () => {
    for (const share of [0.1, 0.35, 0.5, 0.65, 0.9]) {
      const height = ref(420)
      const { popover, unmount, at } = await openAt(Math.round(window.innerHeight * share), height)
      const sides: string[] = []
      for (const content of [420, 2000]) {
        height.value = content
        await vi.waitFor(() => {
          const { button, box } = at()
          const under = Math.abs(box.top - button.bottom - 4) < 1
          expect(under || Math.abs(button.top - box.bottom - 4) < 1, `at ${share}, ${content}px`).toBe(true)
          expect(box.top).toBeGreaterThanOrEqual(STRIP)
          expect(box.bottom).toBeLessThanOrEqual(window.innerHeight)
          if (content === 2000) expect(popover.scrollHeight).toBeGreaterThan(popover.clientHeight)
          sides.push(under ? 'under' : 'above')
        })
        expect(popover.scrollTop).toBe(0)
      }
      expect(sides.at(-1), `the side it opened on, at ${share}`).toBe(sides[0])
      unmount()
    }
  })
})

it('ends above a floor that comes up while a tall popover is held in place (ticket 1478)', async () => {
  const floor = ref<number>()
  const menu = ref<InstanceType<typeof MenuButton>>()
  const { root } = await mountAt(
    { render: () => h('div', { style: { position: 'fixed', top: '300px', left: '500px' } }, [h(MenuButton, { ref: menu, label: 'Frame tools', popover: true, popoverWidth: '10rem', floor: floor.value }, () => h('div', { style: { height: '2000px', flex: 'none' } }))]) },
    {},
    { locale: 'en', width: 1024, text: false },
  )
  root.querySelector<HTMLElement>('[aria-haspopup="dialog"]')!.click()
  await vi.waitFor(() => expect(document.querySelector<HTMLElement>('[role="dialog"]')?.style.opacity).toBe(''))
  menu.value!.hold()
  floor.value = 500
  await vi.waitFor(() => {
    const box = document.querySelector('[role="dialog"]')!.getBoundingClientRect()
    expect(box.bottom).toBeLessThanOrEqual(500)
    expect(box.top).toBeGreaterThanOrEqual(0)
  })
})

it('grows no further over its button when held above it (ticket 1478)', async () => {
  const menu = ref<InstanceType<typeof MenuButton>>()
  const height = ref(420)
  const { root } = await mountAt(
    { render: () => h('div', { style: { position: 'fixed', top: `${window.innerHeight - 60}px`, left: '500px' } }, [h(MenuButton, { ref: menu, label: 'Frame tools', popover: true, popoverWidth: '10rem' }, () => h('div', { style: { height: `${height.value}px`, flex: 'none' } }))]) },
    {},
    { locale: 'en', width: 1024, text: false },
  )
  const button = root.querySelector<HTMLElement>('[aria-haspopup="dialog"]')!
  button.click()
  await vi.waitFor(() => expect(document.querySelector<HTMLElement>('[role="dialog"]')?.style.opacity).toBe(''))
  const popover = document.querySelector('[role="dialog"]')!
  menu.value!.hold()
  height.value = 2000
  await vi.waitFor(() => expect(popover.scrollHeight).toBeGreaterThan(1900))
  expect(popover.getBoundingClientRect().bottom).toBeLessThanOrEqual(button.getBoundingClientRect().top)
})
