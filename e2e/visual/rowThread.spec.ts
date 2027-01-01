import { expect, test, type Page } from '@playwright/test'
import { changeFrame } from '../../src/domain/changeFrame'
import { paintCells } from '../../src/domain/drawing'
import { frameGeometryOf } from '../../src/domain/frameGeometryOf'
import type { FrameSettings, FrameShapeId } from '../../src/domain/frameShape'
import { withFrameSheet } from '../../src/domain/frameSheet'
import { onLayer } from '../../src/domain/layers'
import type { Project } from '../../src/domain/project'
import { moveToRow } from '../../src/domain/rowProgress'
import { frameIdIn } from '../../src/testUtils/frameId'
import { openApp, setZoom } from '../support/app'
import { fixtureProject } from '../support/projects'

// The thread shown through the current row (ticket 1519): whole at once under reduced motion, with Clear the thread in
// the needle's place. Loom goes once across, peyote through the row before, brick stitch up and down its stacks;
// a strand down and back up, a loop once round, a round through the one before, a Star's where it shows on the face.
test.use({ contextOptions: { reducedMotion: 'reduce' } })

async function showThread(page: Page, project: Project, name: string): Promise<void> {
  await openApp(page, [project])
  await setZoom(page, 150)
  const needle = page.getByTestId('row-needle')
  await needle.focus()
  await page.keyboard.press('Enter')
  await expect(needle).toHaveAccessibleName('Clear the thread')
  await expect(needle).toBeFocused()
  await needle.blur()
  await page.mouse.move(5, 5)
  await expect(page.getByTestId('margin-sheet')).toHaveScreenshot(`row-thread-${name}.png`, { maxDiffPixelRatio: 0.01 })

  await page.keyboard.press('Escape')
  await expect(needle).toHaveAccessibleName('Show the thread')
}

for (const technique of ['loom', 'peyote', 'brick'] as const) {
  test(`the thread through a ${technique} row, and the row put back`, async ({ page }) => {
    const project = fixtureProject({ technique, rowProgress: 4 })
    const [canvas, frame] = project.layers
    const drop = { techniqueSettings: { brickDrop: 2 }, rowProgress: 2 }
    await showThread(page, technique === 'brick' ? { ...project, layers: [canvas!, { ...frame!, ...drop }] as typeof project.layers } : project, technique)
  })
}

test('the thread through the first row of brick stitch, every pass its own line', async ({ page }) => {
  const project = fixtureProject({ technique: 'brick', rowProgress: 0 })
  const [canvas, frame] = project.layers
  await showThread(page, { ...project, layers: [canvas!, { ...frame!, techniqueSettings: { brickDrop: 2 } }] as typeof project.layers }, 'brick-first')
})

/** Every bead one color but every third, so the row's beads tell apart. */
function customFramed(shape: FrameShapeId, settings: FrameSettings, pass: number): Project {
  const blank = fixtureProject({ technique: 'loom', blank: true })
  const placed = changeFrame(withFrameSheet(blank, undefined, { frame: frameIdIn(blank) }), { custom: { shape, settings, centre: { row: 8, column: 10 } } }, frameIdIn(blank))
  if (placed.kind !== 'changed') throw new Error('expected a Custom frame')
  const ref = frameIdIn(placed.project)
  const positions = frameGeometryOf(placed.project, ref).positions()
  const painted = ['#f2c94c', '#2f6fed'].reduce((project, color, index) => onLayer(project, ref, (view) => paintCells(view, positions.filter((_, at) => (at % 3 === 0) === (index === 0)), color)), placed.project)
  return moveToRow(painted, pass, ref)
}

const earring = { topWidth: 5, topRows: 4, fringeStyle: 'straight', fringeLength: 5 } as const
for (const [name, shape, settings, pass] of [
  ['strand', 'fringeEarring', earring, 6],
  ['loop', 'fringeEarring', { topWidth: 6, topRows: 4, fringeStyle: 'looped', loopDrop: 2 }, 4],
  ['round', 'triangle', { rounds: 5 }, 3],
  ['star', 'star', { partSize: 4 }, 2],
] as const) {
  test(`the thread through a Custom frame's ${name}`, async ({ page }) => {
    await showThread(page, customFramed(shape, settings, pass), name)
  })
}
