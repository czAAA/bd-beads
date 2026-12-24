import { expect, test } from '@playwright/test'
import { openApp, openStripPanel, settle } from '../support/app'
import { fixtureProject } from '../support/projects'
import { frames, watchFrames } from './gestures'

// Opens the Replace color menu on a Frame of 300 × 300 (90,000) beads and points at its colors (ticket 1473), WebKit at an
// iPad's density, `E2E_PORT=<a free port> npm run perf -- replaceColor`: the beads that change are scattered and touch at
// corners alone, so the outline has as many loops as it can. Env: PERF_TECHNIQUES (default loom,peyote), PERF_ZOOMS (0,30,100),
// PERF_FRAME_TURN (0).

const TECHNIQUES = (process.env.PERF_TECHNIQUES ?? 'loom,peyote').split(',') as ('loom' | 'peyote' | 'brick')[]
const SIDE = 300
/** The least zoom each is measured at, in %: 0 is the zoom it opens at, which fits it. */
const ZOOMS = (process.env.PERF_ZOOMS ?? '0,30,100').split(',').map(Number)
const PASSES = 3

test.use({ browserName: 'webkit', deviceScaleFactor: 2, viewport: { width: 1366, height: 1024 } })

const lines: string[] = []
const summary = (times: readonly number[]) => {
  const sorted = [...times].sort((a, b) => a - b)
  const mean = sorted.reduce((sum, time) => sum + time, 0) / sorted.length
  return `mean ${mean.toFixed(0).padStart(4)} ms  longest ${sorted.at(-1)!.toFixed(0).padStart(4)} ms (${sorted.length})`
}

for (const technique of TECHNIQUES) {
  for (const least of ZOOMS) {
    test(`Replace color over ${SIDE} × ${SIDE} ${technique} beads from ${least}% zoom`, async ({ page }) => {
      test.setTimeout(5 * 60_000)
      const frameTurn = Number(process.env.PERF_FRAME_TURN ?? 0) as 0 | 90
      await openApp(page, [fixtureProject({ technique, columns: SIDE, rows: SIDE, frameTurn, rowProgress: 20 })])
      await page.waitForTimeout(500)
      const percent = async () => Number(await page.getByTestId('canvas-strip-zoom').getAttribute('data-zoom-percent'))
      while ((await percent()) < least) {
        await page.getByTestId('zoom-in').click()
        await settle(page)
      }
      const zoom = `${await percent()}%`
      await page.waitForTimeout(1500)
      await openStripPanel(page, 'strip-project')
      await page.getByTestId('project-colors-used').click()
      const longest = async (act: () => Promise<void>) => {
        await settle(page)
        await watchFrames(page)
        await act()
        await settle(page)
        await settle(page)
        return (await frames(page)).longest
      }
      // The first pointing traces the beads' outline; the press after it opens the menu on the same ones.
      const replace = page.getByTestId('color-used-replace').first()
      const row = await longest(() => replace.hover())
      const open = await longest(() => replace.click())
      const swatches = page.getByTestId('replace-strip-color')
      await expect(swatches.first()).toBeVisible()
      await page.waitForTimeout(500)
      const hovers: number[] = []
      const count = await swatches.count()
      for (let pass = 0; pass < PASSES; pass += 1) {
        for (let at = 0; at < count; at += 1) hovers.push(await longest(() => swatches.nth(at).hover()))
      }
      lines.push(`${technique.padEnd(6)} ${zoom.padEnd(4)}  row ${row.toFixed(0).padStart(4)} ms  open ${open.toFixed(0).padStart(4)} ms  a color ${summary(hovers)}`)
    })
  }
}

test.afterAll(() => {
  console.log(['', `Replace color over ${SIDE} × ${SIDE} beads, WebKit at 2×, the longest gap between frames of each (ticket 1473)`, ...lines, ''].join('\n'))
})
