import { frameIdIn } from '../testUtils/frameId'
import type { Component } from 'vue'
import { describeFits } from '../testUtils/browserFit'
import MenuPanel from './shell/MenuPanel.vue'
import RowProgressHost from '../testUtils/RowProgressHost.vue'
import ToolPill from './tools/ToolPill.vue'
import SaveReminder from './canvas/SaveReminder.vue'
import PageNotFound from './shell/PageNotFound.vue'
import PrivacyPolicy from './shell/PrivacyPolicy.vue'
import AcademyPage from '../academy/AcademyPage.vue'
import ShapeSizes from '../academy/ShapeSizes.vue'
import { SIZE_FIGURES } from '../academy/beadForms'
import { fakeFeedback } from '../testUtils/fakeFeedback'
import { BEAD_CATALOG } from '../domain/beads'
import { createProject } from '../domain/createProject'
import { moveToRow, rowProgressPosition } from '../domain/rowProgress'

// Components with a fixed-size box, mounted in a real browser in every language at the layout's width edges, must keep
// their text inside the box (ticket 552).
const cubeBead = BEAD_CATALOG.find((bead) => bead.id === 'toho/cube/1.5mm')!
const project = createProject({ technique: 'loom', beadId: cubeBead.id, size: { width: 15, height: 30, unit: 'mm' } })
const peyote = createProject({ technique: 'peyote', beadId: cubeBead.id, size: { width: 120, height: 40, unit: 'beads' } })

const CASES: [string, Component, Record<string, unknown>][] = [
  ['MenuPanel', MenuPanel, { projectCount: 1, penSeen: true }],
  ['ToolPill', ToolPill, { activeTool: 'paint', position: 'bottom', recentsInPill: [], popoverOpen: false, hasClipboard: true, colorHex: '#e63746', colorName: 'Red' }],
  ['Row progress strip by rows', RowProgressHost, { project }],
  // Peyote by columns, the rulers' column after the count, and every row done: Pattern done (ticket 0849).
  ['Row progress strip on peyote', RowProgressHost, { project: moveToRow(peyote, 22, frameIdIn(peyote)) }],
  ['Row progress strip with every row done', RowProgressHost, { project: moveToRow(project, rowProgressPosition(project, frameIdIn(project)).total, frameIdIn(project)) }],
  // The save ring with its label open (ticket 0796): on a phone a count with no room drops out, leaving the words.
  ['SaveReminder', SaveReminder, { beads: 12345, lastFileAt: Date.now() - 3 * 24 * 60 * 60 * 1000, labelOpen: true }],
  // Before a first file the label says why to save in place of the count (ticket 0987).
  ['SaveReminder with no file yet', SaveReminder, { beads: 170, labelOpen: true }],
  // An address with no page (ticket 1053): the message and its way to the Homepage.
  ['PageNotFound', PageNotFound, { homepage: '/' }],
  // The privacy policy (ticket 0082): its line in the device's language, and the way back to the Homepage.
  ['PrivacyPolicy', PrivacyPolicy, { homepage: '/' }],
  // The Academy (ticket 1392): its index under the strip, and an Article, which "longest" shows in English with its line.
  ['AcademyPage', AcademyPage, { slug: '', projectCount: 1, feedback: fakeFeedback() }],
  ['AcademyPage with an Article', AcademyPage, { slug: 'draw-a-peyote-bracelet', projectCount: 1, feedback: fakeFeedback() }],
  ['AcademyPage with a hand-drawn Article', AcademyPage, { slug: 'weave-peyote', projectCount: 1, feedback: fakeFeedback() }],
  // Its size Drawings wider than a phone scroll in their own box, so they are tried on the page (ticket 1528); one that fits, alone.
  ['AcademyPage with size Drawings', AcademyPage, { slug: 'bead-shapes', projectCount: 1, feedback: fakeFeedback() }],
  ['ShapeSizes', ShapeSizes, { beads: SIZE_FIGURES['delica-sizes']! }],
]

describeFits(CASES)
