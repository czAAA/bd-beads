import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { byTestid, expectTouchScreen, hitAreaProblems } from '../../testUtils/hitAreas'
import { tokenPx } from '../../testUtils/tokenPx'
import EditableLine from './EditableLine.vue'

const props = { bare: true, label: 'Name', value: '', editLabel: 'Change', emptyText: 'Add a name', maxlength: 40, normalize: (raw: string) => raw.trim(), testid: 'line' }

describe('EditableLine on touch (ticket 1413)', () => {
  it('lets no part of Save answer as Cancel, each across a touch target', async () => {
    expectTouchScreen()
    // The field floats in the app shell.
    const shell = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'app-shell' }))
    const wrapper = mount(EditableLine, { props, attachTo: document.body })
    await wrapper.get('[data-testid="line-edit"]').trigger('click')
    const buttons = byTestid(document.body, ['line-save', 'line-cancel'])
    await expect.poll(() => hitAreaProblems(buttons, tokenPx(document.body, '--touch-target'))).toEqual([])
    wrapper.unmount()
    shell.remove()
  })
})
