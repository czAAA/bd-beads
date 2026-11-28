import { test, type Page } from '@playwright/test'
import { openApp, settle } from '../support/app'
import { fixtureProject } from '../support/projects'
import { frames, watchFrames } from './gestures'

// Pans, hovers and zooms over a turned 300 × 120 peyote Frame with rows done (ticket 1266, ADR 0104), WebKit at an
// iPad's density, `E2E_PORT=<a free port> npm run perf -- doneRows`: frame gaps, the overlay's and the Frame's draw
// times, script alone and flushed. 0 passes done is Row progress not started. Env: PERF_DONE (default 0,10,250).

const DONE = (process.env.PERF_DONE ?? '0,10,250').split(',').map(Number)
const [COLUMNS, ROWS] = [120, 300]
const MOVES = 60

test.use({ browserName: 'webkit', deviceScaleFactor: 2, viewport: { width: 1366, height: 1024 } })

type Layer = 'overlay' | 'cells'

/** Times every animation frame or timer callback that clears the overlay's canvas or the cells': what its script takes,
 * and with a pixel read back after it, so the drawing itself is done within the time. A pass reads nothing back
 * (`__flush` off): a read-back costs some ms of its own, whatever was drawn. */
async function timeDraws(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const timed = window as unknown as { __drawn: Record<string, number[]>; __flush: boolean }
    timed.__drawn = { overlay: [], cells: [] }
    timed.__flush = false
    const cleared = new Set<CanvasRenderingContext2D>()
    const clearRect = CanvasRenderingContext2D.prototype.clearRect
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      cleared.add(this)
      clearRect.apply(this, args)
    }
    const time = (run: () => void) => {
      cleared.clear()
      const began = performance.now()
      run()
      for (const context of cleared) {
        const layer = context.canvas.dataset?.testid?.replace('project-surface-', '')
        if (layer !== 'overlay' && layer !== 'cells') continue
        if (timed.__flush) context.getImageData(0, 0, 1, 1)
        timed.__drawn[layer]!.push(performance.now() - began)
      }
      cleared.clear()
    }
    const frame = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (callback) => frame((now) => time(() => callback(now)))
    // A moved picture of a large Frame is drawn again by a timer, once the view is still.
    const later = window.setTimeout.bind(window)
    window.setTimeout = ((handler: TimerHandler, wait?: number, ...args: unknown[]) =>
      later(typeof handler === 'function' ? () => time(() => handler(...args)) : handler, wait)) as typeof window.setTimeout
  })
}

const lines: string[] = []

const summary = (times: readonly number[]) => {
  if (times.length === 0) return 'not drawn'
  const sorted = [...times].sort((a, b) => a - b)
  const mean = sorted.reduce((sum, time) => sum + time, 0) / sorted.length
  return `${mean.toFixed(2).padStart(7)} ms mean ${sorted[Math.floor(sorted.length * 0.95)]!.toFixed(1).padStart(6)} ms p95 (${String(sorted.length).padStart(3)})`
}

for (const done of DONE) {
  test(`a pan and a hover over a turned peyote Frame with ${done} passes done`, async ({ page }) => {
    test.setTimeout(5 * 60_000)
    await timeDraws(page)
    const project = fixtureProject({ technique: 'peyote', columns: COLUMNS, rows: ROWS, frameTurn: 90, rowProgress: { currentRow: done } })
    await openApp(page, [project])
    await page.waitForTimeout(2000)
    const box = (await page.getByTestId('project-surface').boundingBox())!
    const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    const measure = async (what: string, act: (step: number) => Promise<void>) => {
      await settle(page)
      await page.evaluate(() => Object.values((window as unknown as { __drawn: Record<Layer, number[]> }).__drawn).forEach((times) => times.splice(0)))
      await watchFrames(page)
      for (let step = 1; step <= MOVES; step += 1) {
        await act(step)
        await settle(page)
      }
      const seen = await frames(page)
      // Past the settle of a moved picture, so its draw is counted.
      await page.waitForTimeout(800)
      const drawn = await page.evaluate(() => (window as unknown as { __drawn: Record<Layer, number[]> }).__drawn)
      lines.push(
        `${String(done).padStart(3)} done  ${what} frame mean ${seen.mean.toFixed(1).padStart(6)} ms longest ${seen.longest.toFixed(0).padStart(4)} ms  overlay ${summary(drawn.overlay)}  cells ${summary(drawn.cells)}`,
      )
    }
    await page.mouse.move(middle.x, middle.y)
    for (const flush of [false, true]) {
      await page.evaluate((on) => ((window as unknown as { __flush: boolean }).__flush = on), flush)
      const how = flush ? 'flushed' : 'script'
      await measure(`pan   ${how.padEnd(7)}`, (step) => page.mouse.wheel(step <= MOVES / 2 ? 8 : -8, step <= MOVES / 2 ? 5 : -5))
      await measure(`hover ${how.padEnd(7)}`, (step) => page.mouse.move(middle.x + step * 5, middle.y + step * 2))
      // A zoom step draws the Frame again, the done rows' shadow with it.
      await measure(`zoom  ${how.padEnd(7)}`, async (step) => {
        if (step % 10 === 0) await page.getByTestId(step % 20 === 0 ? 'zoom-out' : 'zoom-in').click()
      })
      await page.mouse.move(middle.x, middle.y)
    }
  })
}

test.afterAll(() => {
  console.log(['', `A pan and a hover over a turned ${ROWS} × ${COLUMNS} peyote Frame, WebKit at 2× (ticket 1266)`, ...lines, ''].join('\n'))
})
