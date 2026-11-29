import { describe, expect, it } from 'vitest'
import CanvasStrip from './CanvasStrip.vue'
import { createProject } from '../../domain/createProject'
import { inShell, mountAt } from '../../testUtils/browserFit'
import { expectTouchScreen } from '../../testUtils/hitAreas'
import { tokenPx } from '../../testUtils/tokenPx'

// On a phone the strip closes its buttons up before it lets a tool scroll (ticket 1274; CanvasStrip card, Room).
const project = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name: 'Moth', size: { width: 12, height: 12, unit: 'beads' } })
const props = { project, rulers: true, referenceImage: 'shown' as const, canUndo: true, canRedo: true, zoomPercent: 125 }

describe('CanvasStrip tight on touch (ticket 1274)', () => {
  it('shows every tool at 390px, each narrower than a touch target but as tall, none reaching into the next', async () => {
    expectTouchScreen()
    const { root } = await mountAt(inShell(CanvasStrip, props), {}, { locale: 'en', width: 390 })
    const row = root.querySelector<HTMLElement>('[data-testid="canvas-strip-scroller"]')!
    expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth + 1)
    const touch = tokenPx(root, '--touch-target')
    const rects = ['strip-undo', 'strip-redo', 'zoom-in', 'zoom-out', 'strip-export'].map((id) => root.querySelector<HTMLElement>(`[data-testid="${id}"]`)!.getBoundingClientRect())
    for (const [index, rect] of rects.entries()) {
      expect(rect.width).toBeLessThan(touch)
      expect(rect.height).toBeGreaterThanOrEqual(touch - 0.5)
      if (index > 0) expect(rect.left).toBeGreaterThanOrEqual(rects[index - 1]!.right - 0.5)
    }
  })
})
