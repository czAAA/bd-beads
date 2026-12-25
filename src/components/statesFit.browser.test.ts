import { computed, defineComponent, h, onMounted, ref, type Component } from 'vue'
import { describeFits, type FitCase } from '../testUtils/browserFit'
import ColorPopover from './tools/ColorPopover.vue'
import { MIRROR_OFF, type MirrorSetting } from '../domain/mirror'
import ToastRegion from './ui/ToastRegion.vue'
import AppMessage from './ui/AppMessage.vue'
import AppButton from './ui/AppButton.vue'
import { useI18n } from '../i18n/useI18n'
import { fillBlanks } from '../domain/fillBlanks'
import whatsNewNote from '../data/releaseNotes/2026-11-17-1047.json'
import BeadColorList from './palette/BeadColorList.vue'
import ReplaceColorStrip from './palette/ReplaceColorStrip.vue'
import ReplaceColorTable from './palette/ReplaceColorTable.vue'
import ProjectsLibrary from './project/ProjectsLibrary.vue'
import StarterGallery from './project/StarterGallery.vue'
import StarterSetup from './project/StarterSetup.vue'
import ImportDropOverlay from './import/ImportDropOverlay.vue'
import PictureDropOverlay from './import/PictureDropOverlay.vue'
import EmptyCanvas from './canvas/EmptyCanvas.vue'
import CanvasHint from './canvas/CanvasHint.vue'
import FirstRunHints from './canvas/FirstRunHints.vue'
import MarginBeadCell from './canvas/MarginBeadCell.vue'
import MarginColorPopover from './canvas/MarginColorPopover.vue'
import ContextBar from './tools/ContextBar.vue'
import { BEAD_CATALOG } from '../domain/beads'
import { createProject } from '../domain/createProject'
import { paintAt } from '../testUtils/layers'
import { marginSheetHost } from '../testUtils/marginSheetHost'
import { frameIdIn } from '../testUtils/frameId'
import { armSelectionBar } from '../testUtils/pill'
import { libraryPageContext } from '../testUtils/libraryPageContext'
import LibraryPageHost from '../testUtils/LibraryPageHost.vue'
import ConvertPageHost from '../testUtils/ConvertPageHost.vue'
import ConvertSectionHost from '../testUtils/ConvertSectionHost.vue'
import ConvertBackgroundStep from './import/ConvertBackgroundStep.vue'
import ConvertColorByColorStep from './import/ConvertColorByColorStep.vue'
import ConvertColorsStep from './import/ConvertColorsStep.vue'
import ConvertStepInfoDialog from './import/ConvertStepInfoDialog.vue'
import { flatColorsPicture, goToStep, pictureSet } from '../testUtils/convertPicture'
import { addedColorId, createPalette, defaultPaletteIds } from '../domain/palette'
import { provideBeadColors, type BeadColors } from '../composables/palette/useBeadColors'
import { provideReplaceColor } from '../composables/palette/useReplaceColorFlow'
import { OLD, replaceColorHarness, TEAL } from '../testUtils/replaceColorHarness'
import { provideMoveSection, providePalette, provideRemoveAddedColor, provideRemoveSection } from '../composables/tools/usePalette'
import { starterById } from '../domain/starters'
import type { ColorCatalog } from '../domain/colorCatalog'
import { withLayers } from '../testUtils/layerFields'
import { NamedRing } from '../testUtils/namedRing'
import { spyFrameActions } from '../testUtils/frameActions'

// The states of the app a person reaches by acting, not by loading: the colour popover, toasts and the save-failed
// notice, the notes, panels expanded, the Convert image wizard, the empty library (ticket 552).
const cubeBead = BEAD_CATALOG.find((bead) => bead.id === 'toho/cube/1.5mm')!
const empty = createProject({ technique: 'loom', beadId: cubeBead.id, name: 'Moth', size: { width: 12, height: 12, unit: 'beads' } })
/** Six colours: more rows than the panel's summary shows, so that it can be expanded. */
const painted = createPalette(defaultPaletteIds()).colors.slice(0, 6).map((color) => color.hex).reduce((project, color, column) => paintAt(project, [{ row: 0, column }], color), empty)

/** A component with the elements the colour popover is placed against: the pill and its colour tile. */
const ColorPopoverHost = defineComponent({
  setup() {
    const tile = ref<HTMLElement>()
    const pill = ref<HTMLElement>()
    return () =>
      h('div', { style: { position: 'fixed', left: '8px', bottom: '8px' }, ref: pill }, [
        h('button', { ref: tile, type: 'button' }, 'Color'),
        h(ColorPopover, { tile: tile.value, pill: pill.value, position: 'bottom', colorHex: '#e63746', colorName: 'Red', selectedColorId: 'red' }),
      ])
  },
})

/** The colour popover over a Palette in three sections, a long catalog's name among them, with the chooser's list of a
 * Bead's codes behind Add another color and Remove section on each (ticket 1226). */
const ColorPopoverSectionsHost = defineComponent({
  setup() {
    const swatches = ref([addedColorId('#123456'), addedColorId('#654321')])
    const codes = { '#123456': { catalog: 'miyuki-delica', code: 'DB723' }, '#654321': { catalog: 'miyuki-round', code: '3271' } }
    providePalette(computed(() => createPalette([...swatches.value, ...defaultPaletteIds()], codes)))
    const chooser = beadColors('ready')
    provideBeadColors({ ...chooser, chooser, chooseBead: () => {}, resetChooser: () => {} } as unknown as BeadColors)
    provideRemoveAddedColor(() => {})
    provideRemoveSection(() => {})
    provideMoveSection(() => {})
    provideReplaceColor(replaceColorHarness().flow)
    return () => h(ColorPopoverHost)
  },
})

/** Opened from the Selection bar, on two colors (ticket 1471). */
const ReplaceSelectionHost = defineComponent({
  setup() {
    const { flow } = replaceColorHarness()
    provideReplaceColor(flow)
    provideBeadColors(beadColors('ready') as unknown as BeadColors)
    flow.openSelection({ top: 0, left: 0, rows: 1, columns: 3 })
    return () => flow.replacing.value && h('div', { style: { position: 'relative', height: '640px', '--strip-height': '0px' } }, [h(ReplaceColorStrip, { replacing: flow.replacing.value })])
  },
})

/** The Replace color strip and the Project panel's Colors used, open on its row and already pressed (ticket 1470). */
const ReplaceColorHost = defineComponent({
  setup() {
    const { flow, harness } = replaceColorHarness()
    provideReplaceColor(flow)
    const chooser = beadColors('ready')
    provideBeadColors({ ...chooser, chooser, chooseBead: () => {}, resetChooser: () => {} } as unknown as BeadColors)
    flow.open(OLD, 'colors-used')
    flow.choose(TEAL)
    return () => [
      h('div', { style: { width: '320px' }, 'data-testid': 'panel-dropdown' }, [h(ReplaceColorTable, { project: harness.project })]),
      flow.replacing.value && h('div', { style: { position: 'relative', height: '640px', '--strip-height': '0px' } }, [h(ReplaceColorStrip, { replacing: flow.replacing.value })]),
    ]
  },
})

/** The Mirror bar (ticket 0750, ContextBar card): both straight Axes on with their counts, the widest it gets in one
 * row, over a Canvas Area; it scrolls sideways where the canvas box is too narrow for that (ticket 0771). */
const mirrorBoth: MirrorSetting = { ...MIRROR_OFF, axes: { leftRight: true, topBottom: true, radial: false }, counts: { leftRight: 2, topBottom: 3 }, place: { layer: 'canvas', area: { row: 0, column: 0, rows: 10, columns: 12 } } }
const mirrorBar = (setting: MirrorSetting) => ({
  project: painted,
  pasteArmed: false,
  canRemoveLine: false,
  mirror: { setting, summary: '12×10 ≈ 1.8 × 1.5 cm', rect: { row: 0, column: 0, rows: 10, columns: 12 } },
  mirrorAnchor: { box: { left: 40, top: 160, width: 100, height: 60 }, viewport: { width: 360, height: 640 } },
})

/** The app's drop look, a picture being dragged over it. */
const PictureDragged = defineComponent({
  setup() {
    onMounted(() => {
      const transfer = new DataTransfer()
      transfer.items.add(new File(['x'], 'fox.png', { type: 'image/png' }))
      window.dispatchEvent(new DragEvent('dragover', { dataTransfer: transfer, bubbles: true, cancelable: true }))
    })
    return () => h(PictureDropOverlay, { disabled: false })
  },
})

/** The app's veil, a Project, library or Motif file being dragged over it (ticket 1313). */
const FileDragged = defineComponent({
  setup() {
    onMounted(() => {
      const transfer = new DataTransfer()
      transfer.items.add(new File(['x'], 'library.openbeads'))
      window.dispatchEvent(new DragEvent('dragover', { dataTransfer: transfer, bubbles: true, cancelable: true }))
    })
    return () => h(ImportDropOverlay, { disabled: false })
  },
})

/** Toasts of each tone, with an action, the Frame stays toast's two (ticket 0935) and "Update ready"'s, one note
 * long in the language shown and a count of each kind (ticket 1048), as the stack shows them. */
const Toasts = defineComponent({
  setup() {
    const { t, locale } = useI18n()
    const stays = () => t.value.layerSettings
    const updateActions = () => ({
      action: { label: t.value.shell.updateReload, run: () => {} },
      secondAction: { label: t.value.homepage.whatsNew.name, href: '#whats-new', run: () => {} },
      persistent: true,
    })
    return () =>
      h(ToastRegion, {
        toasts: [
          { id: 'import-error', text: 'That file is not a Project or a library of Projects.', tone: 'danger', stamp: 1 },
          { id: 'undo', text: 'The frame was removed.', tone: 'success', stamp: 2, action: { label: 'Undo', run: () => {} } },
          {
            id: 'frame-stays',
            text: fillBlanks(stays().frameStays, { canvas: 'Miyuki Delica 11/0', frame: 'TOHO Cube 1.5mm' }),
            tone: 'info',
            stamp: 3,
            action: { label: stays().changeFrameToo, run: () => {} },
            secondAction: { label: stays().openFrame, run: () => {} },
          },
          {
            id: 'update-ready',
            text: t.value.shell.updateReady,
            tone: 'info',
            stamp: 4,
            ...updateActions(),
            update: { version: '2.12.10', note: { kind: 'changed', line: whatsNewNote.line[locale.value] } },
          },
          {
            id: 'update-counts',
            text: t.value.shell.updateReady,
            tone: 'info',
            stamp: 5,
            ...updateActions(),
            // Its list, which What's new opens (ticket 1091): long lines in the language shown, and the link to the rest.
            update: {
              version: '2.13.0',
              counts: [{ kind: 'new', count: 12 }, { kind: 'changed', count: 30 }, { kind: 'fixed', count: 5 }],
              list: (['new', 'new', 'changed', 'changed', 'fixed'] as const).map((kind) => ({ kind, line: whatsNewNote.line[locale.value] })),
              more: 42,
            },
          },
        ],
      })
  },
})

/** The library-wide notice for a failed write to this device's storage (ticket 55, ADR 0012). */
const SaveFailedNotice = defineComponent({
  setup: () => () => h(AppMessage, { tone: 'danger', placement: 'notice' }, () => 'This device could not save your Project. Download it to keep it.'),
})

/** The notice of a Project that didn't open last time, with its Remove and Export (ticket 0716). */
const MissedProjectNotice = defineComponent({
  setup() {
    const { t } = useI18n()
    return () =>
      h(AppMessage, { tone: 'warning', placement: 'notice' }, () => [
        h('span', fillBlanks(t.value.opening.didNotOpen, { name: 'Panel with a logo' })),
        h('span', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '8px' } }, [
          h(AppButton, { variant: 'in-box', size: 'sm', icon: 'delete' }, () => t.value.opening.removeButton),
          h(AppButton, { variant: 'in-box', size: 'sm', icon: 'save' }, () => t.value.panels.project.saveFile),
        ]),
      ])
  },
})

/** A sealed Project's row and one whose Pieces are still being counted, among the rest (ticket 0716). */
const hugeRows = Object.fromEntries(Array.from({ length: 251 }, (_r, row) => [row, Object.fromEntries(Array.from({ length: 1000 }, (_c, column) => [column, '#1a1a1a']))]))
const sealedProject = { id: 'sealed', name: 'Black fill', createdAt: Date.UTC(2026, 9, 1), updatedAt: Date.UTC(2026, 9, 30), savedAt: Date.UTC(2026, 9, 30), layerBeads: [31_771_024, 440], beads: 31_771_464, stored: '{}' }

/** The Bead's Color catalog as its list reads it (a stand-in for `useBeadColors`). */
function beadColors(state: 'ready' | 'failed') {
  const finishes = ['metallic', 'matte', 'opaque'] as const
  const swatches = ['Blue', 'Gray', 'Green'].map((family, i) => ({ code: `DB${i + 1}`, family, finish: finishes[i]!, hex: '#123456', approximate: true, discontinued: i === 1 }))
  // With `report`, so the foot row that opens a color Report (ticket 0700) is measured too.
  return { available: ref(true), state: ref(state), swatches: ref(swatches), bead: ref(BEAD_CATALOG[2]), catalog: ref(undefined), load: () => {}, add: () => 'added' as const, report: () => {} }
}

/** A Delica catalog of a few codes, so Bead colors is offered and matched to. */
const catalog: ColorCatalog = {
  id: 'miyuki-delica',
  codes: [
    { code: 'DB723', family: ['Red'], finish: 'opaque', wording: 'Opaque', sizes: ['11/0'] },
    { code: 'DB726', family: ['Blue'], finish: 'opaque', wording: 'Opaque', sizes: ['11/0'] },
    { code: 'DB721', family: ['Yellow'], finish: 'opaque', wording: 'Opaque', sizes: ['11/0'] },
  ],
}

/** The wizard as the app opens it, with or without a picture set. */
function wizardProps(withPicture: boolean) {
  return {
    start: {
      draft: { technique: 'peyote', beadId: 'miyuki/delica/11-0', name: '', makerName: '' },
      ...(withPicture ? { file: new File(['x'], 'sunflower-in-a-long-file-name.png', { type: 'image/png' }) } : {}),
    },
    decodeImage: async () => flatColorsPicture(),
    loadCatalog: async () => catalog,
    readClipboardImage: async () => undefined,
  }
}

/** One popover's body with a picture set (ticket 0896): tried on its own, as on the page a long press outside an open
 * popover closes it before its Tooltips can open. */
const popoverBody = (body: Component, background = false) => ({ ...wizardProps(true), body, background })
/** Waits until the body's picture is read and it shows. */
const bodyShown = async (root: HTMLElement) => {
  for (let tries = 0; tries < 50 && root.textContent?.trim() === '…'; tries += 1) await new Promise((done) => setTimeout(done, 20))
}

const press = (root: HTMLElement, testid: string) => root.querySelector<HTMLElement>(`[data-testid="${testid}"]`)?.click()

const framed = withLayers(empty, { frame: { row: 2, column: 3, rows: 4, columns: 5, technique: 'loom' as const, beads: {} } })

/** The margin sheet's Bead chip, in the app shell its pickers open in (ticket 1015). */
const MarginBeadCellHost = defineComponent({
  setup: () => () => h('div', { class: 'app-shell', style: { position: 'fixed', left: '8px', bottom: '8px' } }, [h(MarginBeadCell, { bead: cubeBead })]),
})

/** The Margin color popover, hung from a button at the screen's right edge as the sheet's tools are. */
const MarginColorPopoverHost = defineComponent({
  setup() {
    const button = ref<HTMLElement>()
    const shown = ref(false)
    onMounted(() => (shown.value = true))
    return () =>
      h('div', { style: { position: 'fixed', right: '8px', top: '8px' } }, [
        h('button', { ref: button, type: 'button' }, 'Margin'),
        shown.value ? h(MarginColorPopover, { anchor: button.value, project: framed, frame: frameIdIn(framed), actions: spyFrameActions() }) : null,
      ])
  },
})

const CASES: FitCase[] = [
  // The ring with the name of the item under a mouse over it, its longest: Replace color with no bead to act on.
  ['RadialToolbox', NamedRing, { open: true, center: { x: 160, y: 300 }, activeTool: 'paint', canUndo: true, canRedo: false, recents: ['#1f77b4'] }, (root: HTMLElement) => {
    // Without its name the ring has no text to measure.
    if (!root.querySelector('[data-testid="radial-name"]')) throw new Error('the ring shows no name')
  }],
  ['RadialToolbox (opened on a bead)', NamedRing, { open: true, center: { x: 160, y: 300 }, activeTool: 'paint', canUndo: true, canRedo: false, recents: ['#1f77b4'], pressedColor: '#e63746' }, (root: HTMLElement) => {
    if (!root.querySelector('.radial-toolbox__name-meta')) throw new Error('the ring shows no color after the name')
  }],
  ['ColorPopover', ColorPopoverHost as Component, {}],
  ['ColorPopover (sections, Edit palette)', ColorPopoverSectionsHost as Component, {}, (root: HTMLElement) => press(root, 'color-popover-edit')],
  ['ColorPopover (Add another color, Bead colors)', ColorPopoverSectionsHost as Component, {}, (root: HTMLElement) => press(root, 'add-color-button')],
  [
    'ColorPopover (Add another color, Custom color)',
    ColorPopoverSectionsHost as Component,
    {},
    async (root: HTMLElement) => {
      press(root, 'add-color-button')
      await new Promise((done) => setTimeout(done, 20))
      root.querySelector<HTMLElement>('[data-testid="add-color-tabs"] [data-value="custom"]')?.click()
    },
  ],
  ['Replace color', ReplaceColorHost as Component, {}],
  ["Replace color (a Selection's colors)", ReplaceSelectionHost as Component, {}],
  ['Replace color (Search more)', ReplaceColorHost as Component, {}, (root: HTMLElement) => press(root, 'replace-strip-search')],
  ['ToastRegion', Toasts, {}],
  ['ToastRegion (Update ready list open)', Toasts, {}, (root) => root.querySelector<HTMLElement>('[data-testid="update-counts"] [data-testid="toast-second-action"]')?.click()],
  ['Save failed notice', SaveFailedNotice, {}],
  ['Missed Project notice', MissedProjectNotice, {}],
  ['ProjectsLibrary (sealed and counting)', ProjectsLibrary, { projects: [withLayers(empty, { id: 'h', name: 'Counting', beads: hugeRows, updatedAt: 1, savedAt: 1 })], sealed: [sealedProject] }],
  ['ProjectsLibrary', ProjectsLibrary, { projects: [empty, withLayers(empty, { id: 'b', name: 'Fox' }), withLayers(empty, { id: 'c', name: 'Owl' }), withLayers(empty, { id: 'd', name: 'Hare' })], activeProjectId: empty.id }],
  ['LibraryPage', LibraryPageHost, { context: libraryPageContext({ projects: [empty, withLayers(empty, { id: 'b', name: 'Fox' })], sealed: [sealedProject], linkedFiles: new Map([[empty.id, 'a-long-file-name-for-a-linked-project.openbeads']]), activeProject: empty }) }],
  ['LibraryPage (empty)', LibraryPageHost, { context: libraryPageContext() }],
  ['LibraryPage (Shelf)', LibraryPageHost, { context: libraryPageContext({ view: 'shelf' }) }],
  ['LibraryPage (Recently deleted)', LibraryPageHost, { context: libraryPageContext({ view: 'deleted', deleted: [{ kind: 'project', deletedAt: Date.now() - 3 * 24 * 60 * 60 * 1000, project: { ...sealedProject, stored: '{}' } }] }) }],
  ['EmptyCanvas', EmptyCanvas, {}],
  ['EmptyCanvas (deleted)', EmptyCanvas, { deleted: 'Sunflower' }],
  ['CanvasHint', CanvasHint, {}],
  ['FirstRunHints', FirstRunHints, {}],
  ['MarginSheet', marginSheetHost(1), {}],
  // At 150%: the sheet at its largest scale (ticket 1176).
  ['MarginSheet (150%)', marginSheetHost(1.5), {}],
  ['MarginBeadCell (Bead pickers)', MarginBeadCellHost as Component, {}, (root: HTMLElement) => press(root, 'margin-bead-change')],
  ['MarginSheet (66%)', marginSheetHost(0.66), {}],
  ['MarginSheet (floor)', marginSheetHost(0.3), {}],
  ['MarginSheet (bare)', marginSheetHost(0.25), {}],
  ['MarginColorPopover', MarginColorPopoverHost as Component, {}],
  [
    'ContextBar',
    ContextBar,
    { project: painted, selection: { top: 0, left: 0, rows: 2, columns: 2 }, selectionSummary: '2×2 ≈ 3 × 3 mm', pasteArmed: false, canRemoveLine: true, hasClipboard: true, anchor: { box: { left: 40, top: 160, width: 100, height: 60 }, viewport: { width: 360, height: 640 } } },
    async () => void (await armSelectionBar()),
  ],
  ['Mirror bar', ContextBar, mirrorBar(mirrorBoth)],
  ['Mirror bar (Radial)', ContextBar, mirrorBar({ ...mirrorBoth, axes: { leftRight: false, topBottom: false, radial: true } })],
  ['Mirror bar (one bead wide)', ContextBar, { ...mirrorBar(mirrorBoth), mirror: { setting: mirrorBoth, summary: '1×10 ≈ 1.5 × 15 mm', rect: { row: 0, column: 0, rows: 10, columns: 1 } } }],
  ['Mirror bar (Custom frame)', ContextBar, { ...mirrorBar({ ...mirrorBoth, mode: 'repeat' }), mirror: { setting: { ...mirrorBoth, mode: 'repeat' }, summary: 'Fringe earring · 21×20 ≈ 3.2 × 3 cm', shape: { axes: { leftRight: true, topBottom: false, radial: false } } } }],
  ['StarterGallery', StarterGallery, {}],
  ['StarterGallery (Shapes)', StarterGallery, { category: 'shapes' }],
  ['StarterSetup', StarterSetup, { starter: starterById('kaleidocycle') }],
  ['StarterSetup (on a Project)', StarterSetup, { starter: starterById('warpedSquare'), project: framed }],
  ['StarterGallery (Earrings)', StarterGallery, { category: 'earrings' }],
  ['StarterGallery (Rings)', StarterGallery, { category: 'rings' }],
  ['StarterGallery (Bands)', StarterGallery, { category: 'bands' }],
  ['StarterSetup (V fringe)', StarterSetup, { starter: starterById('vFringe') }],
  ['StarterSetup (Looped fringe)', StarterSetup, { starter: starterById('loopedFringe') }],
  ['StarterSetup (Diamond top)', StarterSetup, { starter: starterById('diamondTop') }],
  ['StarterSetup (Slanted fringe)', StarterSetup, { starter: starterById('slantedFringe') }],
  ['StarterSetup (Arrowhead top)', StarterSetup, { starter: starterById('arrowheadTop') }],
  ['StarterSetup (Long diamond)', StarterSetup, { starter: starterById('longDiamond') }],
  ['StarterSetup (Ring)', StarterSetup, { starter: starterById('ringDiamonds'), project: framed }],
  ['StarterSetup (Band)', StarterSetup, { starter: starterById('bandPlaid') }],
  ['BeadColorList', BeadColorList, { colors: beadColors('ready') }],
  ['BeadColorList failed', BeadColorList, { colors: beadColors('failed') }],
  ['Convert image page (no picture)', ConvertPageHost, wizardProps(false)],
  ['PictureDropOverlay', PictureDragged, {}],
  ['ImportDropOverlay', FileDragged, {}],
  [
    'Convert image page (Leave a color out)',
    ConvertPageHost,
    wizardProps(true),
    async (root) => {
      await goToStep(root, 'colorByColor')
      press(root, 'convert-tool-make-empty')
    },
  ],
  [
    'Convert image page (a part cropped)',
    ConvertPageHost,
    wizardProps(true),
    async (root) => {
      await pictureSet(root)
      // On the Crop step, the bottom-right handle stepped in as its keys do: the line, the handles and Keep all show.
      const corner = root.querySelector<HTMLElement>('[data-testid="convert-crop-bottomRight"]')
      for (const key of ['ArrowLeft', 'ArrowUp']) corner?.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey: true, bubbles: true }))
    },
  ],
  [
    'Convert image page (number of colors)',
    ConvertPageHost,
    wizardProps(true),
    async (root) => {
      await goToStep(root, 'colors')
      await new Promise((done) => setTimeout(done, 200))
    },
  ],
  [
    'Convert image Color by color (remapping)',
    ConvertSectionHost,
    popoverBody(ConvertColorByColorStep),
    async (root) => {
      await bodyShown(root)
      press(root, 'found-color-remap')
    },
  ],
  [
    'Convert image Grid step (at the limit)',
    ConvertPageHost,
    wizardProps(true),
    async (root) => {
      await goToStep(root, 'grid')
      // Typed far past the cap, so the reasons show under both Steppers.
      root.querySelector<HTMLElement>('[data-testid="convert-width-value"] button')?.click()
      await new Promise((done) => setTimeout(done, 20))
      const field = root.querySelector<HTMLInputElement>('[data-testid="convert-width-value"] input')!
      field.value = '9999'
      field.dispatchEvent(new Event('input', { bubbles: true }))
      field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      root.querySelector<HTMLElement>('[data-testid="convert-whole-grid"]')?.click()
      await new Promise((done) => setTimeout(done, 20))
    },
  ],
  // A Step info (ticket 1388), on its own as the page would only hide what is behind it: Grid's as it opens by itself
  // the first time, with its demo and the tick, and one from its Step info button, Close alone.
  ['Convert image Step info (Grid, by itself)', ConvertStepInfoDialog, { asked: { step: 'grid', onCanvas: false, auto: true } }],
  ['Convert image Step info (Background)', ConvertStepInfoDialog, { asked: { step: 'background', onCanvas: false, auto: false } }],
  ['Convert image Background step', ConvertSectionHost, popoverBody(ConvertBackgroundStep, true), bodyShown],
  // A Finish unticked (tickets 0901, 1356): the row names the ticked ones; then the Finish list open.
  [
    'Convert image Colors step (a Finish unticked)',
    ConvertSectionHost,
    popoverBody(ConvertColorsStep),
    async (root) => {
      await bodyShown(root)
      press(root, 'bead-choice-finish')
      await new Promise((done) => setTimeout(done, 20))
      press(root, 'bead-colors-finish')
      await new Promise((done) => setTimeout(done, 20))
      press(root, 'bead-choice-finish')
    },
  ],
  [
    'Convert image Finish list',
    ConvertSectionHost,
    popoverBody(ConvertColorsStep),
    async (root) => {
      await bodyShown(root)
      press(root, 'bead-choice-finish')
      await new Promise((done) => setTimeout(done, 20))
      press(root, 'bead-colors-finish')
    },
  ],
  [
    'Convert image Beads from list',
    ConvertSectionHost,
    popoverBody(ConvertColorsStep),
    async (root) => {
      await bodyShown(root)
      press(root, 'bead-choice-source')
    },
  ],
]

describeFits(CASES)
