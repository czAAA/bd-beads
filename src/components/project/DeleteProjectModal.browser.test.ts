import { describe, expect, it } from 'vitest'
import { mountAt } from '../../testUtils/browserFit'
import DeleteProjectModal from './DeleteProjectModal.vue'

// Delete “{name}”? in Russian (tickets 0994, 1283): the split button's two halves stay side by side, inside the dialog.
function box(testId: string): DOMRect {
  return document.querySelector(`[data-testid="${testId}"]`)!.getBoundingClientRect()
}

describe('Delete “{name}”? in a browser (ticket 1283)', () => {
  it.each([1440, 768, 390, 320])('keeps the split button whole inside the dialog in Russian at %ipx', async (width) => {
    const mounted = await mountAt(DeleteProjectModal, { name: 'Мотылёк' }, { locale: 'ru', width })
    const [run, more, dialog] = [box('confirm-modal-confirm'), box('confirm-modal-more'), box('delete-project-modal')]
    mounted.unmount()
    expect(Math.round(more.left)).toBe(Math.round(run.right))
    expect(Math.round(more.height)).toBe(Math.round(run.height))
    expect(more.right).toBeLessThanOrEqual(dialog.right)
  })
})
