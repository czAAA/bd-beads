import { createApp } from 'vue'
import { describe, expect, it } from 'vitest'
import { createProject } from '../../domain/createProject'
import { saveProjects } from '../../services/libraryStore'
import { settleForMeasuring } from '../../testUtils/textFitInPage'

// The reference image's handles follow it while the picture bar's Move grip drags it (ticket 1338): the whole app, in a
// real browser, with a real picture picked from the strip.

async function pngFile(): Promise<File> {
  const canvas = document.createElement('canvas')
  canvas.width = 200
  canvas.height = 100
  const context = canvas.getContext('2d')!
  context.fillStyle = '#c33'
  context.fillRect(0, 0, 200, 100)
  const blob = await new Promise<Blob>((done) => canvas.toBlob((made) => done(made!), 'image/png'))
  return new File([blob], 'rose.png', { type: 'image/png' })
}

async function until<T>(find: () => T | null | undefined): Promise<T> {
  for (let tries = 0; tries < 100; tries++) {
    const found = find()
    if (found) return found
    await new Promise((done) => setTimeout(done, 50))
  }
  throw new Error('never appeared')
}

const pointer = (type: string, at: { x: number; y: number }) => new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, button: 0, clientX: at.x, clientY: at.y })

describe('the picture\'s handles (ticket 1338)', () => {
  it('move with the picture at every step of a Move grip drag, before the pointer is let go', async () => {
    localStorage.setItem('openbeads:locale', 'en')
    saveProjects([createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name: 'Sketch', size: { width: 20, height: 20, unit: 'beads' } })])
    const root = document.createElement('div')
    document.body.append(root)
    // Imported late: this checks where the handles stand, not that the app's text fits (so no fit test is claimed for it).
    const { default: App } = await import('../../App.vue')
    const app = createApp(App)
    app.mount(root)
    try {
      const input = await until(() => root.querySelector<HTMLInputElement>('[data-testid="strip-reference-image-input"]'))
      Object.defineProperty(input, 'files', { value: [await pngFile()], configurable: true })
      input.dispatchEvent(new Event('change', { bubbles: true }))
      const corner = await until(() => root.querySelector<HTMLElement>('[data-testid="reference-adjust-bottom-right"]'))
      const grip = await until(() => root.querySelector<HTMLElement>('[data-testid="picture-bar-move"]'))
      await settleForMeasuring()

      const at = (el: Element) => {
        const box = el.getBoundingClientRect()
        return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
      }
      const before = at(corner)
      const start = at(grip)
      // A synthetic pointer has no id the page knows, so it can't be captured.
      grip.setPointerCapture = () => {}
      grip.dispatchEvent(pointer('pointerdown', start))
      grip.dispatchEvent(pointer('pointermove', { x: start.x + 40, y: start.y + 30 }))
      await settleForMeasuring()
      const moved = at(root.querySelector('[data-testid="reference-adjust-bottom-right"]')!)
      expect(moved.x - before.x).toBeCloseTo(40, 0)
      expect(moved.y - before.y).toBeCloseTo(30, 0)
      grip.dispatchEvent(pointer('pointerup', { x: start.x + 40, y: start.y + 30 }))
    } finally {
      app.unmount()
      root.remove()
    }
  })
})
