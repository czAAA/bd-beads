import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { beadLabel, offeredBeads } from '../../domain/beads'
import { createProject } from '../../domain/createProject'
import { LOCALES } from '../../domain/locale'
import type { ExpandedForm } from '../../rendering/expandedSheet'
import { fitProblems, FIT_LOCALES, inShell, mountAt, resizeTo } from '../../testUtils/browserFit'
import { spyFrameActions } from '../../testUtils/frameActions'
import { frameIdIn } from '../../testUtils/frameId'
import { expectTouchScreen } from '../../testUtils/hitAreas'
import { settleForMeasuring } from '../../testUtils/textFitInPage'
import { withLayers } from '../../testUtils/layerFields'
import MarginExpanded from './MarginExpanded.vue'
import type { SheetCorners } from './sheetCorners'

// A tablet's controls on the expanded sheet (MarginSheet card, Expanded on an iPad; ticket 1562): 44px each, in sight
// and clear of each other at the widths of a 13" and an 11" iPad and a mini, both ways up, and what they open fits.
const WIDTHS = [1366, 1194, 1133, 1024, 834, 744, 678]
const HEIGHT = 640

const longestBead = offeredBeads().reduce((longest, bead) => (beadLabel(bead).length > beadLabel(longest).length ? bead : longest))
const project = {
  ...withLayers(createProject({ technique: 'peyote', beadId: longestBead.id, size: { width: 60, height: 14, unit: 'beads' } }), {
    frame: { technique: 'peyote', techniqueSettings: { peyoteDrop: 2 }, row: 0, column: 0, rows: 14, columns: 60, beads: {}, name: 'Anniversary bracelet for Aleksandra' },
  }),
  makerName: 'Aleksandra Konstantinopolskaya',
}
const corners: SheetCorners = { canUndo: true, canRedo: true, zoomPercent: 120, unsaved: 1240, undo: () => {}, redo: () => {}, zoomIn: () => {}, zoomOut: () => {}, fit: () => {}, save: () => {}, reportTranslation: () => {} }

/** What opens each fact's editor in the popover of ···, and the editor. */
const EDITORS = [
  ['[data-testid="margin-frame-name-edit"]', '[data-testid="margin-frame-name-form"]'],
  ['[data-testid="margin-maker-edit"]', '[data-testid="margin-maker-form"]'],
  ['[data-testid="margin-technique-picker"] button', '[role="menu"]'],
  ['[data-testid="margin-size-edit"]', '.margin-size-fact__sizing'],
  ['[data-testid="margin-bead-change"]', '[data-testid="margin-bead-popover"]'],
] as const

const form = ref<ExpandedForm>('wide')
const sheet = inShell(
  defineComponent({
    setup: () => () => h('div', { class: 'app-shell', style: { position: 'relative', height: `${HEIGHT}px` } }, [h(MarginExpanded, { project, frame: frameIdIn(project), actions: spyFrameActions(), editing: false, form: form.value, corners })]),
  }),
  {},
)

const get = (testid: string) => document.querySelector<HTMLElement>(`[data-testid="${testid}"]`)!
const press = async (el: HTMLElement) => {
  el.click()
  await nextTick()
  await settleForMeasuring()
}
const controlsNow = () => [...document.querySelectorAll<HTMLElement>('[data-testid="margin-corners"] button, [data-testid="margin-tool-tiles"] button')]
const named = (el: HTMLElement) => el.dataset.testid ?? el.className

function faults(): string[] {
  const boxes = controlsNow().map((el) => [named(el), el.getBoundingClientRect()] as const)
  const found = boxes.length === 15 ? [] : [`${boxes.length} controls`]
  for (const [at, [name, box]] of boxes.entries()) {
    if (box.width < 43.5 || box.height < 43.5) found.push(`${name} is ${box.width} x ${box.height}`)
    if (box.left < 0 || box.right > window.innerWidth || box.top < 0 || box.bottom > HEIGHT) found.push(`${name} is out of sight`)
    for (const [other, its] of boxes.slice(at + 1)) {
      if (box.left < its.right - 0.5 && its.left < box.right - 0.5 && box.top < its.bottom - 0.5 && its.top < box.bottom - 0.5) found.push(`${name} over ${other}`)
    }
  }
  return found
}

describe('a tablet’s controls on the expanded sheet (ticket 1562)', () => {
  it.each(['wide', 'stacked', 'long'] as const)('are 44px, in sight and clear of each other round a %s Frame, Beads needed folded and open', async (shape) => {
    expectTouchScreen()
    form.value = shape
    await mountAt(sheet, {}, { locale: 'longest', width: WIDTHS[0]! })
    const found: Record<string, string[]> = {}
    for (const state of ['folded', 'open']) {
      for (const width of WIDTHS) {
        await resizeTo(width)
        const problems = [...faults(), ...(await fitProblems('Expanded sheet (iPad)', 'longest', width))]
        if (problems.length > 0) found[`${state} ${width}`] = problems
      }
      await press(document.querySelector<HTMLElement>('[data-testid="bead-quantities"] button[aria-expanded]')!)
    }
    expect(found).toEqual({})
  })

  it.each([['en', 3], ['be', 2]] as const)('stand the tiles in %s %i across, each word on one line', async (locale, across) => {
    form.value = 'long'
    await mountAt(sheet, {}, { locale, width: 1194 })
    const tiles = [...document.querySelectorAll<HTMLElement>('[data-testid="margin-tool-tiles"] button')].map((el) => el.getBoundingClientRect().top)
    expect(tiles.filter((top) => Math.abs(top - tiles[0]!) < 1)).toHaveLength(across)
  })

  it.each([...new Set([...FIT_LOCALES, ...LOCALES])])('fit what they open in %s: Language’s list, the facts and every fact’s editor', async (locale) => {
    form.value = 'long'
    const found: Record<string, string[]> = {}
    await mountAt(sheet, {}, { locale, width: 744 })
    const check = async (what: string) => {
      const problems = await fitProblems('Expanded sheet (iPad)', locale, 744)
      if (problems.length > 0) found[what] = problems
    }
    await press(get('margin-corner-language').querySelector('button')!)
    await check('Language')
    await press(get('margin-frame-tools'))
    const popover = get('margin-facts-popover')
    await check('the facts')
    for (const [button, editor] of EDITORS) {
      await press(popover.querySelector<HTMLElement>(button)!)
      const box = document.querySelector(editor)?.getBoundingClientRect()
      if (!box?.width || box.left < 0 || box.right > window.innerWidth) found[`${editor} on the screen`] = [JSON.stringify(box)]
      await check(editor)
      // A form's own Escape, or a second press on what opened the list.
      if (document.querySelector(editor)?.matches('form, [popover]')) document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      else await press(popover.querySelector<HTMLElement>(button)!)
      await nextTick()
    }
    if (popover.scrollWidth > popover.clientWidth) found.popover = [`runs ${popover.scrollWidth - popover.clientWidth}px past its side`]
    expect(found).toEqual({})
  })
})
