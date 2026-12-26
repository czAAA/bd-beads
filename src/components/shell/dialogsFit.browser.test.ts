import { FRAME_ID } from '../../testUtils/frameId'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { FIT_LOCALES, FIT_WIDTHS, fitProblems, mountAt, problemsAcrossWidths } from '../../testUtils/browserFit'
import { provideAppShell } from '../../composables/shell/useAppShell'
import type { Dialogs } from '../../composables/shell/useDialogs'
import { createProject } from '../../domain/createProject'
import { saveProjects } from '../../services/libraryStore'
import AppDialogs from './AppDialogs.vue'
import { browserServices } from '../../services/index'
import { fakeFeedback } from '../../testUtils/fakeFeedback'

type DialogId = Parameters<Dialogs['flag']>[0]

// The shell's dialogs that ask about nothing, opened through the registry, in every language at the layout's width
// edges (ticket 552).
const FLAGS: DialogId[] = ['delete-all', 'reset-progress', 'remove-frame']

// The dialogs that name a Project: two are saved, so the open one has another to switch to and to delete.
const moth = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name: 'Moth', size: { width: 12, height: 12, unit: 'beads' } })
const fox = { ...createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name: 'Fox', size: { width: 12, height: 12, unit: 'beads' } }), id: 'fox' }
const WITH_PROJECT: [DialogId, unknown][] = [
  ['remove-section', 'miyuki-delica'],
  ['delete-all-projects', true],
  ['switch-project', fox],
  // The size gate's warning (ticket 0716), for the maintainer's 31 million beads.
  ['open-large-project', { id: 'fox', name: 'Fox', gatedBeads: 31_771_024 }],
  // Open's question for one Project, and for a file whose name the library had, with its longer message (ticket 0860).
  ['import-switch', { projects: [fox], takenNames: new Map() }],
  ['import-switch', { projects: [fox], takenNames: new Map([['fox', 'A sunflower bracelet for my grandmother']]) }],
  // Import clashes (ticket 1308): one row, and two with Apply to all and a long name.
  ['import-clash', { clashes: [clash('Fox', 'Fox', 1_700_000_000_000, 1_750_000_000_000)] }],
  ['import-clash', { clashes: [clash('A sunflower bracelet for my grandmother', 'Sunflower', 1_750_000_000_000, 1_700_000_000_000), clash('Moth', 'Moth', 1_700_000_000_000, 1_750_000_000_000)] }],
  // Where an imported Motif goes (ticket 1465).
  ['place-motif', { motif: { id: 'm', name: 'A sunflower bracelet for my grandmother', technique: 'peyote', gridSettings: {}, beadId: 'toho-cube-1.5mm', cells: [{ row: 0, column: 0, color: '#3a7bd5' }], codes: {}, addedAt: 1 }, report: 'A sunflower bracelet for my grandmother is on the Shelf.' }],
  // Each layer's own message (ticket 0687): the Frame's, the longer, adds its Estimated size before and after.
  ['replace-bead', { layer: 'canvas', beadId: 'toho/round/11-0' }],
  ['replace-bead', { layer: FRAME_ID, beadId: 'toho/round/11-0' }],
  // Its longest question: a finished row on peyote or brick stitch, whose rows after it shift.
  ['remove-line', { kind: 'finished-row', rows: { first: 11, last: 12 }, backTo: 11, shifts: true, direction: 'columns' }],
  // The Feedback sheet in each Report kind (ticket 0700), the color one with every prefill.
  ...(['general', 'translation', 'bead-color'] as const).map((kind): [DialogId, unknown] => ['feedback', feedbackAsked(kind)]),
]

function clash(mine: string, theirs: string, heldAt: number, fileAt: number) {
  return { incoming: fox, mine: { name: mine, updatedAt: heldAt, beads: 1200 }, theirs: { name: theirs, updatedAt: fileAt, beads: 31_771_024 } }
}

function feedbackAsked(kind: 'general' | 'translation' | 'bead-color') {
  const color = { brand: 'Miyuki', catalog: 'miyuki-delica', code: 'DB-2100', hex: '#3a6b8c', swatchLetter: 'AB' }
  const context = { appVersion: '1.4.0', uiLanguage: 'en', browser: 'Samsung Internet', os: 'Android', viewport: '412 × 915' }
  return kind === 'bead-color' ? { kind, prefill: color, context: { ...context, ...color }, email: '' } : { kind, prefill: {}, context, email: '' }
}

let dialogs: Dialogs
const Host = defineComponent({
  setup() {
    // Turnstile is not loaded: the sheet's fit has nothing to do with it.
    dialogs = provideAppShell({ ...browserServices, feedback: fakeFeedback() }).dialogRegistry
    return () => h(AppDialogs)
  },
})

describe.each(FLAGS)('the dialog behind %s text fit', (flag) => {
  for (const locale of FIT_LOCALES) {
    it(`fits its box in ${locale} at ${FIT_WIDTHS.join(', ')}px`, async () => {
      await mountAt(Host, {}, { locale, width: FIT_WIDTHS[0], text: false })
      dialogs.flag(flag).value = true
      await nextTick()
      expect(document.querySelector('.app-modal'), 'the dialog opened').not.toBeNull()
      expect(await problemsAcrossWidths(FIT_WIDTHS, (width) => fitProblems(`dialog ${flag}`, locale, width))).toEqual({})
    })
  }
})

describe.each(WITH_PROJECT)('the dialog behind %s text fit', (flag, question) => {
  for (const locale of FIT_LOCALES) {
    it(`fits its box in ${locale} at ${FIT_WIDTHS.join(', ')}px`, async () => {
      saveProjects([moth, fox])
      await mountAt(Host, {}, { locale, width: FIT_WIDTHS[0], text: false })
      dialogs.question(flag).value = question
      await nextTick()
      // The Feedback sheet's Also sent block is measured open.
      document.querySelector<HTMLElement>('[data-testid="feedback-also-sent-toggle"]')?.click()
      await nextTick()
      expect(document.querySelector('.app-modal'), 'the dialog opened').not.toBeNull()
      expect(await problemsAcrossWidths(FIT_WIDTHS, (width) => fitProblems(`dialog ${flag}`, locale, width))).toEqual({})
    })
  }
})
