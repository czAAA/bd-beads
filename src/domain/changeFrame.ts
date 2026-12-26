import {
  beadsInFrame,
  forEachBead,
  frameContains,
  shiftedBeads,
  withColors,
  type BeadChange,
  type BeadMap,
  type Rect,
  type FrameSheet,
  sameFrame,
} from './canvas'
import { frameWithEdgeStep, withFrameMadeOn, withFrameResized, withoutFrame, type FrameEdge, FRAME_EDGES } from './frame'
import { ownEdge } from './frameOrientation'
import { layerSheet, shownBeads } from './layers'
import { copiedOntoLayout } from './customSelection'
import type { GridPosition, FrameRef } from './grid'
import { canvasRectCentre, canvasRectExtent, coversOf, extentMmOf, tablePointOf } from './sheets'
import type { TablePoint } from './table'
import { refoldSheet, withEachBead } from './folding'
import {
  changedSettings,
  customFrameSize,
  frameAllows,
  frameGeometry,
  frameShapeOf,
  resizedName,
  isAcross,
  sameSettings,
  shapeSide,
  settingsOf,
  sizedSettings,
  sizeSettingOf,
  techniquesOf,
  type FrameShapeId,
  type FrameSettings,
  type QuarterTurns,
} from './frameShape'
import type { LayerGeometry } from './layerGeometry'
import { beadCell, type BeadCell, type Weave } from './weave'
import { frameWeave, sameBeadSize, weaveOf } from './layerWeave'
import { clampProgress, progressWithoutLine, rowProgressStarted } from './rowProgress'
import { sameBeads } from './layerBeads'
import { withWeave, type WeaveChange } from './weaveSwitch'
import { mergeBlock, mergedIntoCanvas } from './frameMerge'
import { beadOfLayer, frameIdentity, heldWeave, quarterTurnOf, withFrameFields, withLayer, frameById } from './layerRecord'
import { touchFrameSheet, withFrameSheet } from './frameSheet'
import { landedClear } from './frameLanding'
import { frameMet, stoppedMoveAt, stoppedShort } from './frameSpacing'
import type { FrameLayer, Project } from './project'
import type { AreaLine } from './removeLine'

/** The rounding of a place worked out from another sheet's edge. */
const SAME_PLACE_MM = 1e-6

// Row progress's lock lives here: a Frame with a pass done refuses a change, but Remove Frame clears the passes, and
// moving, naming and Remove row/column keep them.
export type FrameChange =
  /** The beads keep their place: what it gives up folds and shows again on growing back. The rectangle is in the
   * Frame's own rows and columns, its first row and column how far its own first moved; a Custom frame steps its
   * size instead. */
  | { set: Rect }
  /** A rectangle of Canvas positions, any Frame there replaced. The Frame gets a copy of the beads you see in it,
   * the Canvas keeping every bead. A Custom frame becomes its shape round the rectangle instead. */
  | { make: Rect }
  /** Folded beads and Row progress go too; nothing lands on the Canvas. */
  | { remove: true }
  /** As Remove Frame, its beads staying on the Canvas. */
  | { merge: true }
  /** Counted from its first; allowed after Row progress has started, a finished row taking its passes with it. */
  | { removeLine: AreaLine }
  /** On the Table, in mm; `changeFrame` stops it short of another Frame's margin. Allowed after Row progress has
   * started, which then travels with the Frame. */
  | { move: TablePoint }
  /** As `move`, but taken whole, over other Frames and past them: on a taken place it lands in the nearest free one. */
  | { drop: TablePoint }
  /** Every bead keeps its row and column. Another Technique starts Row progress over, so the flow asks first once a
   * pass is done. */
  | WeaveChange
  /** Replaces any Frame there with its beads and passes; the Canvas under the new one is hidden, not changed. */
  | { place: FramePlacement }
  /** An empty name clears it; allowed after Row progress has started, as it touches no bead and no pass. */
  | { name: string }
  /** Round a Canvas position, in place of any Frame there. Settings not given are the shape's defaults. */
  | { custom: CustomPlacement }
  /** Built again round the same centre, or with only the `edges` given moved; every bead whose position is still in the
   * layout stays. */
  | { settings: FrameSettings; edges?: readonly FrameEdge[] }

/** `quarterTurns`: as Rotate Frame turns one. */
interface FramePlacement {
  frame: Pick<Rect, 'rows' | 'columns'>
  centre: GridPosition
  weave: Weave
  beads?: BeadMap
  /** Left out, it lies as the Canvas does. */
  quarterTurns?: QuarterTurns
}

export type FrameChangeRefusal =
  /** Row progress is on and a pass is done: the passes belong to the Frame, which any change would alter (ADR 0026). */
  | 'locked'
  | 'no-frame'
  | 'no-line'
  /** A Frame is never empty. */
  | 'only-line'
  /** A Custom frame has no plain rows to remove and is woven only in its shape's Techniques; a Frame without a Frame
   * shape has no settings. */
  | 'not-offered'
  /** `met` names the Frame whose margin it would come into. A move or resize stops short of it instead. */
  | 'meets-frame'

export type FrameChangeResult =
  | { kind: 'refused'; reason: FrameChangeRefusal; met?: FrameRef }
  /** `project` is the same instance that came in. */
  | { kind: 'unchanged'; project: Project }
  | { kind: 'changed'; project: Project }

/** Only Remove Frame or Merge into Canvas once a pass is done, as the passes go with the Frame (ADR 0055). @internal
 * Its test checks the rule on its own. */
export function frameChangeDiscardsProgress(project: Project, change: FrameChange, ref: FrameRef): boolean {
  return ('remove' in change || 'merge' in change) && rowProgressStarted(project, ref)
}

/** Cheap: it builds nothing. */
export function frameChangeRefusal(project: Project, change: FrameChange, ref: FrameRef): FrameChangeRefusal | undefined {
  // Remove Frame is how the weaver lets go of finished passes (ADR 0055).
  const frame = frameById(project, ref)
  if (rowProgressStarted(project, ref) && !frameChangeDiscardsProgress(project, change, ref) && !('move' in change) && !('drop' in change) && !('name' in change) && !('removeLine' in change) && !changesTechnique(frame, change)) {
    return 'locked'
  }
  if (frame && frameRefuses(project, frame, change, ref)) {
    return 'not-offered'
  }
  if (('technique' in change || 'techniqueSettings' in change || 'settings' in change) && !frame) {
    return 'no-frame'
  }
  if ('removeLine' in change) {
    if (!frame) {
      return 'no-frame'
    }
    const { axis, index } = change.removeLine
    const length = axis === 'row' ? frame.rows : frame.columns
    if (!Number.isInteger(index) || index < 0 || index >= length) {
      return 'no-line'
    }
    if (length <= 1) {
      return 'only-line'
    }
  }
  if (('move' in change || 'drop' in change || 'name' in change) && !frame) {
    return 'no-frame'
  }
  return undefined
}

/** It starts the progress over rather than waiting for it. Its own settings alone (a Drop) still wait. */
function changesTechnique(frame: FrameSheet | undefined, change: FrameChange): boolean {
  return !!frame && 'technique' in change && change.technique !== frame.technique
}

/** A move or resize into another Frame's margin stops at the last place allowed, and a dropped Frame lands clear of
 * it; any other change that would meet it is refused, naming that Frame. */
export function changeFrame(project: Project, change: FrameChange, ref: FrameRef): FrameChangeResult {
  const result = frameChanged(project, change, ref)
  if (result.kind !== 'changed' || !frameMet(result.project, ref) || frameMet(project, ref)) return result
  const stopped = stoppedChange(project, change, ref)
  if (stopped === undefined) return { kind: 'refused', reason: 'meets-frame', met: frameMet(result.project, ref) }
  return stopped === project ? { kind: 'unchanged', project } : { kind: 'changed', project: stopped }
}

/** A move stops at the first place along its way that meets no Frame, a resize goes one whole bead at a time; none
 * for any other change, which is taken whole or not at all. */
function stoppedChange(project: Project, change: FrameChange, ref: FrameRef): Project | undefined {
  const along = (k: number, steps: number) => (value: number) => Math.round((value * k) / steps)
  const changedTo = (asked: FrameChange) => {
    const result = frameChanged(project, asked, ref)
    return result.kind === 'changed' ? result.project : project
  }
  if ('move' in change) {
    return changedTo({ move: stoppedMoveAt(project, ref, change.move) })
  }
  const current = frameById(project, ref)
  if (!('set' in change) || !current) return undefined
  const [top, left] = [change.set.row, change.set.column]
  const [bottom, right] = [change.set.row + change.set.rows - current.rows, change.set.column + change.set.columns - current.columns]
  const steps = Math.max(...[top, left, bottom, right].map(Math.abs))
  return stoppedShort(project, ref, steps, (k) => {
    const by = along(k, steps)
    const [row, column] = [by(top), by(left)]
    return changedTo({ set: { row, column, rows: current.rows + by(bottom) - row, columns: current.columns + by(right) - column } })
  })
}

/** With no regard to the other Frames: for a new Frame that is then moved clear of them (`landedClear`). */
export function frameChanged(project: Project, change: FrameChange, ref: FrameRef): FrameChangeResult {
  const reason = frameChangeRefusal(project, change, ref)
  if (reason) {
    return { kind: 'refused', reason }
  }

  if ('removeLine' in change) {
    const frame = frameById(project, ref)!
    const { axis } = change.removeLine
    const smaller = { ...frame, rows: axis === 'row' ? frame.rows - 1 : frame.rows, columns: axis === 'column' ? frame.columns - 1 : frame.columns }
    // The line runs on through the Folded beads beyond the Frame's edge, so they shift with the rest.
    const { folded: _folded, ...kept } = frame
    const carried = withEachBead(frame, (position) => shiftedAcrossLine(change.removeLine, position))
    const progress = progressWithoutLine(project, change.removeLine, ref, carried.beads)
    return { kind: 'changed', project: withFrameResized(withFrameSheet(project, { ...kept, ...carried, ...progress }, { frame: ref }), { row: 0, column: 0, rows: smaller.rows, columns: smaller.columns }, ref) }
  }

  if ('move' in change || 'drop' in change) {
    const by = 'move' in change ? change.move : change.drop
    const frame = frameById(project, ref)!
    if (by.x === 0 && by.y === 0) {
      return { kind: 'unchanged', project }
    }
    // The Canvas under the destination stays as it is, hidden (ADR 0066).
    const centre = { x: frame.centre.x + by.x, y: frame.centre.y + by.y }
    const moved = touchFrameSheet(project, { ...frame, centre }, { frame: ref })
    if ('move' in change) return { kind: 'changed', project: moved }
    const landed = landedClear(moved, ref)
    const at = frameById(landed, ref)!.centre
    const back = Math.hypot(at.x - frame.centre.x, at.y - frame.centre.y) < SAME_PLACE_MM
    return back ? { kind: 'unchanged', project } : { kind: 'changed', project: landed }
  }

  if ('name' in change) {
    const { name: _previous, ...frame } = frameById(project, ref)!
    if (change.name === (frameById(project, ref)!.name ?? '')) {
      return { kind: 'unchanged', project }
    }
    return { kind: 'changed', project: touchFrameSheet(project, { ...frame, ...(change.name ? { name: change.name } : {}) }, { frame: ref }) }
  }

  if ('place' in change) {
    return { kind: 'changed', project: placedFrame(project, change.place, ref) }
  }

  if ('custom' in change) {
    return { kind: 'changed', project: placedCustomFrame(project, change.custom, ref) }
  }

  const current = frameById(project, ref)
  const asked = 'set' in change && current && frameShapeOf(current) ? change.set : undefined
  if ('settings' in change || asked) {
    const frame = current!
    const before = settingsOf(frame)!
    const edges = asked ? movedEdges(frame, asked) : 'settings' in change ? (change.edges ?? []) : []
    // A resize handle steps the size setting, or the setting of its own side (ADR 0079).
    const settings = 'settings' in change
      ? changedSettings(frame, change.settings, edges.length === 1)
      : sizedSettings({ ...frame, cell: frameWeave(project, ref).cell }, asked!, 'nearest', edges)!
    if (sameSettings(settings, before)) {
      return { kind: 'unchanged', project }
    }
    // Each bead, shown or Folded, is named again to stay where it lay as the edges move, so beads come or go on those
    // sides alone; the renamed Folded beads take the place of the old.
    const { folded: _folded, ...shown } = frame
    const renamed = withEachBead(frame, resizedName(frame, settings, heldWeave(project, ref)!, edges))
    const laid = resettled(project, { ...shown, ...renamed }, settings, frame.quarterTurns, project, ref)
    const side = (edge: FrameEdge) => shapeSide(edge, frame.quarterTurns)
    // A narrower point gives up its top rows and loops hang as deep as they are wide: the row between them stays put.
    const taller = { top: settings.topRows !== before.topRows, bottom: before.loopDrop !== undefined, left: false, right: false }
    const along = edges.length === 1 && isAcross(side(edges[0]!)) ? FRAME_EDGES.filter((edge) => taller[side(edge)]) : []
    const moved = frameShapeOf(frame)!.sides ? [...edges, ...along] : []
    return { kind: 'changed', project: touchFrameSheet(project, keptEdges(project, frame, laid, moved, ref), { frame: ref }) }
  }

  if ('merge' in change) {
    if (!frameById(project, ref) || mergeBlock(project, ref)) return { kind: 'unchanged', project }
    return { kind: 'changed', project: withoutFrame(mergedIntoCanvas(project, ref), ref) }
  }

  if ('remove' in change) {
    return frameById(project, ref) ? { kind: 'changed', project: withoutFrame(project, ref) } : { kind: 'unchanged', project }
  }

  if ('technique' in change || 'techniqueSettings' in change) {
    const rewoven = withWeave(project, ref, change)
    if (rewoven === project) return { kind: 'unchanged', project }
    // A Custom frame's layout follows its Weave (a Fringe earring's top): beads with no place in it fold until a layout
    // has one again.
    const woven = frameById(rewoven, ref)!
    const laid = frameShapeOf(woven) ? withFrameSheet(rewoven, resettled(rewoven, woven, woven.settings ?? {}, woven.quarterTurns, project, ref), { frame: ref }) : rewoven
    return { kind: 'changed', project: changesTechnique(frameById(project, ref), change) ? withFrameFields(laid, { rowProgress: 0, rowStart: undefined }, ref) : laid }
  }

  if ('make' in change) {
    const made = current && sizeSettingOf(current) ? madeCustomFrame(project, change.make, ref) : madeFrame(project, change.make, !!current && !sameBeadSize(project, ref), ref)
    return sameFrame(current, frameById(made, ref)) && sameBeads(project, made) && current?.name === frameById(made, ref)?.name ? { kind: 'unchanged', project } : { kind: 'changed', project: made }
  }

  // With no Frame the rectangle is of Canvas positions, and a Frame is made empty there.
  if (!current) return { kind: 'changed', project: withFrameMadeOn(project, change.set, ref) }
  if (sameFrame({ rows: current.rows, columns: current.columns }, change.set)) {
    return { kind: 'unchanged', project }
  }
  return { kind: 'changed', project: withFrameResized(project, change.set, ref) }
}

/** One edge as seen, a bead out (1) or in (-1): a Frame's own edge lying there, or the setting a Custom frame's side
 * drives. None where it goes no further. */
export function edgeStep(project: Project, ref: FrameRef, edge: FrameEdge, step: 1 | -1): FrameChange | undefined {
  const frame = frameById(project, ref)
  if (!frame) return undefined
  const settings = settingsOf(frame)
  const name = settings && frameShapeOf(frame)!.sides?.(settings)[shapeSide(edge, frame.quarterTurns)]
  if (name) {
    const change = { settings: { [name]: settings[name]! + step }, edges: [edge] }
    return sameSettings(changedSettings(frame, change.settings, true), settings) ? undefined : change
  }
  const set = frameWithEdgeStep(frameWeave(project, ref), frame, ownEdge(frame, edge), step)
  return 'row' in set ? { set } : undefined
}

function frameRefuses(project: Project, frame: FrameSheet, change: FrameChange, ref: FrameRef): boolean {
  if ('settings' in change) return !frameShapeOf(frame)
  return (
    ('set' in change && !frameAllows(project, 'resize', ref)) ||
    ('removeLine' in change && !frameAllows(project, 'remove-line', ref)) ||
    ('make' in change && !frameAllows(project, 'from-selection', ref)) ||
    (('technique' in change || 'techniqueSettings' in change) && !frameAllows(project, 'technique', ref)) ||
    // Its own passes, offered or not: a retired Technique's settings still change.
    ('technique' in change && change.technique !== frame.technique && !techniquesOf(frame).includes(change.technique))
  )
}

/** `centre` is a point of the Table. */
function customSheet(project: Project, shape: FrameShapeId, settings: FrameSettings, centre: TablePoint, quarterTurns: QuarterTurns | undefined, woven: Weave | undefined, ref: FrameRef): FrameSheet & { centre: TablePoint } {
  const weave = weaveOf(woven ?? { technique: frameShapeOf({ shape })!.techniques[0] })
  const cell = cellOf(project, weave, ref)
  const read = settingsOf({ shape, settings, ...weave })!
  const { rows, columns } = customFrameSize(shape, read, quarterTurns, weave, cell)
  return { centre: { ...centre }, rows, columns, beads: {}, ...weave, shape, settings: read, ...(quarterTurns ? { quarterTurns } : {}) }
}

/** The layer's Bead says how many a Looped fringe's loop holds. */
function customGeometry(project: Project, sheet: FrameSheet, ref: FrameRef): LayerGeometry {
  return frameGeometry({ ...sheet, cell: cellOf(project, sheet, ref) })
}

/** As the Frame's own Technique lays its Bead: the Project may hold no such Frame yet, or one woven otherwise. */
function cellOf(project: Project, { technique }: Weave, ref: FrameRef): BeadCell | undefined {
  return beadCell(beadOfLayer(project, ref).bead, technique)
}

/** Left out, the Weave is the first Technique the shape supports. */
type CustomPlacement = { shape: FrameShapeId; centre: GridPosition; beads?: BeadMap; weave?: Weave; quarterTurns?: QuarterTurns } & ({ size: number } | { settings: FrameSettings })

/** The Canvas keeps every bead. */
function placedCustomFrame(project: Project, placement: CustomPlacement, ref: FrameRef): Project {
  const { shape, centre, beads = {}, weave } = placement
  const turns = (placement.quarterTurns ?? quarterTurnOf(project) / 90) as QuarterTurns
  const settings = 'settings' in placement ? placement.settings : { [sizeSettingOf({ shape })!.id]: placement.size }
  const sheet = customSheet(project, shape, settings, tablePointOf(project, centre), turns || undefined, weave, ref)
  return touchFrameSheet(project, { ...sheet, angle: 90 * turns, beads: beadsOn(beads, customGeometry(project, sheet, ref)), rowProgress: 0 }, { anew: true, frame: ref })
}

/** Beads with no position in the layout fold, kept by their position's name, until a layout has it again. */
function resettled<T extends FrameSheet & { centre: TablePoint }>(project: Project, frame: T, settings: FrameSettings, quarterTurns: QuarterTurns | undefined, _before: Project, ref: FrameRef): Omit<T, 'quarterTurns' | 'folded'> & FrameSheet {
  const sheet = customSheet(project, frame.shape!, settings, frame.centre, quarterTurns, heldWeave(project, ref), ref)
  const { quarterTurns: _turned, folded: _folded, ...rest } = frame
  const geometry = customGeometry(project, sheet, ref)
  return { ...rest, ...sheet, ...refoldSheet(frame, (position) => geometry.hasPosition(position)) }
}

/** All four where it grew about its centre (Alt). */
function movedEdges(frame: Pick<Rect, 'rows' | 'columns'>, asked: Rect): FrameEdge[] {
  const moved: Record<FrameEdge, boolean> = { top: asked.row !== 0, bottom: asked.row + asked.rows !== frame.rows, left: asked.column !== 0, right: asked.column + asked.columns !== frame.columns }
  return FRAME_EDGES.filter((edge) => moved[edge])
}

/** On each side a handle moved only that edge goes, the one across staying where it was on the Table; along the
 * other, or where both went, its centre stays. */
function keptEdges<T extends FrameSheet & { centre: TablePoint }>(project: Project, before: FrameSheet & { centre: TablePoint }, sheet: T, edges: readonly FrameEdge[], ref: FrameRef): T {
  const [was, now] = [extentMmOf(project, ref, before), extentMmOf(project, ref, sheet)]
  const kept = (centre: number, from: number, to: number, first: boolean, last: boolean) => (first === last ? centre : first ? centre + from / 2 - to / 2 : centre - from / 2 + to / 2)
  const [x, y] = [
    kept(before.centre.x, was.x, now.x, edges.includes('left'), edges.includes('right')),
    kept(before.centre.y, was.y, now.y, edges.includes('top'), edges.includes('bottom')),
  ]
  return { ...sheet, centre: { x, y } }
}

/** A round shape packs by its Bead, so its rectangle follows round its own centre, every bead keeping its name and
 * color. `after` itself without a Frame shape, or where it lies as before. */
export function relaidInBead(before: Project, after: Project, ref: FrameRef): Project {
  const frame = frameById(after, ref)
  if (!frame || !frameShapeOf(frame)) return after
  const sheet = resettled(after, frame, frame.settings ?? {}, frame.quarterTurns, before, ref)
  const depth = (project: Project) => frameWeave(project, ref).cell?.aspect
  return depth(before) === depth(after) && sameFrame(frame, sheet) ? after : withFrameSheet(after, sheet, { frame: ref })
}

/** Every bead keeps its name, so it turns with its panel. None for a Frame without a Frame shape. */
export function turnedCustomFrame(project: Project, ref: FrameRef): Project | undefined {
  const frame = frameById(project, ref)
  if (!frame || !frameShapeOf(frame)) return undefined
  const turns = ((frame.quarterTurns ?? 0) + 1) % 4
  return touchFrameSheet(project, resettled(project, frame, frame.settings ?? {}, turns === 0 ? undefined : (turns as QuarterTurns), project, ref), { frame: ref })
}

function beadsOn(beads: BeadMap, geometry: LayerGeometry): BeadMap {
  const gone: BeadChange[] = []
  forEachBead(beads, (row, column) => {
    if (!geometry.hasPosition({ row, column })) gone.push({ row, column, color: null })
  })
  return withColors(beads, gone)
}

/** The Canvas keeps every bead, hidden under the Frame. A Frame there before keeps its id, Letters switch, Row
 * progress and Bead (`inCanvasBead`: the Canvas's, for a Frame in a Bead of another size). */
function madeFrame(project: Project, rectangle: Rect, inCanvasBead = false, ref: FrameRef): Project {
  const previous = frameById(project, ref)
  const copied = beadsInFrame(shownBeads(project), rectangle)
  const framed = keptLayer(withFrameMadeOn(withFrameSheet(project, undefined, { frame: ref }), rectangle, ref), previous, inCanvasBead, ref)
  return withLayer(framed, ref, { beads: shiftedBeads(copied, -rectangle.row, -rectangle.column), ...(previous?.name ? { name: previous.name } : {}) })
}

/** Its id, Bead, Letters switch and Row progress, the count kept inside it; the Bead it was made in where
 * `inCanvasBead`. */
function keptLayer(project: Project, previous: FrameLayer | undefined, inCanvasBead: boolean, ref: FrameRef): Project {
  const made = frameById(project, ref)
  if (!previous || !made) return project
  const { beadId, bead } = made
  const ownBead = inCanvasBead ? { beadId, ...(bead ? { bead } : {}) } : {}
  return withFrameSheet(project, { ...made, ...frameIdentity(previous), ...ownBead, rowProgress: clampProgress(previous.rowProgress, made) }, { frame: ref })
}

/** The Canvas keeps every bead. */
function placedFrame(project: Project, place: FramePlacement, ref: FrameRef): Project {
  const { rows, columns } = place.frame
  const turns = place.quarterTurns ?? quarterTurnOf(project) / 90
  const sheet = { centre: tablePointOf(project, place.centre), rows, columns, angle: 90 * turns, ...weaveOf(place.weave), ...(turns ? { quarterTurns: turns as QuarterTurns } : {}) }
  const frame = { ...sheet, beads: place.beads ? beadsOn(place.beads, frameGeometry(sheet)) : {} }
  return touchFrameSheet(project, { ...frame, rowProgress: 0 }, { anew: true, frame: ref })
}

/** The smallest of its shape that covers `rectangle`, turned and woven as it was. The beads you see there are copied
 * onto its layout, each as a Paste lands it. It stays the same layer. */
function madeCustomFrame(project: Project, rectangle: Rect, ref: FrameRef): Project {
  const frame = frameById(project, ref)!
  const settings = sizedSettings({ ...frame, cell: cellOf(project, frame, ref) }, coveringSize(project, frame, rectangle, ref), 'cover')!
  const sheet = customSheet(project, frame.shape!, settings, canvasRectCentre(project, rectangle), frame.quarterTurns, heldWeave(project, ref), ref)
  const framed = withFrameSheet(project, { ...sheet, ...frameIdentity(frame) }, { frame: ref })
  const under = coversOf(framed).find((cover) => cover.ref === ref)!.frame
  const copied: (GridPosition & { color: string })[] = []
  forEachBead(beadsInFrame(shownBeads(project), under), (row, column, color) => copied.push({ row: row - under.row, column: column - under.column, color }))
  const made = withLayer(framed, ref, { beads: withColors({}, copiedOntoLayout(layerSheet(framed, ref), copied)) })
  return frame.name === undefined ? made : withFrameSheet(made, { ...frameById(made, ref)!, name: frame.name }, { frame: ref })
}

/** On the Table. */
function coveringSize(project: Project, weave: Weave, rectangle: Rect, ref: FrameRef): { rows: number; columns: number } {
  const wanted = canvasRectExtent(project, rectangle)
  const reach = (rows: number, columns: number) => extentMmOf(project, ref, { ...weave, rows, columns })
  let rows = 1
  while (reach(rows, 1).y < wanted.y - 1e-6) rows += 1
  let columns = 1
  while (reach(1, columns).x < wanted.x - 1e-6) columns += 1
  return { rows, columns }
}

/** Undefined for a position on the removed line. */
function shiftedByLine(area: Rect, line: AreaLine, position: GridPosition): GridPosition | undefined {
  if (!frameContains(area, position)) {
    return position
  }
  const relative = line.axis === 'row' ? position.row - area.row : position.column - area.column
  if (relative === line.index) {
    return undefined
  }
  if (relative > line.index) {
    return {
      row: line.axis === 'row' ? position.row - 1 : position.row,
      column: line.axis === 'column' ? position.column - 1 : position.column,
    }
  }
  return position
}

/** The line runs on beyond the sheet's edge, so Folded beads shift too. */
function shiftedAcrossLine(line: AreaLine, position: GridPosition): GridPosition | undefined {
  const along = line.axis === 'row' ? position.row : position.column
  if (along === line.index) return undefined
  if (along < line.index) return position
  return line.axis === 'row' ? { row: position.row - 1, column: position.column } : { row: position.row, column: position.column - 1 }
}

export function beadsWithoutLine(beads: BeadMap, area: Rect, line: AreaLine): BeadMap {
  const result: BeadMap = {}
  forEachBead(beads, (row, column, color) => {
    const to = shiftedByLine(area, line, { row, column })
    if (!to) {
      return
    }
    result[to.row] ??= {}
    result[to.row]![to.column] = color
  })
  return result
}

/** Row progress belongs to the Frame, so this is allowed at any time. */
export function changeCanvasWeave(project: Project, change: WeaveChange): Project {
  return withWeave(project, 'canvas', change)
}

/** A Custom frame is first taken off with its beads, so the new one is rectangular. */
export function framedAround(project: Project, frame: Rect, ref: FrameRef): FrameChangeResult {
  if (!frameById(project, ref)?.shape) return changeFrame(project, { make: frame }, ref)
  const refused = frameChangeRefusal(project, { make: frame }, ref)
  if (refused) return { kind: 'refused', reason: refused }
  const removed = changeFrame(project, { remove: true }, ref)
  if (removed.kind !== 'changed') return removed
  const made = changeFrame(removed.project, { make: frame }, ref)
  return made.kind === 'unchanged' ? removed : made
}
