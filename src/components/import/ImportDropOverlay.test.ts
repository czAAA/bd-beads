import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ImportDropOverlay from './ImportDropOverlay.vue'

afterEach(() => {
  document.body.innerHTML = ''
})

const library = new File(['x'], 'library.openbeads')
const png = new File(['x'], 'fox.png', { type: 'image/png' })

/** A drag event on the window carrying these files, as a browser sends it. */
function drag(type: string, files: File[], prevented = false): Event {
  const event = new Event(type, { bubbles: true, cancelable: true })
  const items = files.map((file) => ({ kind: 'file', type: file.type }))
  Object.defineProperty(event, 'dataTransfer', { value: { files, items } })
  if (prevented) event.preventDefault()
  window.dispatchEvent(event)
  return event
}

describe('ImportDropOverlay', () => {
  it('shows the veil while a file is dragged over, and takes it away when it leaves or drops', async () => {
    const wrapper = mount(ImportDropOverlay, { props: { disabled: false } })
    const veil = () => wrapper.get('[data-testid="import-drop-overlay"]')
    expect(veil().classes()).not.toContain('import-drop--over')

    drag('dragover', [library])
    await wrapper.vm.$nextTick()
    expect(veil().classes()).toContain('import-drop--over')
    expect(veil().text()).toContain('Drop to import')

    window.dispatchEvent(new Event('dragleave'))
    await wrapper.vm.$nextTick()
    expect(veil().classes()).not.toContain('import-drop--over')

    drag('dragover', [library])
    drag('drop', [library])
    await wrapper.vm.$nextTick()
    expect(veil().classes()).not.toContain('import-drop--over')
  })

  it('hands over every dropped file that is not a picture (ticket 1474)', () => {
    const wrapper = mount(ImportDropOverlay, { props: { disabled: false } })
    const fox = new File(['y'], 'fox.openbeads')
    expect(drag('drop', [library, png, fox]).defaultPrevented).toBe(true)
    expect(wrapper.emitted('files')).toEqual([[[library, fox]]])
  })

  it('leaves a picture, a drop a control took, and any drop while a dialog shows alone', async () => {
    const open = mount(ImportDropOverlay, { props: { disabled: false } })
    drag('dragover', [png])
    drag('drop', [png])
    drag('drop', [library], true)
    expect(open.emitted('files')).toBeUndefined()
    expect(open.get('[data-testid="import-drop-overlay"]').classes()).not.toContain('import-drop--over')
    open.unmount()

    const dialog = mount(ImportDropOverlay, { props: { disabled: true } })
    drag('dragover', [library])
    drag('drop', [library])
    expect(dialog.emitted('files')).toBeUndefined()
  })
})
