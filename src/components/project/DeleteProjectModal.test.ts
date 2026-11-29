import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import DeleteProjectModal from './DeleteProjectModal.vue'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('DeleteProjectModal (ticket 0842)', () => {
  it('names the Project, and offers Delete on the button with Delete and save in its menu (ticket 1283)', async () => {
    const wrapper = mount(DeleteProjectModal, { props: { name: 'Sunflower' }, attachTo: document.body })
    const button = (id: string) => wrapper.get(`[data-testid="confirm-modal-${id}"]`)

    expect(wrapper.text()).toContain('Delete “Sunflower”?')
    expect(wrapper.get('[data-testid="confirm-modal-message"]').text()).toBe(
      '“Sunflower” and its Row progress are removed from this browser. Save its Project file if you want to keep it.',
    )
    expect(['cancel', 'confirm'].map((id) => button(id).text())).toEqual(['Cancel', 'Delete Project'])

    await button('confirm').trigger('click')
    await button('more').trigger('click')
    await button('choice-save-and-delete').trigger('click')
    await button('confirm').trigger('click')
    await button('cancel').trigger('click')
    expect([wrapper.emitted('confirm'), wrapper.emitted('saveAndDelete'), wrapper.emitted('cancel')].map((each) => each?.length)).toEqual([1, 1, 1])
  })
})
