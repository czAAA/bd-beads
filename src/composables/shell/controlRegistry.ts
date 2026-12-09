import { ALT_KEY, ARROWS, MOD_KEY, type Chord } from '../../domain/chord'
import type { IconName } from '../../components/ui/icons'
import { CROP_HANDLES } from '../../domain/convertSize'
import { FRAME_EDGES, frameWithEdgeStep, type FrameEdge } from '../../domain/frame'
import { PALETTE_SHORTCUTS } from '../../domain/palette'
import { hasCanvasBeads, hasProjectBeads } from '../../domain/layerBeads'
import { rowProgressOn, rowProgressStarted } from '../../domain/rowProgress'
import { fillBlanks } from '../../domain/fillBlanks'
import type { ShelfRefusal } from '../../domain/shelf'
import type { NewProjectRefusal } from '../project/useNewProjectFromSelection'
import type { Project } from '../../domain/project'
import type { Tool } from '../../domain/tool'
import type { Translations } from '../../i18n/translations'
import { frameById, frameOf, lastEditedFrameId } from '../../domain/layerRecord'
import { framesFull } from '../../domain/frameLimit'
import { framesFullReason } from '../../i18n/framesFullReason'
import { ownEdge } from '../../domain/frameOrientation'
import type { FrameRef } from '../../domain/grid'
import { frameWeave } from '../../domain/layerWeave'
import { pillTileKey, type PillTile } from '../../domain/toolPill'

/** What a control's action needs from the app shell: state read lazily, and the handlers the actions call. */
export interface ControlDeps {
  activeProject: () => Project | undefined
  /** The Frame whose sheet the control stands on (ticket 1220): its reasons are that Frame's. The first where none is
   * named. */
  frame?: () => FrameRef
  activeTool: () => Tool
  hasSelection: () => boolean
  /** The Selection holds at least one drawn bead: what Copy and Cut need. */
  selectionHasBeads: () => boolean
  /** What the enabled states read (ticket 334): history, the clipboard and the Palette's added colors. */
  canUndo: () => boolean
  canRedo: () => boolean
  hasClipboard: () => boolean
  /** The Palette color standing in a slot (ticket 398): Shift+1 is slot 1, wherever its color was moved to. */
  /** Shift+1…9, Shift+0: the key's index, 0 to 9 (ticket 529). */
  onPickColorKey: (key: number) => void
  /** A menu or popover layer is open (useOverlayLayer). */
  hasOpenLayer: () => boolean
  /** A confirmation modal or a sheet is open. */
  anyDialogOpen: () => boolean
  /** Ends Pick color from canvas; true if it was on. */
  cancelColorPick: () => boolean
  /** Leaves Mirror mode for Paint (ADR 0082); true if it was on. */
  leaveMirrorMode: () => boolean
  /** Collapses an expanded Tool group; true if one was open. */
  /** Dismisses the paste preview, else clears the Selection; true if either was there. */
  backOutOfSelect: () => boolean
  /** Back to the Canvas from an expanded Frame (ticket 1169); true if it was expanded. */
  collapseFrame: () => boolean
  onUndo: () => void
  onRedo: () => void
  onSelectTool: (tool: Tool) => void
  onSelectColor: (colorId: string) => void
  /** Clear selection (Del): empties the Selection, or opens Delete all when it holds every bead (ticket 415). */
  onClearSelection: () => void
  /** Cut (Ctrl+X), Fill and Frame from the Selection (ticket 415). */
  onCut: () => void
  /** Add to Shelf (spec 1284), and why it would take nothing of the Selection. */
  onAddToShelf: () => void
  shelfRefusal: () => { reason: ShelfRefusal; technique?: string } | undefined
  /** New Project from selection (ticket 1316), and why it would take nothing of the Selection. */
  onNewProjectFromSelection: () => void
  newProjectRefusal: () => NewProjectRefusal | undefined
  /** The Paste tool and the Selection bar's Paste button (ticket 447): enter paste mode under Select, stamping
   * nothing. */
  onPasteMode: () => void
  /** The Mirror tile and its key (ADR 0082): enters Mirror mode, or leaves it as Escape does. */
  onMirrorTile: () => void
  onFillSelection: () => void
  onFrameFromSelection: () => void
  onToggleRulers: () => void
  /** The strip's Reference image button and `I` (ticket 0790): shows or hides the reference image. */
  onToggleReferenceImage: () => void
  /** The strip's and the Radial toolbox's Shelf button (ticket 1293): the Projects library at the Shelf. */
  onOpenShelf: () => void
  /** The edit pencil: shows or hides the Frame's handles (tickets 417, 510). */
  onEditFrame: () => void
  /** 7 and Ctrl/⌘+A: selects the rectangle round every bead and switches to Select (ticket 414). */
  onSelectAll: () => void
  onCopy: () => void
  pasteAtPointer: (event: KeyboardEvent) => void
  onRotate: () => void
  /** The Selection reaches into finished rows, so Rotate is held back (ticket 0647). */
  selectionInFinishedRows: () => boolean
  /** The Selection is on the Frame, which mirrors whole, so the Selection bar's Mirror is held back (ADR 0082). */
  selectionOnFrame: () => boolean
  /** The Selection can be exported (ticket 1210): not one on a Custom frame, which the Selection bar's Export holds back. */
  selectionExportable: () => boolean
  /** Whether Remove row/column applies right now: a whole row or column of the Frame or a Piece area is selected. */
  canRemoveSelectedLine: () => boolean
  onRemoveSelectedLine: () => void
  /** Whether a color is chosen to paint with: Fill needs one. */
  hasPaintColor: () => boolean
  onMoveRow: (delta: number) => void
  /** Asks, then takes Row progress back to the first row (ticket 455). */
  onResetProgress: () => void
  /** Whether Menu shows Keyboard shortcuts, and `?`: opens Menu on them, or closes it from there (ticket 1159). */
  shortcutsHelpOpen: () => boolean
  toggleShortcutsHelp: () => void
  /** Ctrl/⌘ + plus, minus and 0: Canvas zoom in, out and Fit (ticket 316). */
  onZoomIn: () => void
  onZoomOut: () => void
  onFit: () => void
  /** Save and Save as (ADR 0090, ticket 0796): the Project file action the Project panel and the save ring also run. */
  onSaveProjectFile: () => void
  onSaveProjectFileAs: () => void
}

/** Every group of Keyboard shortcuts; `handle` is the keys on a focused handle (ShortcutsHelp card). */
export type ControlGroup = 'tools' | 'colors' | 'edit' | 'canvas' | 'handle' | 'rowProgress'

/** The groups Keyboard shortcuts lists, in order (ShortcutsHelp card). */
export const CONTROL_GROUPS: readonly ControlGroup[] = ['tools', 'colors', 'edit', 'canvas', 'handle', 'rowProgress']

/** One row of Keyboard shortcuts: a name and one chord, its parts as `keyParts` takes them (ShortcutsHelp card). */
export interface HelpRow {
  name: (t: Translations) => string
  keys: readonly string[]
}

/** Whether the action's key runs while a menu or dialog is open: not at all, regardless, or claimed from the browser
 * but not run. */
type ModalRule = 'block' | 'ignore' | 'claim'

/** An action that can be disabled says why (ADR 0035): both are given, or neither. */
type Disableable =
  | { enabled?: undefined; disabledBody?: undefined }
  | { enabled: (deps: ControlDeps) => boolean; disabledBody: (t: Translations, deps: ControlDeps) => string }

export type ControlAction = Disableable & {
  id: string
  icon?: IconName
  name: (t: Translations) => string
  body?: (t: Translations) => string
  /** The body on a touch device, where `body` would speak of hovering or clicking (ticket 0845). */
  touchBody?: (t: Translations) => string
  group: ControlGroup
  chords: readonly Chord[]
  /** A key the action shows without owning it (Done, Cancel and Clear selection show Back out's `Esc`). */
  shownKey?: string
  /** Keyboard shortcuts' rows when not one row of `name` and the first chord: the Palette's three, the two Pastes
   * named apart (ticket 0993), none for `?` itself (ticket 1159). A row with no `keys` shows the first chord. */
  help?: readonly (Omit<HelpRow, 'keys'> & { keys?: HelpRow['keys'] })[]
  /** Runs from a key press: the key is claimed from the browser first when `preventDefault`. Absent where there is
   * no key: the control's own surface runs it. */
  run?: (deps: ControlDeps, event: KeyboardEvent) => void
  preventDefault?: boolean
  allowWhileTyping?: boolean
  modals?: ModalRule
  /** Only with a Project open (the key is left to the browser otherwise). */
  needsProject?: boolean
  /** Enter gives way to a focused Progress bar button, which it presses natively. */
  givesWayToFocusedButton?: boolean
  /** A held key acts once: its repeats do nothing, on a focused Progress bar button too (Row done, ticket 0835). */
  actsOnce?: boolean
}

/** A tile's key chord: its place in the pill (ADR 0084). */
const tileChord = (tile: PillTile): Chord => ({ key: pillTileKey(tile), label: pillTileKey(tile) })

const selectTool = (id: Tool, icon: IconName, name: (t: Translations) => string, group: ControlGroup = 'tools', body?: ControlAction['body']): ControlAction => ({
  id: `tool-${id}`,
  icon,
  name,
  body,
  group,
  chords: [tileChord(id)],
  run: (deps) => deps.onSelectTool(id),
})


/** The Frame a control acts on: its sheet's own, else the Last edited Frame (ticket 1222), as the Progress bar and the
 * keys are of. */
const frameOfDeps = (deps: ControlDeps, project: Project): FrameRef => deps.frame?.() ?? lastEditedFrameId(project)
const frameLocked = (deps: ControlDeps) => {
  const project = deps.activeProject()
  return project !== undefined && rowProgressStarted(project, frameOfDeps(deps, project))
}
/** Whether the open Project has Row progress on (it has a Frame), so Enter moves the row (ticket 434). */
const rowProgressIsOn = (deps: ControlDeps) => {
  const project = deps.activeProject()
  return project !== undefined && rowProgressOn(project, frameOfDeps(deps, project))
}
const hasFrame = (deps: ControlDeps) => frameOf(deps.activeProject()) !== undefined
/** What makes a Frame adds one, so another Frame's rows marked done hold nothing; only the most Frames a Project holds
 * disables it, saying so (spec 1214, ticket 1222). */
const addsFrame: Disableable = {
  enabled: (deps: ControlDeps) => !framesFull(deps.activeProject()),
  disabledBody: (t: Translations) => framesFullReason(t),
}
const hasBeads = (deps: ControlDeps) => {
  const project = deps.activeProject()
  return project !== undefined && hasProjectBeads(project)
}
/** Whether the Rulers toggle has anything to switch: a bead on the Canvas, whether or not a Frame is set, as the
 * Frame's own rulers are always on (tickets 0921, 1012). */
const hasRuled = (deps: ControlDeps) => {
  const project = deps.activeProject()
  return project !== undefined && hasCanvasBeads(project)
}
/** When Fit to drawing can frame the beads, and why not: its own and the Progress bar's way to a picture (ticket 0847). */
const fitsDrawing: Disableable = {
  enabled: (deps: ControlDeps) => addsFrame.enabled!(deps) && hasBeads(deps),
  disabledBody: (t: Translations, deps: ControlDeps) => (addsFrame.enabled!(deps) ? t.tooltips.noBeadsToFit : addsFrame.disabledBody!(t, deps)),
}

/** One of the Frame panel's steppers (tickets 417, 473): an edge a bead out or in, named for its edge. Moving in stops
 * at four beads. */
const frameEdgeAction = (edge: FrameEdge, direction: 'out' | 'in'): ControlAction => ({
  id: `frame-edge-${edge}-${direction}`,
  name: (t) => t.frame[direction === 'out' ? 'edgeOut' : 'edgeIn'][edge],
  body: (t) => (direction === 'out' ? t.tooltips.frameEdgeOut : t.tooltips.frameEdgeIn),
  enabled: (deps) => {
    const project = deps.activeProject()
    const ref = project && frameOfDeps(deps, project)
    const held = ref ? frameById(project, ref) : undefined
    if (!project || !ref || !held || frameLocked(deps)) return false
    return direction === 'out' || frameWithEdgeStep(frameWeave(project, ref), held, ownEdge(held, edge), -1) !== held
  },
  disabledBody: (t, deps) => (frameLocked(deps) ? t.tooltips.frameSizeLocked : t.tooltips.frameEdgeInDisabled),
  group: 'canvas',
  chords: [],
})

/** A control with no key, so it only lists its Tooltip copy (ticket 334); its surface runs it. */
const unkeyed = (id: string, name: ControlAction['name'], group: ControlGroup, rest: Partial<Disableable> & { body?: ControlAction['body']; icon?: IconName; shownKey?: string } = {}): ControlAction =>
  ({ id, name, group, chords: [], ...rest }) as ControlAction

// The control registry (ADR 0035, ticket 329): every action with a key, defined once; the shortcut table and the
// shortcuts dialog (in this order) are built from it. A test fails if two actions share a key.
export const CONTROLS: readonly ControlAction[] = [
  // The pill's tools 1 to 8 in the pill's order, then the tools group's other keys (ticket 0993).
  selectTool('paint', 'paint', (t) => t.tools.paintLabel, 'tools', (t) => t.tooltips.paint),
  selectTool('fill', 'fill', (t) => t.tools.fillLabel, 'tools', (t) => t.tooltips.fill),
  selectTool('select', 'select', (t) => t.tools.selectLabel, 'tools', (t) => t.tooltips.select),
  selectTool('erase', 'erase', (t) => t.tools.eraseLabel, 'tools', (t) => t.tooltips.erase),
  selectTool('hand', 'hand', (t) => t.tools.handLabel, 'tools', (t) => t.tooltips.hand),
  selectTool('piece', 'piece', (t) => t.tools.pieceLabel, 'tools', (t) => t.tooltips.piece),
  {
    id: 'mirror',
    icon: 'mirror',
    name: (t) => t.mirror.title,
    body: (t) => t.tooltips.mirror,
    group: 'tools',
    chords: [tileChord('mirror')],
    needsProject: true,
    run: (deps) => deps.onMirrorTile(),
  },
  {
    id: 'tool-paste',
    icon: 'paste',
    name: (t) => t.tools.pasteLabel,
    body: (t) => t.tooltips.pasteTool,
    touchBody: (t) => t.tooltips.pasteToolTouch,
    group: 'tools',
    help: [{ name: (t) => t.shortcutsHelp.pasteTool }],
    chords: [tileChord('paste')],
    run: (deps) => deps.onPasteMode(),
  },
  {
    id: 'select-all',
    icon: 'select-all',
    name: (t) => t.tools.selectAllLabel,
    body: (t) => t.tooltips.selectAll,
    group: 'tools',
    chords: [{ key: 'a', mod: true, label: 'A' }],
    preventDefault: true,
    needsProject: true,
    run: (deps) => deps.onSelectAll(),
  },
  {
    id: 'back-out',
    icon: 'close',
    name: (t) => t.shortcutsHelp.backOut,
    group: 'tools',
    chords: [{ key: 'Escape', shift: 'any', label: 'Esc' }],
    allowWhileTyping: true,
    run: (deps) => {
      // Picking a color from the canvas (ticket 398), then Mirror mode (falling to Paint, ADR 0082), is what Escape ends first.
      if (deps.cancelColorPick()) return
      if (deps.leaveMirrorMode()) return
      // Then the paste preview, the Selection.
      if (deps.backOutOfSelect()) return
      // Then an expanded Frame goes back to the Canvas (ticket 1169).
      if (deps.collapseFrame()) return
      // Ticket 214: with nothing left to dismiss, Escape falls through to Paint.
      if (deps.activeTool() !== 'paint') deps.onSelectTool('paint')
    },
  },
  {
    id: 'edit-frame',
    icon: 'pencil',
    name: (t) => t.frame.editFrame,
    body: (t) => t.tooltips.editFrame,
    // A Frame with a row done holds still: the pencil stays, saying why (ticket 0975).
    enabled: (deps) => hasFrame(deps) && !frameLocked(deps),
    disabledBody: (t, deps) => (hasFrame(deps) ? t.tooltips.frameSizeLocked : t.tooltips.setFrameFirst),
    group: 'canvas',
    chords: [],
    needsProject: true,
    run: (deps) => deps.onEditFrame(),
  },
  ...FRAME_EDGES.flatMap((edge) => [frameEdgeAction(edge, 'out'), frameEdgeAction(edge, 'in')]),
  {
    id: 'rulers',
    icon: 'ruler',
    name: (t) => t.canvas.rulersLabel,
    body: (t) => t.tooltips.rulers,
    group: 'canvas',
    chords: [{ key: 'r', label: 'R' }],
    // Held, R too, while the Canvas is empty: there is nothing to number yet (ticket 0921, CanvasStrip card).
    enabled: hasRuled,
    disabledBody: (t: Translations) => t.tooltips.noBeadsToNumber,
    run: (deps) => {
      if (hasRuled(deps)) deps.onToggleRulers()
    },
  },
  {
    // The Reference image (ticket 0790): with no picture its button opens the file picker; the key only shows and hides.
    id: 'reference-image',
    icon: 'reference-image',
    name: (t) => t.referenceImage.name,
    // With a picture the strip button's Tooltip says Show or Hide instead (CanvasStrip).
    body: (t) => t.referenceImage.addTooltip,
    group: 'canvas',
    chords: [{ key: 'i', label: 'I' }],
    needsProject: true,
    run: (deps) => deps.onToggleReferenceImage(),
  },
  {
    id: 'shelf',
    icon: 'shelf',
    name: (t) => t.projects.shelfSection,
    group: 'canvas',
    chords: [],
    needsProject: true,
    run: (deps) => deps.onOpenShelf(),
  },
  {
    id: 'zoom-in',
    icon: 'zoom-in',
    name: (t) => t.canvas.zoomInLabel,
    group: 'canvas',
    chords: [{ key: ['+', '='], mod: true, shift: 'any', label: '+' }],
    preventDefault: true,
    allowWhileTyping: true,
    modals: 'claim',
    run: (deps) => deps.onZoomIn(),
  },
  {
    id: 'zoom-out',
    icon: 'zoom-out',
    name: (t) => t.canvas.zoomOutLabel,
    group: 'canvas',
    chords: [{ key: ['-', '_'], mod: true, shift: 'any', label: '−' }],
    preventDefault: true,
    allowWhileTyping: true,
    modals: 'claim',
    run: (deps) => deps.onZoomOut(),
  },
  {
    id: 'zoom-fit',
    icon: 'fit',
    name: (t) => t.canvas.zoomResetLabel,
    body: (t) => t.tooltips.zoomFit,
    group: 'canvas',
    chords: [{ key: '0', mod: true, shift: 'any', label: '0' }],
    preventDefault: true,
    allowWhileTyping: true,
    modals: 'claim',
    run: (deps) => deps.onFit(),
  },
  {
    id: 'shortcuts-help',
    icon: 'keyboard',
    name: (t) => t.shortcutsHelp.title,
    group: 'canvas',
    chords: [{ key: '?', shift: 'any', label: '?' }],
    // Its key is the Subpanel header's chip and the Help row's value, not a row (ShortcutsHelp card).
    help: [],
    // Runs over its own Menu to close it; over anything else it waits.
    modals: 'ignore',
    run: (deps) => {
      if (deps.shortcutsHelpOpen() || (!deps.hasOpenLayer() && !deps.anyDialogOpen())) deps.toggleShortcutsHelp()
    },
  },
  {
    id: 'palette-color',
    name: (t) => t.palette.colorLabel,
    group: 'colors',
    chords: PALETTE_SHORTCUTS.map(({ code, keyLabel }) => ({ code, shift: true, label: keyLabel })),
    // Shift+1…3 the recent colors, then the Palette's first seven slots (tickets 529, 0865).
    help: [
      { name: (t) => t.shortcutsHelp.recentColor, keys: ['Shift', '1…3'] },
      { name: (t) => t.shortcutsHelp.paletteColors, keys: ['Shift', '4…9'] },
      { name: (t) => t.shortcutsHelp.paletteColorSeven, keys: ['Shift', '0'] },
    ],
    run: (deps, event) => deps.onPickColorKey(PALETTE_SHORTCUTS.findIndex((s) => s.code === event.code)),
  },
  {
    id: 'undo',
    icon: 'undo',
    name: (t) => t.palette.undoButton,
    enabled: (deps) => deps.canUndo(),
    disabledBody: (t) => t.tooltips.nothingToUndo,
    group: 'edit',
    chords: [{ key: 'z', mod: true, label: 'Z' }],
    preventDefault: true,
    modals: 'ignore',
    run: (deps) => deps.onUndo(),
  },
  {
    id: 'redo',
    icon: 'redo',
    name: (t) => t.palette.redoButton,
    enabled: (deps) => deps.canRedo(),
    disabledBody: (t) => t.tooltips.nothingToRedo,
    group: 'edit',
    // Ctrl+Y is the older Windows convention; Keyboard shortcuts lists the first chord only (ShortcutsHelp card).
    chords: [
      { key: 'z', mod: true, shift: true, label: 'Z' },
      { key: 'y', ctrl: true, label: 'Y' },
    ],
    preventDefault: true,
    modals: 'ignore',
    run: (deps) => deps.onRedo(),
  },
  {
    id: 'copy',
    icon: 'copy',
    name: (t) => t.tools.copyButton,
    enabled: (deps) => deps.hasSelection() && deps.selectionHasBeads(),
    disabledBody: (t, deps) => (deps.hasSelection() ? t.tooltips.copyNoBeads : t.tooltips.copyDisabled),
    group: 'edit',
    chords: [{ key: 'c', mod: true, label: 'C' }],
    preventDefault: true,
    run: (deps) => deps.onCopy(),
  },
  {
    id: 'cut',
    icon: 'cut',
    name: (t) => t.tools.cutButton,
    enabled: (deps) => deps.hasSelection() && deps.selectionHasBeads(),
    disabledBody: (t, deps) => (deps.hasSelection() ? t.tooltips.cutNoBeads : t.tooltips.copyDisabled),
    group: 'edit',
    chords: [{ key: 'x', mod: true, label: 'X' }],
    preventDefault: true,
    run: (deps) => deps.onCut(),
  },
  {
    id: 'add-to-shelf',
    icon: 'add-to-shelf',
    name: (t) => t.projects.addToShelf,
    enabled: (deps) => deps.hasSelection() && !deps.shelfRefusal(),
    disabledBody: (t, deps) => {
      if (!deps.hasSelection()) return t.tooltips.copyDisabled
      const refusal = deps.shelfRefusal()
      if (refusal?.reason === 'full') return fillBlanks(t.projects.addToShelfFull, { technique: refusal.technique ?? '' })
      return refusal?.reason === 'too-big' ? t.projects.addToShelfTooBig : t.projects.addToShelfNoBeads
    },
    group: 'edit',
    chords: [{ key: 'a', shift: true, label: 'A' }],
    preventDefault: true,
    run: (deps) => {
      if (deps.hasSelection() && !deps.shelfRefusal()) deps.onAddToShelf()
    },
  },
  {
    id: 'new-project-from-selection',
    icon: 'plus',
    name: (t) => t.projects.newProjectFromSelection,
    body: (t) => t.projects.newProjectFromSelectionBody,
    enabled: (deps) => deps.hasSelection() && !deps.newProjectRefusal(),
    disabledBody: (t, deps) => {
      if (!deps.hasSelection()) return t.tooltips.copyDisabled
      return deps.newProjectRefusal() === 'too-big' ? t.projects.newProjectFromSelectionTooBig : t.projects.newProjectFromSelectionNoBeads
    },
    group: 'edit',
    chords: [],
    run: (deps) => {
      if (deps.hasSelection() && !deps.newProjectRefusal()) deps.onNewProjectFromSelection()
    },
  },
  {
    id: 'paste',
    icon: 'paste',
    name: (t) => t.tools.pasteLabel,
    enabled: (deps) => deps.hasClipboard(),
    disabledBody: (t) => t.tooltips.pasteDisabled,
    group: 'edit',
    help: [{ name: (t) => t.shortcutsHelp.pasteClipboard }],
    chords: [{ key: 'v', mod: true, label: 'V' }],
    run: (deps, event) => deps.pasteAtPointer(event),
  },
  {
    id: 'empty-selection',
    icon: 'delete',
    name: (t) => t.contextBar.clearButton,
    group: 'edit',
    // Backspace too: it is the key a Mac keyboard labels delete.
    chords: [{ key: ['Delete', 'Backspace'], label: 'Del' }],
    run: (deps) => {
      if (deps.hasSelection()) deps.onClearSelection()
    },
  },
  {
    id: 'remove-line',
    icon: 'remove-line',
    name: (t) => t.tools.removeLineButton,
    body: (t) => t.tooltips.removeLine,
    enabled: (deps) => deps.canRemoveSelectedLine(),
    disabledBody: (t) => t.tooltips.removeLineDisabled,
    group: 'edit',
    chords: [{ key: ['Delete', 'Backspace'], shift: true, label: 'Del' }],
    run: (deps) => {
      if (deps.canRemoveSelectedLine()) deps.onRemoveSelectedLine()
    },
  },
  {
    id: 'rotate',
    icon: 'rotate',
    name: (t) => t.palette.rotateButton,
    body: (t) => t.tooltips.rotate,
    enabled: (deps) => deps.hasSelection() && !deps.selectionInFinishedRows(),
    disabledBody: (t, deps) => (deps.hasSelection() ? t.tooltips.rotateInFinishedRows : t.tooltips.copyDisabled),
    group: 'edit',
    chords: [{ key: 'r', shift: true, label: 'R' }],
    run: (deps) => deps.onRotate(),
  },
  // Save and Save as (ADR 0090, ticket 0796): never the browser's Save page; they run from a field and under a panel or
  // dialog too (the Project panel holds the Save row), and do nothing with no Project open.
  {
    id: 'save-project-file',
    icon: 'save',
    name: (t) => t.panels.project.saveFile,
    group: 'edit',
    chords: [{ key: 's', mod: true, label: 'S' }],
    preventDefault: true,
    allowWhileTyping: true,
    modals: 'ignore',
    run: (deps) => {
      if (deps.activeProject()) deps.onSaveProjectFile()
    },
  },
  {
    id: 'save-project-file-as',
    icon: 'export',
    name: (t) => t.panels.project.saveFileAs,
    group: 'edit',
    chords: [{ key: 's', mod: true, shift: true, label: 'S' }],
    preventDefault: true,
    allowWhileTyping: true,
    modals: 'ignore',
    run: (deps) => {
      if (deps.activeProject()) deps.onSaveProjectFileAs()
    },
  },
  unkeyed('fill-selection', (t) => t.tools.fillLabel, 'edit', {
    icon: 'fill-selection',
    body: (t) => t.tooltips.fillSelection,
    enabled: (deps: ControlDeps) => deps.hasPaintColor(),
    disabledBody: (t: Translations) => t.tooltips.fillNeedsColor,
  }),
  unkeyed('frame-from-selection', (t) => t.frame.title, 'canvas', { icon: 'frame', body: (t) => t.tooltips.frameFromSelection, ...addsFrame }),
  // The Selection bar's Mirror (ADR 0082): the Selection's rectangle becomes the Mirror's Area; no key.
  unkeyed('mirror-selection', (t) => t.mirror.title, 'edit', {
    icon: 'mirror',
    body: (t) => t.mirror.insideArea,
    enabled: (deps: ControlDeps) => !deps.selectionOnFrame(),
    disabledBody: (t: Translations) => t.mirror.frameMirrorsWhole,
  }),
  // The Selection bar's Export (ticket 1210): the Export panel for the Selection alone; no key.
  unkeyed('export-selection', (t) => t.panels.project.exportHeading, 'edit', {
    icon: 'export',
    body: (t) => t.tooltips.exportSelection,
    enabled: (deps: ControlDeps) => deps.selectionExportable(),
    disabledBody: (t: Translations) => t.tooltips.exportSelectionCustom,
  }),
  {
    id: 'row-highlight',
    icon: 'row-highlight',
    name: (t) => t.rowProgress.highlightButton,
    body: (t) => t.tooltips.rowHighlight,
    group: 'rowProgress',
    chords: [],
  },
  {
    id: 'row-done',
    name: (t) => t.rowProgress.nextButton,
    group: 'rowProgress',
    // Not Space (ticket 0835): Space + drag pans, and a pan must never mark rows done.
    chords: [{ key: 'Enter', label: 'Enter' }],
    givesWayToFocusedButton: true,
    actsOnce: true,
    run: (deps) => {
      if (rowProgressIsOn(deps)) deps.onMoveRow(1)
    },
  },
  {
    id: 'row-not-done',
    name: (t) => t.rowProgress.previousButton,
    group: 'rowProgress',
    chords: [{ key: 'Enter', shift: true, label: 'Enter' }],
    givesWayToFocusedButton: true,
    actsOnce: true,
    run: (deps) => {
      if (rowProgressIsOn(deps)) deps.onMoveRow(-1)
    },
  },
  unkeyed('remove-frame', (t) => t.frame.removeFrame, 'canvas', {
    icon: 'delete',
    body: (t) => t.tooltips.removeFrame,
    // Allowed once a pass is done too: it asks first, and clears the passes with the Frame (ticket 426).
    enabled: hasFrame,
    disabledBody: (t: Translations) => t.tooltips.noFrameToRemove,
  }),
  unkeyed('add-frame-from-starter', (t) => t.frame.addFromStarter, 'canvas', { icon: 'plus', body: (t) => t.tooltips.frameFromStarter, ...addsFrame }),
  // The margin's Expand the Frame (ticket 1169, MarginSheet card); its name and Tooltip say Back to the Canvas while expanded.
  unkeyed('expand-frame', (t) => t.frame.expandFrame, 'canvas', { icon: 'expand-frame' }),
  // The margin's Mirror the whole Frame (ADR 0082, MarginSheet card); its Tooltip says Mirror off while it is on.
  unkeyed('mirror-frame', (t) => t.mirror.wholeFrame, 'canvas', { icon: 'mirror' }),
  unkeyed('rotate-frame', (t) => t.frame.rotateFrameLabel, 'canvas', {
    icon: 'rotate',
    body: (t) => t.tooltips.rotateFrame,
    enabled: hasFrame,
    disabledBody: (t: Translations) => t.tooltips.setFrameFirst,
  }),
  // A view setting: allowed after a Row progress pass is done, so only an empty Canvas disables it (ticket 471).
  unkeyed('rotate-canvas', (t) => t.canvas.rotateCanvasLabel, 'canvas', {
    icon: 'rotate-canvas',
    body: (t) => t.tooltips.rotateCanvas,
    enabled: hasBeads,
    disabledBody: (t: Translations) => t.tooltips.noBeadsToRotate,
  }),
  unkeyed('move-frame', (t) => t.frame.moveHandle, 'canvas', { body: (t) => t.tooltips.moveFrame }),
  // The area bars' move grips (ContextBar card, Area sheet, ticket 0808): a drag moves the area, arrows a bead.
  unkeyed('move-selection', (t) => t.contextBar.moveSelection, 'canvas', { body: (t) => t.contextBar.moveSelectionBody }),
  // The same grip on a Piece's shape (ticket 1013): the Piece goes with its beads.
  unkeyed('move-piece', (t) => t.contextBar.movePiece, 'canvas', { body: (t) => t.contextBar.movePieceBody }),
  unkeyed('move-mirror-area', (t) => t.mirror.moveArea, 'canvas', { body: (t) => t.mirror.moveAreaBody }),
  // The picture bar's Move grip (ReferenceImage card, ticket 0883): a drag moves the reference image, arrows a bead.
  unkeyed('move-reference-image', (t) => t.referenceImage.bar.move, 'canvas', { body: (t) => t.referenceImage.bar.moveBody }),
  // The margin's Add to Shelf (ticket 1342): the whole Frame as a Motif named as the Frame is.
  unkeyed('add-frame-to-shelf', (t) => t.projects.addToShelf, 'canvas', { icon: 'add-to-shelf' }),
  // The margin sheet's Margin color button (ticket 0657, MarginSheet card): opens the margin color's picker under it.
  unkeyed('margin-color', (t) => t.frame.margin.colorLabel, 'canvas', { icon: 'palette' }),
  unkeyed('fold-title-block', (t) => t.frame.margin.foldTitleBlock, 'canvas', { icon: 'chevron-down' }),
  // Its button takes a chevron-up of its own (MarginSheet card).
  unkeyed('show-title-block', (t) => t.frame.margin.showTitleBlock, 'canvas'),
  unkeyed('reset-progress', (t) => t.rowProgress.resetButton, 'rowProgress', {
    icon: 'reset',
    body: (t) => t.tooltips.resetProgress,
    enabled: (deps: ControlDeps) => {
      const project = deps.activeProject()
      return !!project && rowProgressStarted(project, frameOfDeps(deps, project))
    },
    disabledBody: (t: Translations) => t.tooltips.noProgressToReset,
  }),
  unkeyed('fit-to-drawing', (t) => t.frame.fitToDrawing, 'canvas', {
    body: (t) => t.tooltips.fitToDrawing,
    ...fitsDrawing,
  }),
  unkeyed('clear', (t) => t.deleteAll.button, 'edit', { icon: 'delete', body: (t) => t.tooltips.clear }),
  unkeyed('custom-color', (t) => t.palette.customColorLabel, 'colors', { body: (t) => t.tooltips.customColor }),
  unkeyed('pick-color', (t) => t.palette.pickFromCanvasLabel, 'colors', {
    icon: 'eyedropper',
    body: (t) => t.tooltips.pickFromCanvas,
    shownKey: 'Esc',
  }),
  unkeyed('strip-project', (t) => t.header.projectPanelLabel, 'edit', {
    icon: 'pattern',
    body: (t) => t.tooltips.list([t.form.techniqueLabel, t.panels.project.exportHeading, t.panels.project.saveFile]),
  }),
  unkeyed('strip-menu', (t) => t.header.menuButton, 'edit', {
    icon: 'menu',
    body: (t) => t.tooltips.list([t.projects.newProjectButton, t.convertImage.fileLabel, t.projects.heading, t.theme.groupLabel]),
  }),
  unkeyed('strip-export', (t) => t.panels.project.exportHeading, 'edit', { icon: 'export' }),
  unkeyed('strip-coffee', (t) => t.panels.menu.coffee, 'edit', { icon: 'coffee' }),
  unkeyed('pen-mode', (t) => t.inputMode.penLabel, 'canvas', { icon: 'pen-mode', body: (t) => t.inputMode.penHint }),
  unkeyed('mouse-mode', (t) => t.inputMode.mouseLabel, 'canvas', { icon: 'pen-mode-off', body: (t) => t.inputMode.mouseHint }),
  unkeyed('saved-projects', (t) => t.projects.heading, 'edit', { icon: 'library' }),
  unkeyed('close', (t) => t.a11y.closeMessage, 'edit', { icon: 'close' }),
  unkeyed('edit-palette', (t) => t.palette.editPalette, 'colors', { icon: 'pencil' }),
  unkeyed('done-editing-palette', (t) => t.palette.doneEditingPalette, 'colors', { icon: 'check' }),
  unkeyed('palette-letters', (t) => t.frame.lettersLabel, 'colors', { body: (t) => t.palette.lettersLine }),
  unkeyed('pill-colors', (t) => t.toolbox.groups.colors, 'colors', { body: (t) => t.tooltips.colors }),
  unkeyed('new-project', (t) => t.projects.newProjectButton, 'edit', { body: (t) => t.tooltips.newProject }),
  unkeyed('import-file', (t) => t.transfer.importLabel, 'edit', { body: (t) => t.tooltips.importFile }),
  unkeyed('change-maker-name', (t) => t.saveBox.changeName, 'edit', { body: (t) => t.tooltips.changeName }),
  unkeyed('rename-project', (t) => t.panels.project.renameAction, 'edit', { icon: 'pencil', body: (t) => t.panels.project.tooltipRename }),
  unkeyed('duplicate-project', (t) => t.projects.duplicate, 'edit', { icon: 'copy' }),
  unkeyed('select-projects', (t) => t.projects.select, 'edit', { icon: 'check' }),
  // Select mode's bar on the library page (ticket 1320): the chosen Projects in one file, to Recently deleted, or done.
  unkeyed('save-chosen-projects', (t) => t.projects.saveAsFile, 'edit', { icon: 'export' }),
  unkeyed('delete-chosen-projects', (t) => t.projects.selectDelete, 'edit', { icon: 'delete' }),
  unkeyed('select-done', (t) => t.projects.selectDone, 'edit', { icon: 'check' }),
  unkeyed('delete-project', (t) => t.panels.project.deleteThis, 'edit', { icon: 'delete', body: (t) => t.panels.project.tooltipDelete }),
  unkeyed('delete-all-projects', (t) => t.panels.menu.deleteAll, 'edit', { icon: 'delete', body: (t) => t.panels.menu.tooltipDeleteAll }),
  unkeyed('clear-project', (t) => t.panels.project.clear, 'edit', { icon: 'erase', body: (t) => t.panels.project.tooltipClear }),
  unkeyed('export-all', (t) => t.transfer.exportLibraryButton, 'edit', { icon: 'export' }),
  unkeyed('export-png', (t) => t.panels.project.exportPng, 'edit', { icon: 'image' }),
  unkeyed('export-pdf', (t) => t.panels.project.exportPdf, 'edit', { icon: 'pdf' }),
  unkeyed('tools-position', (t) => t.toolPill.position, 'canvas'),
  unkeyed('input-mode', (t) => t.panels.menu.input, 'canvas', { icon: 'pen-mode' }),
  unkeyed('convert-image', (t) => t.convertImage.fileLabel, 'edit', { body: (t) => t.tooltips.convertImage }),
  // The Convert image wizard's own controls (ticket 0650): its zoom is the Canvas's, its Close the shared one.
  // Its floating bar (ticket 0896): Background, Leave a color out and Compare; Undo and Redo stand in Background's popover.
  unkeyed('make-empty', (t) => t.convertImage.wizard.makeEmpty, 'edit', { icon: 'eyedropper', body: (t) => t.tooltips.makeEmpty }),
  // The Background tool (ticket 0787): a tap or a drag keeps or removes the patch of background under it.
  unkeyed('convert-background', (t) => t.convertImage.wizard.backgroundTool, 'edit', { icon: 'erase', body: (t) => t.tooltips.backgroundTool }),
  // Undo and Redo of the background decisions, in the Background popover; the editor's own keys are ignored in a modal.
  unkeyed('convert-undo', (t) => t.palette.undoButton, 'edit', { icon: 'undo', disabledBody: (t) => t.tooltips.nothingToUndo }),
  unkeyed('convert-redo', (t) => t.palette.redoButton, 'edit', { icon: 'redo', disabledBody: (t) => t.tooltips.nothingToRedo }),
  unkeyed('convert-compare', (t) => t.convertImage.wizard.compare, 'edit', { icon: 'contrast', body: (t) => t.tooltips.compare }),
  unkeyed('convert-crop', (t) => t.convertImage.wizard.cropButton, 'edit', { icon: 'crop', body: (t) => t.tooltips.convertCrop }),
  unkeyed('remap-color', (t) => t.convertImage.wizard.change, 'colors', { icon: 'palette', body: (t) => t.tooltips.remapColor }),
  unkeyed('empty-color', (t) => t.convertImage.wizard.empty, 'colors', { icon: 'erase', body: (t) => t.tooltips.emptyColor }),
  ...CROP_HANDLES.map((handle) => unkeyed(`crop-${handle}`, (t) => t.convertImage.wizard.crop[handle], 'edit')),
]

/** The rows Keyboard shortcuts lists that are no action here (ticket 95; ShortcutsHelp card): the Canvas's gestures,
 * and the keys a focused handle answers itself. Each follows its group's actions. */
export const GESTURE_HELP: readonly (HelpRow & { group: ControlGroup })[] = [
  { group: 'canvas', name: (t) => t.shortcutsHelp.panCanvas, keys: ['Space', 'drag'] },
  { group: 'canvas', name: (t) => t.shortcutsHelp.panAnyTool, keys: ['middle-drag'] },
  { group: 'canvas', name: (t) => t.shortcutsHelp.scrollCanvas, keys: ['wheel'] },
  { group: 'canvas', name: (t) => t.shortcutsHelp.scrollSideways, keys: ['Shift', 'wheel'] },
  { group: 'canvas', name: (t) => t.shortcutsHelp.zoomCanvas, keys: [MOD_KEY, 'wheel'] },
  { group: 'canvas', name: (t) => t.shortcutsHelp.pinchZoom, keys: ['pinch'] },
  // The Radial toolbox (tickets 1064, 1065): the ring of tools and colours a right click on the Canvas opens, or a hold
  // with a finger or the Pencil.
  { group: 'canvas', name: (t) => t.shortcutsHelp.toolsAtPointer, keys: ['right-click'] },
  { group: 'canvas', name: (t) => t.shortcutsHelp.toolsAtTouch, keys: ['hold'] },
  { group: 'handle', name: (t) => t.shortcutsHelp.moveArea, keys: [ARROWS] },
  { group: 'handle', name: (t) => t.shortcutsHelp.moveFrame, keys: [ARROWS] },
  { group: 'handle', name: (t) => t.shortcutsHelp.resizeFrame, keys: ['Shift', ARROWS] },
  { group: 'handle', name: (t) => t.shortcutsHelp.moveReference, keys: [ARROWS] },
  { group: 'handle', name: (t) => t.shortcutsHelp.tenAtATime, keys: ['Shift', ARROWS] },
  { group: 'handle', name: (t) => t.shortcutsHelp.movePaletteColor, keys: [ALT_KEY, '←→'] },
]

/** Whether a key press is this chord. */
export function chordMatches(chord: Chord, event: KeyboardEvent): boolean {
  const modifier = chord.mod ? event.ctrlKey || event.metaKey : chord.ctrl ? event.ctrlKey && !event.metaKey : !event.ctrlKey && !event.metaKey
  if (!modifier || event.altKey) return false
  if (chord.shift !== 'any' && event.shiftKey !== !!chord.shift) return false
  if (chord.code !== undefined) return event.code === chord.code
  const keys = typeof chord.key === 'string' ? [chord.key] : (chord.key ?? [])
  return keys.some((key) => key.toLowerCase() === event.key.toLowerCase())
}

/** What a control reads to know if its action is enabled and why not (ADR 0035); a surface that only shows controls
 * passes this, not the handlers. */
export type ControlState = Partial<Pick<ControlDeps, 'frame' | 'canUndo' | 'canRedo' | 'hasClipboard' | 'hasSelection' | 'selectionHasBeads' | 'shelfRefusal' | 'newProjectRefusal' | 'selectionInFinishedRows' | 'selectionOnFrame' | 'selectionExportable' | 'canRemoveSelectedLine' | 'hasPaintColor'>> & Pick<ControlDeps, 'activeProject'>

/** The state a surface knows, as the `deps` a shared control hands its action's `enabled` and `disabledBody`. */
export function controlDeps(state: ControlState): ControlDeps {
  return state as ControlDeps
}

/** One action by id, for a control that shows it. */
export function controlAction(id: string): ControlAction {
  const action = CONTROLS.find((control) => control.id === id)
  if (!action) throw new Error(`No control "${id}" in the registry`)
  return action
}

/** A Tool pill tile's action (ADR 0084): a tool's own, the Mirror's or Paste's. */
export function pillTileAction(tile: PillTile): ControlAction {
  return controlAction(tile === 'mirror' ? 'mirror' : `tool-${tile}`)
}
