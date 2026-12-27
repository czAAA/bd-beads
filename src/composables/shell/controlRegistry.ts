import { ALT_KEY, ARROWS, MOD_KEY, type Chord } from '../../domain/chord'
import type { IconName } from '../../components/ui/icons'
import { CROP_HANDLES } from '../../domain/convertSize'
import { edgeStep } from '../../domain/changeFrame'
import { FRAME_EDGES, type FrameEdge } from '../../domain/frame'
import { PALETTE_SHORTCUTS } from '../../domain/palette'
import { hasCanvasBeads, hasProjectBeads } from '../../domain/layerBeads'
import { rowProgressOn, rowProgressStarted } from '../../domain/rowProgress'
import { fillBlanks } from '../../domain/fillBlanks'
import type { ShelfRefusal } from '../../domain/shelf'
import type { Project } from '../../domain/project'
import type { Tool } from '../../domain/tool'
import type { Translations } from '../../i18n/translations'
import { frameOf, lastEditedFrameId, rowMarksOn } from '../../domain/layerRecord'
import { framesFull } from '../../domain/frameLimit'
import { framesFullReason } from '../../i18n/framesFullReason'
import type { FrameRef } from '../../domain/grid'
import { pillTileKey, type PillTile } from '../../domain/toolPill'

/** State is read lazily. */
export interface ControlDeps {
  activeProject: () => Project | undefined
  /** The Frame whose sheet the control stands on: its reasons are that Frame's. The first where none is named. */
  frame?: () => FrameRef
  activeTool: () => Tool
  hasSelection: () => boolean
  /** What Copy and Cut need. */
  selectionHasBeads: () => boolean
  canUndo: () => boolean
  canRedo: () => boolean
  hasClipboard: () => boolean
  /** Shift+1…9, Shift+0: the key's index, 0 to 9. */
  onPickColorKey: (key: number) => void
  hasOpenLayer: () => boolean
  anyDialogOpen: () => boolean
  cancelColorPick: () => boolean
  leaveMirrorMode: () => boolean
  /** Dismisses the paste preview, else clears the Selection; true if either was there. */
  backOutOfSelect: () => boolean
  collapseFrame: () => boolean
  /** Of the current row; true if it was shown. */
  clearThread: () => boolean
  onUndo: () => void
  onRedo: () => void
  onSelectTool: (tool: Tool) => void
  onSelectColor: (colorId: string) => void
  /** Empties the Selection, or opens Delete all when it holds every bead. */
  onClearSelection: () => void
  onCut: () => void
  onAddToShelf: () => void
  shelfRefusal: () => { reason: ShelfRefusal; technique?: string } | undefined
  onPasteMode: () => void
  onMirrorTile: () => void
  onFillSelection: () => void
  onFrameFromSelection: () => void
  onToggleRulers: () => void
  onToggleReferenceImage: () => void
  onOpenShelf: () => void
  onEditFrame: () => void
  onSelectAll: () => void
  onCopy: () => void
  pasteAtPointer: (event: KeyboardEvent) => void
  onRotate: () => void
  /** Rotate is held back then. */
  selectionInFinishedRows: () => boolean
  /** The Frame mirrors whole (ADR 0082), so the Selection bar's Mirror is held back. */
  selectionOnFrame: () => boolean
  selectionExportable: () => boolean
  /** A whole row or column of the Frame or a Piece area is selected. */
  canRemoveSelectedLine: () => boolean
  onRemoveSelectedLine: () => void
  hasPaintColor: () => boolean
  onMoveRow: (delta: number) => void
  onResetProgress: () => void
  shortcutsHelpOpen: () => boolean
  toggleShortcutsHelp: () => void
  onZoomIn: () => void
  onZoomOut: () => void
  onFit: () => void
  onSaveProjectFile: () => void
  onSaveProjectFileAs: () => void
}

/** `handle` is the keys on a focused handle. */
export type ControlGroup = 'tools' | 'colors' | 'edit' | 'canvas' | 'handle' | 'rowProgress'

export const CONTROL_GROUPS: readonly ControlGroup[] = ['tools', 'colors', 'edit', 'canvas', 'handle', 'rowProgress']

/** One chord, its parts as `keyParts` takes them. */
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
  /** For a touch device, where `body` would speak of hovering or clicking. */
  touchBody?: (t: Translations) => string
  group: ControlGroup
  chords: readonly Chord[]
  /** A key the action shows without owning it (Done, Cancel and Clear selection show Back out's `Esc`). */
  shownKey?: string
  /** Keyboard shortcuts' rows when not one row of `name` and the first chord. A row with no `keys` shows the first
   * chord. */
  help?: readonly (Omit<HelpRow, 'keys'> & { keys?: HelpRow['keys'] })[]
  /** The key is claimed from the browser first when `preventDefault`. Absent where there is no key: the control's
   * own surface runs it. */
  run?: (deps: ControlDeps, event: KeyboardEvent) => void
  preventDefault?: boolean
  allowWhileTyping?: boolean
  modals?: ModalRule
  /** The key is left to the browser with no Project open. */
  needsProject?: boolean
  /** Enter gives way to a focused Progress bar button, which it presses natively. */
  givesWayToFocusedButton?: boolean
  /** A held key's repeats do nothing, on a focused Progress bar button too. */
  actsOnce?: boolean
}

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


/** Its sheet's own, else the Last edited Frame, as the Progress bar and the keys are of. */
const frameOfDeps = (deps: ControlDeps, project: Project): FrameRef => deps.frame?.() ?? lastEditedFrameId(project)
const frameLocked = (deps: ControlDeps) => {
  const project = deps.activeProject()
  return project !== undefined && rowProgressStarted(project, frameOfDeps(deps, project))
}
const rowProgressIsOn = (deps: ControlDeps) => {
  const project = deps.activeProject()
  return project !== undefined && rowProgressOn(project, frameOfDeps(deps, project))
}
const hasFrame = (deps: ControlDeps) => frameOf(deps.activeProject()) !== undefined
/** Another Frame's rows marked done hold nothing back; only the most Frames a Project holds disables it. */
const addsFrame: Disableable = {
  enabled: (deps: ControlDeps) => !framesFull(deps.activeProject()),
  disabledBody: (t: Translations) => framesFullReason(t),
}
const hasBeads = (deps: ControlDeps) => {
  const project = deps.activeProject()
  return project !== undefined && hasProjectBeads(project)
}
/** Whether or not a Frame is set, as the Frame's own rulers are always on. */
const hasRuled = (deps: ControlDeps) => {
  const project = deps.activeProject()
  return project !== undefined && hasCanvasBeads(project)
}
const withRowMarksShown: Disableable = {
  enabled: (deps: ControlDeps) => {
    const project = deps.activeProject()
    return !!project && rowMarksOn(project, frameOfDeps(deps, project))
  },
  disabledBody: (t: Translations) => t.rowProgress.rowMarksHidden,
}
const fitsDrawing: Disableable = {
  enabled: (deps: ControlDeps) => addsFrame.enabled!(deps) && hasBeads(deps),
  disabledBody: (t: Translations, deps: ControlDeps) => (addsFrame.enabled!(deps) ? t.tooltips.noBeadsToFit : addsFrame.disabledBody!(t, deps)),
}

const frameEdgeAction = (edge: FrameEdge, direction: 'out' | 'in'): ControlAction => ({
  id: `frame-edge-${edge}-${direction}`,
  name: (t) => t.frame[direction === 'out' ? 'edgeOut' : 'edgeIn'][edge],
  body: (t) => (direction === 'out' ? t.tooltips.frameEdgeOut : t.tooltips.frameEdgeIn),
  enabled: (deps) => {
    const project = deps.activeProject()
    const ref = project && frameOfDeps(deps, project)
    return !!ref && !frameLocked(deps) && !!edgeStep(project, ref, edge, direction === 'out' ? 1 : -1)
  },
  disabledBody: (t, deps) => (frameLocked(deps) ? t.tooltips.frameSizeLocked : t.tooltips[direction === 'out' ? 'frameEdgeOutDisabled' : 'frameEdgeInDisabled']),
  group: 'canvas',
  chords: [],
})

/** Only lists its Tooltip copy; its surface runs it. */
const unkeyed = (id: string, name: ControlAction['name'], group: ControlGroup, rest: Partial<Disableable> & { body?: ControlAction['body']; icon?: IconName; shownKey?: string } = {}): ControlAction =>
  ({ id, name, group, chords: [], ...rest }) as ControlAction

// Every action with a key, defined once (ADR 0035); the shortcut table and the shortcuts dialog (in this order) are
// built from it. A test fails if two actions share a key.
export const CONTROLS: readonly ControlAction[] = [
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
      if (deps.clearThread()) return
      if (deps.cancelColorPick()) return
      if (deps.leaveMirrorMode()) return
      if (deps.backOutOfSelect()) return
      if (deps.collapseFrame()) return
      if (deps.activeTool() !== 'paint') deps.onSelectTool('paint')
    },
  },
  {
    id: 'edit-frame',
    icon: 'pencil',
    name: (t) => t.frame.editFrame,
    body: (t) => t.tooltips.editFrame,
    // A Frame with a row done holds still: the pencil stays, saying why.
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
    // Held, R too, while the Canvas is empty: there is nothing to number yet.
    enabled: hasRuled,
    disabledBody: (t: Translations) => t.tooltips.noBeadsToNumber,
    run: (deps) => {
      if (hasRuled(deps)) deps.onToggleRulers()
    },
  },
  {
    // With no picture the button opens the file picker; the key only shows and hides.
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
    // Its key is the Subpanel header's chip and the Help row's value, not a row.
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
    // Shift+1…3 the recent colors, then the Palette's first seven slots.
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
    // Ctrl+Y is the older Windows convention; Keyboard shortcuts lists the first chord only.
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
    // In paste mode the same key turns the copy.
    help: [{ name: (t) => t.palette.rotateButton }, { name: (t) => t.tools.turnCopyLabel }],
    run: (deps) => deps.onRotate(),
  },
  // Never the browser's Save page; they run from a field and under a panel or dialog too (the Project panel holds the
  // Save row).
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
  unkeyed('replace-color', (t) => t.tools.replaceColorLabel, 'edit', {
    icon: 'replace-color',
    enabled: (deps: ControlDeps) => deps.selectionHasBeads(),
    disabledBody: (t: Translations) => t.tooltips.replaceColorNoBeads,
  }),
  unkeyed('fill-selection', (t) => t.tools.fillLabel, 'edit', {
    icon: 'fill-selection',
    body: (t) => t.tooltips.fillSelection,
    enabled: (deps: ControlDeps) => deps.hasPaintColor(),
    disabledBody: (t: Translations) => t.tooltips.fillNeedsColor,
  }),
  unkeyed('frame-from-selection', (t) => t.frame.title, 'canvas', { icon: 'frame', body: (t) => t.tooltips.frameFromSelection, ...addsFrame }),
  unkeyed('mirror-selection', (t) => t.mirror.title, 'edit', {
    icon: 'mirror',
    body: (t) => t.mirror.insideArea,
    enabled: (deps: ControlDeps) => !deps.selectionOnFrame(),
    disabledBody: (t: Translations) => t.mirror.frameMirrorsWhole,
  }),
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
    // Not Space: Space + drag pans, and a pan must never mark rows done.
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
    // Allowed once a pass is done too: it asks first, and clears the passes with the Frame.
    enabled: hasFrame,
    disabledBody: (t: Translations) => t.tooltips.noFrameToRemove,
  }),
  unkeyed('add-frame-from-starter', (t) => t.frame.addFromStarter, 'canvas', { icon: 'plus', body: (t) => t.tooltips.frameFromStarter, ...addsFrame }),
  // Its name and Tooltip say Back to the Canvas while expanded.
  unkeyed('expand-frame', (t) => t.frame.expandFrame, 'canvas', { icon: 'expand-frame' }),
  // Its Tooltip says Mirror off while it is on.
  unkeyed('mirror-frame', (t) => t.mirror.wholeFrame, 'canvas', { icon: 'mirror' }),
  unkeyed('rotate-frame', (t) => t.frame.rotateFrameLabel, 'canvas', {
    icon: 'rotate',
    body: (t) => t.tooltips.rotateFrame,
    enabled: hasFrame,
    disabledBody: (t: Translations) => t.tooltips.setFrameFirst,
  }),
  // A view setting: allowed after a Row progress pass is done, so only an empty Canvas disables it.
  unkeyed('rotate-canvas', (t) => t.canvas.rotateCanvasLabel, 'canvas', {
    icon: 'rotate-canvas',
    body: (t) => t.tooltips.rotateCanvas,
    enabled: hasBeads,
    disabledBody: (t: Translations) => t.tooltips.noBeadsToRotate,
  }),
  unkeyed('move-frame', (t) => t.frame.moveHandle, 'canvas', { body: (t) => t.tooltips.moveFrame }),
  unkeyed('move-selection', (t) => t.contextBar.moveSelection, 'canvas', { body: (t) => t.contextBar.moveSelectionBody }),
  unkeyed('move-piece', (t) => t.contextBar.movePiece, 'canvas', { body: (t) => t.contextBar.movePieceBody }),
  unkeyed('move-mirror-area', (t) => t.mirror.moveArea, 'canvas', { body: (t) => t.mirror.moveAreaBody }),
  unkeyed('move-reference-image', (t) => t.referenceImage.bar.move, 'canvas', { body: (t) => t.referenceImage.bar.moveBody }),
  // Its key is Rotate's.
  unkeyed('turn-paste', (t) => t.tools.turnCopyLabel, 'edit', { icon: 'rotate', body: (t) => t.tooltips.turnCopy, shownKey: 'Shift+R' }),
  unkeyed('add-frame-to-shelf', (t) => t.projects.addToShelf, 'canvas', { icon: 'add-to-shelf' }),
  unkeyed('margin-color', (t) => t.frame.margin.colorLabel, 'canvas', { icon: 'palette' }),
  unkeyed('fold-title-block', (t) => t.frame.margin.foldTitleBlock, 'canvas', { icon: 'chevron-down' }),
  // Its button takes a chevron-up of its own.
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
  // The needle the canvas draws, and the button in its place while the thread shows.
  unkeyed('show-thread', (t) => t.rowProgress.showThread, 'rowProgress', { body: (t) => t.tooltips.showThread }),
  unkeyed('clear-thread', (t) => t.rowProgress.clearThread, 'rowProgress', { icon: 'reset', body: (t) => t.tooltips.clearThread, shownKey: 'Esc' }),
  unkeyed('color-counts', (t) => t.rowProgress.colorCounts, 'rowProgress', withRowMarksShown),
  unkeyed('bead-order', (t) => t.rowProgress.beadOrder, 'rowProgress', withRowMarksShown),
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
  // The wizard's zoom is the Canvas's, its Close the shared one.
  unkeyed('make-empty', (t) => t.convertImage.wizard.makeEmpty, 'edit', { icon: 'eyedropper', body: (t) => t.tooltips.makeEmpty }),
  unkeyed('convert-background', (t) => t.convertImage.wizard.backgroundTool, 'edit', { icon: 'erase', body: (t) => t.tooltips.backgroundTool }),
  // The editor's own Undo and Redo keys are ignored in a modal.
  unkeyed('convert-undo', (t) => t.palette.undoButton, 'edit', { icon: 'undo', disabledBody: (t) => t.tooltips.nothingToUndo }),
  unkeyed('convert-redo', (t) => t.palette.redoButton, 'edit', { icon: 'redo', disabledBody: (t) => t.tooltips.nothingToRedo }),
  unkeyed('convert-turn', (t) => t.convertImage.wizard.turn, 'edit', { icon: 'rotate', body: (t) => t.tooltips.convertTurn }),
  unkeyed('convert-flip', (t) => t.convertImage.wizard.flipLeftRight, 'edit', { icon: 'flip', body: (t) => t.tooltips.convertFlip }),
  unkeyed('convert-compare', (t) => t.convertImage.wizard.compare, 'edit', { icon: 'contrast', body: (t) => t.tooltips.compare }),
  unkeyed('remap-color', (t) => t.convertImage.wizard.change, 'colors', { icon: 'palette', body: (t) => t.tooltips.remapColor }),
  unkeyed('empty-color', (t) => t.convertImage.wizard.empty, 'colors', { icon: 'erase', body: (t) => t.tooltips.emptyColor }),
  ...CROP_HANDLES.map((handle) => unkeyed(`crop-${handle}`, (t) => t.convertImage.wizard.crop[handle], 'edit')),
]

/** Rows that are no action here: the Canvas's gestures, and the keys a focused handle answers itself. Each follows
 * its group's actions. */
export const GESTURE_HELP: readonly (HelpRow & { group: ControlGroup })[] = [
  { group: 'canvas', name: (t) => t.shortcutsHelp.panCanvas, keys: ['Space', 'drag'] },
  { group: 'canvas', name: (t) => t.shortcutsHelp.panAnyTool, keys: ['middle-drag'] },
  { group: 'canvas', name: (t) => t.shortcutsHelp.scrollCanvas, keys: ['wheel'] },
  { group: 'canvas', name: (t) => t.shortcutsHelp.scrollSideways, keys: ['Shift', 'wheel'] },
  { group: 'canvas', name: (t) => t.shortcutsHelp.zoomCanvas, keys: [MOD_KEY, 'wheel'] },
  { group: 'canvas', name: (t) => t.shortcutsHelp.pinchZoom, keys: ['pinch'] },
  { group: 'canvas', name: (t) => t.shortcutsHelp.toolsAtPointer, keys: ['right-click'] },
  { group: 'canvas', name: (t) => t.shortcutsHelp.toolsAtTouch, keys: ['hold'] },
  { group: 'handle', name: (t) => t.shortcutsHelp.moveArea, keys: [ARROWS] },
  { group: 'handle', name: (t) => t.shortcutsHelp.moveFrame, keys: [ARROWS] },
  { group: 'handle', name: (t) => t.shortcutsHelp.resizeFrame, keys: ['Shift', ARROWS] },
  { group: 'handle', name: (t) => t.shortcutsHelp.moveReference, keys: [ARROWS] },
  { group: 'handle', name: (t) => t.shortcutsHelp.tenAtATime, keys: ['Shift', ARROWS] },
  { group: 'handle', name: (t) => t.shortcutsHelp.movePaletteColor, keys: [ALT_KEY, '←→'] },
]

export function chordMatches(chord: Chord, event: KeyboardEvent): boolean {
  const modifier = chord.mod ? event.ctrlKey || event.metaKey : chord.ctrl ? event.ctrlKey && !event.metaKey : !event.ctrlKey && !event.metaKey
  if (!modifier || event.altKey) return false
  if (chord.shift !== 'any' && event.shiftKey !== !!chord.shift) return false
  if (chord.code !== undefined) return event.code === chord.code
  const keys = typeof chord.key === 'string' ? [chord.key] : (chord.key ?? [])
  return keys.some((key) => key.toLowerCase() === event.key.toLowerCase())
}

/** A surface that only shows controls passes this, not the handlers. */
export type ControlState = Partial<Pick<ControlDeps, 'frame' | 'canUndo' | 'canRedo' | 'hasClipboard' | 'hasSelection' | 'selectionHasBeads' | 'shelfRefusal' | 'selectionInFinishedRows' | 'selectionOnFrame' | 'selectionExportable' | 'canRemoveSelectedLine' | 'hasPaintColor'>> & Pick<ControlDeps, 'activeProject'>

export function controlDeps(state: ControlState): ControlDeps {
  return state as ControlDeps
}

export function controlAction(id: string): ControlAction {
  const action = CONTROLS.find((control) => control.id === id)
  if (!action) throw new Error(`No control "${id}" in the registry`)
  return action
}

export function pillTileAction(tile: PillTile): ControlAction {
  return controlAction(tile === 'mirror' ? 'mirror' : `tool-${tile}`)
}
