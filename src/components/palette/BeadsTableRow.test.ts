import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import BeadsTableRow from './BeadsTableRow.vue'

it('leaves off pointing when a row under the pointer is taken away, and only then (ticket 1505)', async () => {
  const pointerleave = vi.fn()
  const props = { form: { folded: false, codes: false, grams: false }, hex: '#123456', count: '1', label: 'one', pointing: { pointerleave } }
  mount(BeadsTableRow, { props }).unmount()
  expect(pointerleave).not.toHaveBeenCalled()

  const row = mount(BeadsTableRow, { props })
  await row.get('[role="group"]').trigger('pointerenter')
  row.unmount()
  expect(pointerleave).toHaveBeenCalledOnce()
})
