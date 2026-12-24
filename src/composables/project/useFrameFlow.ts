import { computed, ref, watch } from 'vue'
import { type FrameSheet, type Rect, sameFrame } from '../../domain/canvas'
import {
  frameAboutCentre,
  fitToDrawing,
  frameResizedAround,
  frameWithEdges,
  wholeStitches,
  type FrameEdge,
} from '../../domain/frame'
import { isFrameLayer, type FrameId, type FrameRef, type GridPosition, type Layer } from '../../domain/grid'
import { describeWeave, weaveSettings, type Technique, type TechniqueSettings } from '../../domain/weave'
import { changeCanvasWeave, changeFrame, edgeStep, frameChanged, frameChangeRefusal, framedAround, type FrameChange } from '../../domain/changeFrame'
import { changedSetting, frameAllows, frameShapeOf, settingValuesOf, settingsOf, sizeSettingOf, turnedGrid, type FrameSettings } from '../../domain/frameShape'
import { placedMotif } from '../../domain/motifProject'
import type { Motif } from '../../domain/shelf'
import { placedStarter, type Starter, type StarterChoice, type StarterLayerSettings } from '../../domain/starters'
import { starterName, starterSizeWords } from '../../i18n/starterWords'
import { frameById, frameIdOf, frameOf, framesOf, heldWeave, layerOf, firstFrameId, newFrameId } from '../../domain/layerRecord'
import { framesFull } from '../../domain/frameLimit'
import { nextFrameName } from '../../domain/frameNames'
import { frameLabel } from '../../i18n/frameLabel'
import { copyLayerSelection, type CopiedBlock, frameSelectionArea } from '../../domain/selection'
import { frameWeave, layerWeave, sameWeave } from '../../domain/layerWeave'
import { landedClear } from '../../domain/frameLanding'
import { frameKeyStep } from '../../domain/framePlacement'
import { framesMet } from '../../domain/frameSpacing'
import { coversOf, tablePointOf } from '../../domain/sheets'
import type { TablePoint } from '../../domain/table'
import { laidFrame, ownSize, seenSize, turnedWithEdges } from '../../domain/frameOrientation'
import { rowProgressStarted } from '../../domain/rowProgress'
import { switchedWeave } from '../../domain/weaveSwitch'
import type { Project } from '../../domain/project'
import { mirrorSettingOf, withFittedArea, type MirrorGrowth } from '../../domain/mirror'
import { mirrorGrownMessage } from '../tools/mirrorGrownMessage'
import { weaveSettingWords } from '../../i18n/settingWords'
import { techniqueName } from '../../i18n/techniqueName'
import { widthNote } from '../../i18n/widthNote'
import type { FramePress } from '../../rendering/frameHandles'
import type { Edit, EditFn, EditOutcome } from './useEdit'
import { fillBlanks } from '../../domain/fillBlanks'
import { mergeBlock, removeFrameDefault } from '../../domain/frameMerge'
import type { FlowDeps } from '../shell/flowDeps'

export interface FrameFlowDeps extends FlowDeps {
  edit: EditFn
  /** A Custom frame's steppers show each press at once and commit once, when the Frame popover closes. */
  hold: Edit['hold']
  settle: Edit['settle']
  announce: (message: string) => void
  centreOn: (frame: Rect) => void
  /** Nothing until the area is measured. */
  visibleCentre: () => GridPosition | undefined
  copyToClipboard?: (block: CopiedBlock) => void
}

/** The drag keeps the press's distance from the beads the edges stand on, so the press alone changes nothing and a
 * drag of some beads moves the edges by that many, however near the corner. */
function gripOf(frame: Rect, edges: readonly FrameEdge[], press: GridPosition): GridPosition {
  const row = edges.includes('top') ? frame.row : frame.row + frame.rows - 1
  const column = edges.includes('left') ? frame.column : frame.column + frame.columns - 1
  return {
    row: edges.includes('top') || edges.includes('bottom') ? press.row - row : 0,
    column: edges.includes('left') || edges.includes('right') ? press.column - column : 0,
  }
}

type Gesture =
  | { kind: 'move'; frame: FrameId; origin: TablePoint }
  | { kind: 'resize'; frame: FrameId; edges: FrameEdge[]; start: FrameSheet; grip: GridPosition; fromCentre?: boolean }

export interface HeldFrame {
  frame: FrameId
  /** The Frames whose sheets it is over. */
  met: FrameRef[]
  /** The centre the release will give it, in mm on the Table; none over a free place, where it stays. */
  landing?: TablePoint
}

const framesIn = (project: Project | undefined) => (project ? framesOf(project) : [])

// Each resize is one announced Undo step that touches no bead. The edit pencil's handles are off once Row progress has
// started, though the Move handle still carries the Frame with its beads. Every way of making a Frame adds one, up to
// MAX_FRAMES.
export function useFrameFlow(deps: FrameFlowDeps) {
  const dialogs = deps.dialogs
  /** The Frames whose edit pencil is on, each its own. Never saved. */
  const handlesFor = ref<readonly FrameId[]>([])
  /** Mid-drag, before it is committed; `move` is how far a Move drag has carried the Frame with its beads. */
  const draft = ref<{ ref: FrameId; frame?: Rect; move?: TablePoint } | undefined>()
  const removing = ref<FrameId>()
  let gesture: Gesture | undefined
  /** On the Table, in mm: exactly as far as the pointer went. */
  let moved: TablePoint = { x: 0, y: 0 }
  /** Whether the pointer has moved since the press: a click that drew nothing is not a Frame. */
  let dragged = false

  const draftProject = computed(() => {
    const project = deps.currentProject()
    if (!project || !draft.value) return project
    const { ref: frame, move } = draft.value
    // A move is under the pointer, over other Frames too; a resize as the release will leave it, what a smaller Frame
    // gives up already folded.
    const outcome = move ? frameChanged(project, { move }, frame) : changeFrame(project, { set: draft.value.frame! }, frame)
    return outcome.kind === 'changed' ? outcome.project : project
  })

  const heldFrame = computed<HeldFrame | undefined>(() => {
    const project = draftProject.value
    if (!project || !draft.value?.move || framesOf(project).length < 2) return undefined
    const { ref: frame } = draft.value
    const met = framesMet(project, frame)
    return met.length === 0 ? { frame, met } : { frame, met, landing: frameById(landedClear(project, frame), frame)!.centre }
  })

  const locked = computed(() => lockedOn(firstFrameId(deps.currentProject())))

  function settingOn(frame: FrameRef): boolean {
    const project = deps.currentProject()
    return !!project && !!frameById(project, frame) && frameAllows(project, 'resize', frame) && handlesFor.value.includes(frame as FrameId) && !lockedOn(frame)
  }
  const settingFrames = computed<readonly FrameId[]>(() => framesIn(deps.currentProject()).map(frameIdOf).filter(settingOn))
  const settingFrame = computed(() => settingFrames.value.length > 0)

  // The handles go off when a Project opens or when their Frame goes; a Frame made or a lock changing only drops a drag
  // in progress.
  watch(
    [() => deps.currentProject()?.id, () => framesIn(deps.currentProject()).map((frame) => frame.id).join()],
    ([id, framed], [previousId]) => {
      if (id !== previousId) handlesFor.value = []
      else handlesFor.value = handlesFor.value.filter((frame) => framed.split(',').includes(frame))
    },
    { flush: 'sync' },
  )
  watch([() => deps.currentProject()?.id, () => !!frameOf(deps.currentProject()), locked], cancel, { flush: 'sync' })

  function toggleHandles(frame: FrameRef = firstFrameId(deps.currentProject())): void {
    if (!frameById(deps.currentProject(), frame)) return
    const on = handlesFor.value.includes(frame as FrameId)
    handlesFor.value = on ? handlesFor.value.filter((each) => each !== frame) : [...handlesFor.value, frame as FrameId]
  }

  /** Set to ask a Frame's settings popover to open: its sheet's ··· button opens it and says so. */
  const popoverAsked = ref<FrameId>()

  function openSettings(frame: FrameRef = firstFrameId(deps.currentProject())): void {
    if (!frameById(deps.currentProject(), frame)) return
    bringIntoView(frame)
    popoverAsked.value = frame as FrameId
  }

  function describe(frame: FrameSheet, before: FrameSheet | undefined): string {
    const t = deps.messages()
    // The setting a handle changed, a side's own, or else the size setting.
    const was = before && settingValuesOf(before)
    const values = settingValuesOf(frame)
    const id = values.find(({ name, value }) => was?.find((each) => each.name === name)?.value !== value)?.name ?? sizeSettingOf(frame)?.id
    const setting = values.find(({ name }) => name === id)
    if (setting) return fillBlanks(t.frame.sizeSettings[setting.name].announce, { count: String(setting.value) })
    const { columns, rows } = seenSize(frame)
    return fillBlanks(t.frame.announceSet, { width: columns, height: rows })
  }

  const newFrameRef = (): FrameRef => newFrameId(deps.currentProject()!)

  /** A Frame with no name goes by the default its place gives it. */
  const namesTaken = (project: Project, ref: FrameRef): string[] =>
    framesIn(project).flatMap((each, at) => (each.id === ref ? [] : [frameLabel(deps.messages(), each, at)]))

  /** "Frame N", N the lowest number free; left as it is where the Piece it was made from named it. */
  function withDefaultName(project: Project, ref: FrameRef): Project {
    const frame = frameById(project, ref)
    if (!frame || frame.name) return project
    const named = changeFrame(project, { name: nextFrameName(deps.messages().frame.defaultName, namesTaken(project, ref)) }, ref)
    return named.kind === 'changed' ? named.project : project
  }

  /** Says which Frame is in the way. */
  function tellRefusal(outcome: EditOutcome): void {
    if (outcome.kind !== 'refused' || outcome.reason !== 'meets-frame' || !outcome.met) return
    const t = deps.messages()
    const frames = framesIn(deps.currentProject())
    const at = frames.findIndex((each) => each.id === outcome.met)
    deps.showToast('frame-meets', fillBlanks(t.frame.meetsFrame, { name: at < 0 ? '' : frameLabel(t, frames[at]!, at) }), 'warning')
  }

  /** One Undo step: a Frame resized, made new round beads (`make`, `around`) or removed. A new Frame gives its own
   * reference as `given`. */
  function commit(change: FrameChange | { around: Rect }, given: FrameRef): boolean {
    const before = deps.currentProject()
    const isNew = 'make' in change || 'around' in change
    if (isNew && !frameById(before, given) && framesFull(before)) return false
    const outcome = deps.edit('frame', (project) => {
      const made = 'around' in change ? framedAround(project, change.around, given) : changeFrame(project, change, given)
      return made.kind === 'changed' && isNew ? { ...made, project: withDefaultName(made.project, given) } : made
    })
    if (outcome.kind === 'refused') {
      tellRefusal(outcome)
      return false
    }
    if (outcome.kind !== 'applied') return outcome.kind === 'unchanged'
    const left = frameById(deps.currentProject(), given)
    deps.announce(left ? describe(left, frameById(before, given)) : deps.messages().frame.announceRemoved)
    return true
  }

  /** The keys name no Frame. */
  function named(given: FrameRef | undefined): FrameRef {
    return given ?? firstFrameId(deps.currentProject())
  }

  function lockedOn(frame: FrameRef): boolean {
    const project = deps.currentProject()
    return !!project && rowProgressStarted(project, frame)
  }

  function applySwitch(layer: Layer, technique: Technique, values: TechniqueSettings): void {
    const project = deps.currentProject()
    if (!project) return
    const before = layerWeave(project, layer)
    const width = frameById(project, layer)?.settings?.topWidth
    const change = { technique, techniqueSettings: values }
    // A Canvas Mirror Area the new Weave does not fit grows in the same Undo step.
    let growth: MirrorGrowth | undefined
    const rewoven = (current: Project) => {
      const fitted = withFittedArea(changeCanvasWeave(current, change))
      growth = fitted.growth
      return fitted.project
    }
    const outcome =
      isFrameLayer(layer) ? deps.edit('frame', (current) => changeFrame(current, change, layer)) : deps.edit('exempt', rewoven)
    if (outcome.kind === 'refused') return tellRefusal(outcome)
    if (outcome.kind !== 'applied') return
    const t = deps.messages()
    if (growth) deps.showToast('mirror-grown', mirrorGrownMessage(t, deps.locale(), mirrorSettingOf(deps.currentProject()!), growth), 'info')
    // A Fringe earring's Width may move with its top's Weave.
    const kept = isFrameLayer(layer) ? frameById(deps.currentProject(), layer)?.settings?.topWidth : undefined
    if (kept !== undefined && kept !== width) deps.showToast('frame-odd-width', widthNote(t.frame, change, kept), 'info')
    if (technique !== before.technique) {
      deps.announce(fillBlanks(t.frame.announceTechnique, { technique: techniqueName(t, technique) }))
      return
    }
    const changed = describeWeave({ technique }).settings.find((setting) => values[setting.id] !== before.techniqueSettings?.[setting.id])
    if (changed) deps.announce(fillBlanks(weaveSettingWords(t, changed).changed, { count: values[changed.id] ?? changed.default }))
  }

  /** With a pass done, a Technique change starts Row progress over. */
  const techniqueQuestion = dialogs.question<{ layer: FrameRef; technique: Technique; values: TechniqueSettings }>('technique-change')

  function confirmTechniqueChange(): void {
    const pending = techniqueQuestion.value
    techniqueQuestion.value = undefined
    if (pending) applySwitch(pending.layer, pending.technique, pending.values)
  }

  function cancelTechniqueChange(): void {
    techniqueQuestion.value = undefined
  }

  const techniqueChangeName = computed(() => techniqueQuestion.value && techniqueName(deps.messages(), techniqueQuestion.value.technique))

  /** At once, as every bead keeps its row and column (ADR 0038); the Frame's Technique asks first once a pass is
   * done. */
  function changeWeave(layer: Layer, change: { technique: Technique } | { setting: string; value: number }): void {
    const project = deps.currentProject()
    if (!project || (isFrameLayer(layer) && !frameById(project, layer))) return
    const current = layerWeave(project, layer)
    const technique = 'technique' in change ? change.technique : current.technique
    // One kept from before the layer was woven in another Technique (a Drop) too.
    const held = weaveSettings({ ...current, technique })
    const values = 'setting' in change ? weaveSettings({ technique, techniqueSettings: { ...held, [change.setting]: change.value } }) : held
    if (sameWeave(current, switchedWeave(current, technique, values))) return
    if (isFrameLayer(layer) && frameChangeRefusal(project, { technique }, layer)) return
    if (isFrameLayer(layer) && technique !== current.technique && rowProgressStarted(project, layer)) {
      techniqueQuestion.value = { layer, technique, values }
      return
    }
    applySwitch(layer, technique, values)
  }

  function setTechnique(technique: Technique, frame?: FrameRef): void {
    changeWeave(named(frame), { technique })
  }

  /** The Canvas's any time, since Row progress belongs to the Frame. */
  function setLayerTechnique(layer: Layer, technique: Technique): void {
    changeWeave(layer, { technique })
  }

  function setWeaveSetting(layer: Layer, id: string, value: number): void {
    changeWeave(layer, { setting: id, value })
  }

  /** Whichever other Frames are being set. */
  function press(target: FramePress, cell: GridPosition, ref: FrameId = firstFrameId(deps.currentProject()), at?: TablePoint): void {
    const project = deps.currentProject()
    const frame = frameById(project, ref)
    dragged = false
    moved = { x: 0, y: 0 }
    if (!frame) return
    // The Move handle always works; a resize handle only while the edit toggle is on.
    if (target.kind === 'move') gesture = { kind: 'move', frame: ref, origin: at ?? tablePointOf(project!, cell) }
    // A turned Frame's handles stand on the rectangle it lies in, so the grip is measured there.
    else if (target.kind === 'handle' && settingOn(ref)) gesture = { kind: 'resize', frame: ref, edges: target.edges, start: frame, grip: gripOf(laidFrame(project!, ref)!, target.edges, cell) }
  }

  /** `altHeld` on a corner grows the Frame as far on the sides across too. */
  function drag(cell: GridPosition, at?: TablePoint, altHeld?: boolean): void {
    const project = deps.currentProject()
    if (!project || !gesture) return
    dragged = true
    if (gesture.kind === 'resize') {
      const { grip, start, edges, frame: ref } = gesture
      // Mid-drag the surface measures on the draft, whose top and left may have moved: read back on the Frame as pressed.
      const [pressed, shown] = [laidFrame(project, ref)!, laidFrame(draftProject.value!, ref)!]
      // Of what the shown Frame grew, its top or left took all, or half where it grew about its centre, as a round
      // shape and a Kite always do.
      const shape = frameShapeOf(start)
      const centred = gesture.fromCentre || (!!shape && !shape.sides)
      const moved = (edge: FrameEdge, grown: number) => Math.round(grown * (centred ? 0.5 : edges.includes(edge) ? 1 : 0))
      const at = { row: cell.row - grip.row - moved('top', shown.rows - pressed.rows), column: cell.column - grip.column - moved('left', shown.columns - pressed.columns) }
      const weave = frameWeave(project, ref)
      const sized = turnedGrid(start) ? turnedWithEdges({ ...start, ...weave }, edges, at) : frameWithEdges(weave, start, edges, at)
      gesture.fromCentre = altHeld && edges.length === 2
      draft.value = { ref, frame: gesture.fromCentre ? frameAboutCentre(weave, start, sized) : sized }
    } else {
      const to = at ?? tablePointOf(project, cell)
      const next = { x: to.x - gesture.origin.x, y: to.y - gesture.origin.y }
      // A pointer that has not moved changes nothing, so the draft (and the preview built from it) is left alone.
      if (draft.value && next.x === moved.x && next.y === moved.y) return
      moved = next
      draft.value = { ref: gesture.frame, move: next }
    }
  }

  function release(): void {
    const result = draft.value
    const wasMove = gesture?.kind === 'move'
    const ref = gesture?.frame
    gesture = undefined
    draft.value = undefined
    if (!result || !dragged || !ref) return
    if (wasMove) commitMove({ drop: moved }, ref)
    else commit({ set: result.frame! }, ref)
  }

  /** A second finger arrived, so the drag was a pinch. */
  function cancel(): void {
    gesture = undefined
    draft.value = undefined
  }

  /** One announced Undo step. */
  function commitMove(change: { move: TablePoint } | { drop: TablePoint }, frame: FrameRef): void {
    const outcome = deps.edit('frame', (project) => changeFrame(project, change, frame))
    if (outcome.kind === 'applied') deps.announce(deps.messages().frame.announceMoved)
  }

  function stepEdge(edge: FrameEdge, step: 1 | -1, frame?: FrameRef): void {
    const project = deps.currentProject()
    const ref = named(frame)
    const change = project && !lockedOn(ref) && edgeStep(project, ref, edge, step)
    if (change) commit(change, ref)
  }

  /** Both sides grow or shrink evenly. Width and Height are as seen, a turned Frame's own swapped. */
  function resizeTo(columns: number, rows: number, frame?: FrameRef): void {
    const project = deps.currentProject()
    const ref = named(frame)
    const held = frameById(project, ref)
    if (!project || !held || lockedOn(ref)) return
    const own = ownSize(held, { columns, rows })
    const next = frameResizedAround(frameWeave(project, ref), held, own.columns, own.rows)
    if (!sameFrame(next, held)) commit({ set: next }, ref)
  }

  /** Empty gives "Frame N" back, N the lowest number no other Frame uses. */
  function rename(name: string, frame?: FrameRef): void {
    const ref = named(frame)
    deps.edit('frame', (project) => changeFrame(project, { name: name || nextFrameName(deps.messages().frame.defaultName, namesTaken(project, ref)) }, ref))
  }

  // Holds a copy of the beads in its rectangle. The rectangle starts on the row or column picked (a whole stitch, with
  // a Drop), the Frame holding which line of the stagger that is.
  function setTo(frame: Rect): void {
    const project = deps.currentProject()
    commit({ make: project ? wholeStitches(heldWeave(project, 'canvas'), frame) : frame }, newFrameRef())
  }

  /** `frame`'s top and left are already on a whole stitch (domain's framedAround). */
  function setAround(frame: Rect): void {
    commit({ around: frame }, newFrameRef())
  }

  function fit(): void {
    const project = deps.currentProject()
    if (!project) return
    const ref = newFrameRef()
    const frame = fitToDrawing(project)
    if (frame) commit({ make: frame }, ref)
    else deps.announce(deps.messages().frame.announceNothingToFit)
  }

  const removeConfirmOpen = dialogs.flag('remove-frame')

  function remove(frame: FrameRef = firstFrameId(deps.currentProject())): void {
    const project = deps.currentProject()
    if (!project || !layerOf(project, frame)) return
    removing.value = frame as FrameId
    removeConfirmOpen.value = true
  }

  function cancelRemove(): void {
    removeConfirmOpen.value = false
  }

  const removeFramePrompt = computed(() => {
    const project = deps.currentProject()
    const words = deps.messages().frame
    const ref = removing.value ?? firstFrameId(project)
    return {
      message: project && rowProgressStarted(project, ref) ? words.removeConfirmMessageDone : words.removeConfirmMessage,
      mergeBlocked: project && mergeBlock(project, ref),
      defaultAnswer: project && removeFrameDefault(project, ref),
    }
  })

  /** The Frame goes with all its beads, Folded ones too, and its passes. Nothing lands on the Canvas. */
  function confirmRemove(): void {
    removeConfirmOpen.value = false
    commit({ remove: true }, removing.value ?? firstFrameId(deps.currentProject()))
  }

  /** The Frame goes and its beads stay on the Canvas where they lay, one Undo step. */
  function confirmMerge(): void {
    removeConfirmOpen.value = false
    const outcome = deps.edit('frame', (project) => changeFrame(project, { merge: true }, removing.value ?? firstFrameId(project)))
    if (outcome.kind === 'applied') deps.announce(deps.messages().frame.announceMerged)
  }

  /** The beads go with the Frame, onto the clipboard with Paste mode started, as after Cut. */
  function confirmRemoveAndCopy(): void {
    removeConfirmOpen.value = false
    const project = deps.currentProject()
    const ref = removing.value ?? firstFrameId(project)
    const frame = frameById(project, ref)
    if (!project || !frame) return
    const { row: top, column: left, rows, columns } = frameSelectionArea(project, ref)!
    const block = copyLayerSelection(project, { top, left, rows, columns, layer: frameIdOf(frame) })
    if (commit({ remove: true }, ref) && block) deps.copyToClipboard?.(block)
  }

  /** Round the middle of the view or the nearest place clear of every other Frame's margin; one Undo step. */
  function placeFromStarter(starter: Starter, choice: StarterChoice & Partial<StarterLayerSettings>): void {
    const before = deps.currentProject()
    if (!before || framesFull(before)) return
    const centre = deps.visibleCentre() ?? { row: 0, column: 0 }
    const ref = newFrameRef()
    const outcome = deps.edit('frame', (project) => {
      const placed = placedStarter(project, starter, choice, centre, ref)
      return placed.kind === 'changed' ? { ...placed, project: withDefaultName(placed.project, ref) } : placed
    })
    const t = deps.messages()
    const size = starterSizeWords(t, deps.locale(), starter, choice.sizes)
    if (outcome.kind === 'applied') deps.announce(fillBlanks(t.frame.announceCustom, { shape: starterName(t, starter), size }))
    else tellRefusal(outcome)
  }

  /** Round the middle of the view; one Undo step. Returns whether it was added. */
  function placeMotif(motif: Motif): boolean {
    const before = deps.currentProject()
    if (!before || framesFull(before)) return false
    const centre = deps.visibleCentre() ?? { row: 0, column: 0 }
    const ref = newFrameRef()
    const outcome = deps.edit('frame', (project) => {
      const placed = placedMotif(project, motif, centre, ref)
      return placed.kind === 'changed' ? { ...placed, project: withDefaultName(placed.project, ref) } : placed
    })
    if (outcome.kind === 'applied') deps.announce(fillBlanks(deps.messages().frame.announceMotifFrame, { name: motif.name }))
    else tellRefusal(outcome)
    return outcome.kind === 'applied'
  }

  /** A stepper's press shows at once and is held, all of them one Undo step once the popover closes. Nothing is
   * asked, as what a smaller setting leaves out folds until it grows again (ADR 0066). */
  function setSettings(change: FrameSettings, given?: FrameRef): void {
    const ref = named(given)
    const frame = frameById(deps.currentProject(), ref)
    if (!frame || !settingsOf(frame) || lockedOn(ref)) return
    const name = changedSetting(change)
    const outcome = deps.hold((current) => changeFrame(current, { settings: change }, ref))
    const settled = frameById(deps.currentProject(), ref)
    if (outcome.kind === 'refused') return tellRefusal(outcome)
    if (outcome.kind !== 'applied' || !settled) return
    const t = deps.messages()
    const value = settingValuesOf(settled).find((each) => each.name === name)?.value
    deps.announce(fillBlanks(t.frame.sizeSettings[name].announce, { count: String(value) }))
  }

  /** Arrows move the Frame with its beads, Shift + arrows resize it from its bottom-right. Returns whether the key
   * was used. */
  function onKey(event: KeyboardEvent, ref: FrameRef = firstFrameId(deps.currentProject())): boolean {
    const steps: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }
    const step = steps[event.key]
    const frame = frameById(deps.currentProject(), ref)
    if (!step || !frame) return false
    if (event.shiftKey) {
      if (settingOn(ref)) stepEdge(step[0] ? 'bottom' : 'right', (step[0] || step[1]) as 1 | -1, ref)
    } else {
      commitMove({ move: frameKeyStep(deps.currentProject()!, ref, step) }, ref)
    }
    return true
  }

  function bringIntoView(ref: FrameRef = firstFrameId(deps.currentProject())): void {
    const frame = frameById(deps.currentProject(), ref)
    const cover = deps.currentProject() && coversOf(deps.currentProject()!).find((each) => each.ref === ref)
    if (frame && cover) deps.centreOn(cover.sheet)
  }

  return {
    setAround,
    settingFrame,
    settingFrames,
    /** While a drag has not committed; a Move drag shows the beads travelling too, exactly as the release will leave
     * them. */
    draftProject,
    heldFrame,
    frameLocked: locked,
    handlesFor,
    toggleHandles,
    popoverAsked,
    openSettings,
    press,
    drag,
    release,
    cancel,
    stepEdge,
    resizeTo,
    rename,
    setTechnique,
    setLayerTechnique,
    setWeaveSetting,
    techniqueChangeName,
    confirmTechniqueChange,
    cancelTechniqueChange,
    fit,
    setTo,
    remove,
    removeConfirmOpen,
    cancelRemove,
    confirmRemove,
    confirmRemoveAndCopy,
    confirmMerge,
    removeFramePrompt,
    placeFromStarter,
    placeMotif,
    setSettings,
    onKey,
    bringIntoView,
  }
}
