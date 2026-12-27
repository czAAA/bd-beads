import { beadCopy, type Bead } from './beads'
import { nearestQuarterTurn, normalizedOrientation } from './canvasOrientation'
import type { BeadMap, FrameSheet } from './canvas'
import type { FrameId, FrameRef, Layer, Rotation } from './grid'
import { type Background, type CanvasLayer, type FrameLayer, type LayerFields, type Project } from './project'
import { beadCell, heldSettings, heldStaggerStart, withCell, type Weave } from './weave'

// The one way to read and write a layer: only this file knows where in the Project's list, the Canvas first, each one
// is (ADR 0079).

export interface LayerRecord {
  /** With the cell its Bead draws it in. */
  weave: Weave
  beadId: string
  /** Absent only for an id the catalog never had (ADR 0072). */
  bead?: Bead
  /** By its own positions: a Frame's counted from its first row and column. */
  beads: BeadMap
  /** The Canvas's is the Project's name; a Frame's is absent when unnamed. */
  name?: string
}

/** Each field given replaces the layer's, the rest stay. */
export interface LayerChange {
  /** A cell given is not stored, the Bead decides it. */
  weave?: Weave
  bead?: Bead
  beads?: BeadMap
  /** The Canvas's renames the Project; an empty one clears a Frame's. */
  name?: string
}

export type Layered = Pick<Project, 'layers'>

/** Layer0: the Project's name and its orientation are its own. */
export function canvasOf(project: Layered): CanvasLayer {
  return project.layers[0]
}

/** -1 for the Canvas, or a Frame the Project lacks. */
function frameIndex(project: Layered | undefined, frame: Layer): number {
  if (!project || frame === 'canvas') return -1
  return project.layers.findIndex((layer, index) => index > 0 && layer.id === frame)
}

/** Its own quarter turn on the Table, no `quarterTurns`. */
function heldFrame(project: Layered | undefined, frame: Layer): FrameLayer | undefined {
  const index = frameIndex(project, frame)
  return index > 0 ? (project!.layers[index] as FrameLayer) : undefined
}

/** With its own angle and centre on the Table and no `quarterTurns` (`frameById` has them), for what lays it on the
 * Table. */
export function heldFrameById(project: Layered, frame: Layer): FrameLayer | undefined {
  return heldFrame(project, frame)
}

/** So a Frame read twice from one Project is the same object. */
const readFrames = new WeakMap<Layered['layers'], Map<FrameLayer, FrameLayer>>()

/** With `quarterTurns` read from its own quarter turn on the Table: how its grid lies turned. None for the Canvas, a
 * Frame the Project lacks, or no Project open. */
export function frameById(project: Layered | undefined, frame: Layer): FrameLayer | undefined {
  const held = heldFrame(project, frame)
  if (!held) return undefined
  let known = readFrames.get(project!.layers)
  if (!known) {
    known = new Map()
    readFrames.set(project!.layers, known)
  }
  const found = known.get(held)
  if (found) return found
  // An explicit 0 is a Frame laid upright for an export (`withLaidTurn`): its angle is kept for what reads the turn.
  const turns = (held.quarterTurns === 0 ? 0 : nearestQuarterTurn(held.angle) / 90) as 0 | 1 | 2 | 3
  const { quarterTurns: _stale, ...rest } = held
  const read = turns === (held.quarterTurns ?? 0) ? held : turns ? { ...rest, quarterTurns: turns } : rest
  known.set(held, read)
  return read
}

/** The one place that reads a Frame by its place in the list, whose id every other call then names. */
export function frameOf(project: Layered | undefined): FrameLayer | undefined {
  const first = project && framesOf(project)[0]
  return first ? frameById(project, frameIdOf(first)) : undefined
}

/** What `firstFrameId` names in a Project with no Frame, so a read of it finds nothing. */
export const NO_FRAME = '' as FrameId

/** `NO_FRAME` in a Project with none. Only for what shows one Frame of the Project; every other call names the Frame
 * it acts on. */
export function firstFrameId(project: Layered | undefined): FrameId {
  const first = project && framesOf(project)[0]
  return first ? frameIdOf(first) : NO_FRAME
}

/** The Frame most recently painted on or changed, the first while none was, `NO_FRAME` in a Project with none. */
export function lastEditedFrameId(project: (Layered & { lastEditedFrame?: string }) | undefined): FrameId {
  const named = project?.lastEditedFrame && framesOf(project).find((frame) => frame.id === project.lastEditedFrame)
  return named ? frameIdOf(named) : firstFrameId(project)
}

/** The last Frame whose layer is not the very object it was before (a new Frame counts). The same Project where no
 * Frame changed. */
export function withLastEdited<T extends Project>(before: Layered, after: T): T {
  const was = new Map(framesOf(before).map((frame) => [frame.id, frame]))
  const changed = framesOf(after).filter((frame) => was.get(frame.id) !== frame)
  const last = changed.at(-1)
  if (!last) return after
  // Several changed at once (a Palette-wide change): the one already last edited stays.
  const kept = changed.find((frame) => frame.id === after.lastEditedFrame)
  const id = (kept ?? last).id
  return id === after.lastEditedFrame ? after : { ...after, lastEditedFrame: id }
}

/** The first Frame's, where one is laid in place, else a new one's. */
export function frameToLay(project: Layered): FrameId {
  const first = framesOf(project)[0]
  return first ? frameIdOf(first) : layerIds.frame()
}

/** In order, after the Canvas. */
export function framesOf(project: Layered): FrameLayer[] {
  return project.layers.slice(1) as FrameLayer[]
}

/** The first Frame, or the Canvas without one: whose Bead the Project is made in (ADR 0072). */
export function wovenLayerOf(project: Layered): Layer {
  const first = framesOf(project)[0]
  return first ? frameIdOf(first) : 'canvas'
}

/** The Last edited Frame, or the Canvas without one. */
export function openLayerOf(project: Layered & { lastEditedFrame?: string }): Layer {
  return framesOf(project).length > 0 ? lastEditedFrameId(project) : 'canvas'
}

/** The Canvas and the one Frame named: what Export, Beads needed and the thumbnail are given. The Project itself
 * where that is all it holds; the Canvas alone for a Frame it lacks. */
export function soloFrame<T extends Layered>(project: T, frame: Layer): T {
  const frames = framesOf(project)
  if (frames.length === 0 || (frames.length === 1 && frameIdOf(frames[0]!) === frame)) return project
  const kept = frames.filter((each) => frameIdOf(each) === frame)
  return { ...project, layers: [canvasOf(project), ...kept] }
}

export function frameIdOf(frame: Pick<FrameLayer, 'id'>): FrameId {
  return frame.id as FrameId
}

/** The same Project for a Frame it lacks. Not stamped. */
export function withFrameById(project: Project, frame: Layer, change: (held: FrameLayer) => FrameLayer): Project {
  const index = frameIndex(project, frame)
  if (index < 1) return project
  const layers = [...project.layers] as Project['layers']
  layers[index] = change(project.layers[index] as FrameLayer)
  return { ...project, layers }
}

const randomFrameId = (): FrameId => frameIdOf({ id: crypto.randomUUID() })

/** What names a new layer, unique within its Project. An object, so the tests' setup can put fixed ids in
 * (`src/unitSetup.ts`). */
export const layerIds = {
  canvas: (): string => crypto.randomUUID(),
  frame: randomFrameId,
}

/** One none of the Project's layers has, whichever id `layerIds` gives first. */
export function newFrameId(project: Layered): FrameId {
  const taken = new Set(project.layers.map((layer) => layer.id))
  let id = layerIds.frame()
  while (taken.has(id)) id = randomFrameId()
  return id
}

/** `techniqueSettings` is left out where it holds none. */
export function weaveOf({ technique, techniqueSettings, staggerStart }: Weave): Weave {
  const settings = heldSettings(technique, techniqueSettings)
  const start = heldStaggerStart({ technique, techniqueSettings: settings, staggerStart })
  return { technique, ...(Object.keys(settings).length > 0 ? { techniqueSettings: settings } : {}), ...(start ? { staggerStart: start } : {}) }
}

/** What a new Weave is written over. */
export function unwoven<T extends Partial<Weave>>(record: T): Omit<T, 'techniqueSettings' | 'staggerStart'> {
  const { techniqueSettings: _settings, staggerStart: _start, ...rest } = record
  return rest
}

/** None for a Frame the Project lacks. */
function heldLayer(project: Layered, layer: Layer): LayerFields | undefined {
  return layer === 'canvas' ? canvasOf(project) : heldFrame(project, layer)
}

/** With the cell its Bead draws it in (ADR 0068); none for a Frame the Project lacks. */
export function weaveOfLayer(project: Layered, layer: 'canvas'): Weave
export function weaveOfLayer(project: Layered, layer: Layer): Weave | undefined
export function weaveOfLayer(project: Layered, layer: Layer): Weave | undefined {
  const held = heldLayer(project, layer)
  return held && withCell(weaveOf(held), beadCell(held.bead, held.technique))
}

/** None for a Frame the Project lacks. */
export function layerOf(project: Layered, layer: 'canvas'): LayerRecord
export function layerOf(project: Layered, layer: Layer): LayerRecord | undefined
export function layerOf(project: Layered, layer: Layer): LayerRecord | undefined {
  const held = heldLayer(project, layer)
  if (!held) {
    return undefined
  }
  const { name } = held as LayerFields & { name?: string }
  return { weave: weaveOfLayer(project, layer)!, beadId: held.beadId, ...beadOfLayer(project, layer), beads: held.beads, ...(name ? { name } : {}) }
}

/** Not stamped as a change: the caller does that, as a change of view is not. The same Project without that Frame. */
export function withLayer(project: Project, layer: Layer, change: LayerChange): Project {
  const held = heldLayer(project, layer)
  if (!held) {
    return project
  }
  const { weave, bead, beads, name } = change
  const rewoven = withBead({ ...(weave ? { ...unwoven(held), ...weaveOf(weave) } : held), ...(beads ? { beads } : {}) }, bead)
  if (layer === 'canvas') {
    return { ...project, layers: [{ ...(rewoven as CanvasLayer), ...(name !== undefined ? { name } : {}) }, ...framesOf(project)] }
  }
  const { name: previous, ...frame } = rewoven as FrameLayer
  const kept = name ?? previous
  return withFrameById(project, layer, () => ({ ...frame, ...(kept ? { name: kept } : {}) }))
}

function mapLayers(layers: Project['layers'], change: <T extends LayerFields>(layer: T) => T): Project['layers'] {
  return [change(layers[0]), ...framesOf({ layers }).map(change)]
}

function withBead<T extends LayerFields>(layer: T, bead: Bead | undefined): T {
  return bead ? { ...layer, beadId: bead.id, bead: beadCopy(bead) } : layer
}

/** Not stamped. */
export function withCanvas(project: Project, change: Partial<CanvasLayer>): Project {
  return { ...project, layers: [{ ...canvasOf(project), ...change }, ...framesOf(project)] }
}

/** Only for frameSheet.ts (`withFrameSheet`). Removes the Frame without a sheet; one the Project lacks is added
 * after the others. The sheet's `centre` is in mm on the Table; a Frame laid anew with none lies at the Table's
 * origin. */
export function laidFrameSheet(project: Project, sheet: (FrameSheet & Partial<FrameLayer>) | undefined, { anew = false, frame }: { anew?: boolean; frame: FrameRef }): Project {
  const canvas = canvasOf(project)
  const index = frameIndex(project, frame)
  if (!sheet) {
    return index > 0 ? { ...project, layers: project.layers.filter((_layer, at) => at !== index) as Project['layers'] } : project
  }
  const held = heldFrame(project, frame)
  const placed = anew ? undefined : held
  // A Frame named by an id the Project lacks is made with that id.
  const id = frame
  const kept = held ? frameIdentity(held) : { ...frameIdentity({ ...canvas, rowProgress: 0 }), id }
  const { cell: _cell, quarterTurns, angle: given, centre, ...laid } = sheet
  // A Frame laid anew lies as the sheet says, else as the Canvas does; a changed one turns by the quarters its sheet
  // adds.
  const turned = 90 * ((quarterTurns ?? 0) - (placed ? (frameById(project, frame)!.quarterTurns ?? 0) : 0))
  const angle = normalizedOrientation(placed ? placed.angle + turned : (given ?? canvas.orientation))
  // A Frame laid upright for an export keeps being (see frameById).
  const upright = placed?.quarterTurns === 0 && !quarterTurns ? { quarterTurns: 0 as const } : {}
  const made = { ...kept, ...laid, ...upright, angle, centre: centre ?? placed?.centre ?? { x: 0, y: 0 } }
  return index > 0 ? withFrameById(project, frame, () => made) : { ...project, layers: [...project.layers, made] }
}

/** No sheet is laid. The same Project without that Frame. Not stamped. */
export function withFrameFields(project: Project, change: Partial<Pick<FrameLayer, 'angle' | 'centre' | 'rowProgress' | 'rowStart'>>, frame: FrameRef): Project {
  return withFrameById(project, frame, (held) => ({ ...held, ...change }))
}

/** What a Frame made anew in place of another keeps (ADR 0079). */
export function frameIdentity({ id, beadId, bead, background, letters, rowMarks, colorCounts, beadOrder, rowProgress }: Omit<FrameLayer, keyof FrameSheet | 'angle' | 'centre'> & LayerFields): Omit<FrameLayer, keyof FrameSheet | 'angle' | 'centre'> {
  return {
    id,
    beadId,
    ...(bead ? { bead } : {}),
    ...(background !== undefined ? { background } : {}),
    ...(letters ? { letters: true } : {}),
    ...(rowMarks === false ? { rowMarks } : {}),
    ...(colorCounts === false ? { colorCounts } : {}),
    ...(beadOrder ? { beadOrder } : {}),
    rowProgress,
  }
}

/** Its quarter turn on the Table and the Table turn, in degrees, any angle; none with no Project open. The Canvas's
 * own quarter turn is `canvasOf(project).orientation`. */
export function orientationOf(project: Layered): number
export function orientationOf(project: Layered | undefined): number | undefined
export function orientationOf(project: Layered | undefined): number | undefined {
  return project && normalizedOrientation(canvasOf(project).orientation + (canvasOf(project).tableTurn ?? 0))
}

/** What the Canvas is drawn, exported and measured as seen at, whatever the Table turn. */
export function quarterTurnOf(project: Layered): Rotation {
  return nearestQuarterTurn(canvasOf(project).orientation)
}

/** Its file's name too. */
export function projectNameOf(project: Layered): string {
  return canvasOf(project).name
}

/** The Canvas's letters its beads and the Palette's swatches, a Frame's its own beads. Off for a Frame the Project
 * lacks. */
export function lettersOn(project: Layered, layer: Layer): boolean {
  return heldLayer(project, layer)?.letters === true
}

/** A switch saved with the layer; `undefined` puts it back to what it is with nothing saved. The same Project for a
 * Frame it lacks. Not stamped, no Undo step. */
function withSwitch<K extends 'letters' | 'rowMarks' | 'colorCounts' | 'beadOrder'>(project: Project, layer: Layer, name: K, value: LayerFields[K]): Project {
  const held = heldLayer(project, layer)
  if (!held || held[name] === value) return project
  const set = <T extends LayerFields>(own: T): T => {
    if (own !== held) return own
    const { [name]: _was, ...rest } = own
    return (value === undefined ? rest : { ...rest, [name]: value }) as T
  }
  return { ...project, layers: mapLayers(project.layers, set) }
}

export const withLetters = (project: Project, layer: Layer, on: boolean): Project => withSwitch(project, layer, 'letters', on ? true : undefined)

/** On unless set off, and for a Frame the Project lacks. */
export const rowMarksOn = (project: Layered, layer: Layer): boolean => heldLayer(project, layer)?.rowMarks !== false

export const withRowMarks = (project: Project, layer: Layer, on: boolean): Project => withSwitch(project, layer, 'rowMarks', on ? undefined : false)

/** On unless set off; off while the row marks are hidden, whatever is saved. */
export const colorCountsOn = (project: Layered, layer: Layer): boolean => rowMarksOn(project, layer) && heldLayer(project, layer)?.colorCounts !== false

export const withColorCounts = (project: Project, layer: Layer, on: boolean): Project => withSwitch(project, layer, 'colorCounts', on ? undefined : false)

/** Off unless set on, and while the row marks are hidden, whatever is saved. */
export const beadOrderOn = (project: Layered, layer: Layer): boolean => rowMarksOn(project, layer) && heldLayer(project, layer)?.beadOrder === true

export const withBeadOrder = (project: Project, layer: Layer, on: boolean): Project => withSwitch(project, layer, 'beadOrder', on ? true : undefined)

/** Each layer's switches as `now` has them, which no Undo step holds. */
export function withSwitchesOf(project: Project, now: Project): Project {
  const layers: Layer[] = ['canvas', ...framesOf(now).map(frameIdOf)]
  return layers.reduce((kept, layer) => {
    const { letters, rowMarks, colorCounts, beadOrder } = heldLayer(now, layer)!
    const marked = withSwitch(withSwitch(kept, layer, 'letters', letters), layer, 'rowMarks', rowMarks)
    return withSwitch(withSwitch(marked, layer, 'colorCounts', colorCounts), layer, 'beadOrder', beadOrder)
  }, project)
}

/** A Frame's counted from its first row and column; none for a Frame the Project lacks. */
export function beadsOfLayer(project: Layered, layer: 'canvas'): BeadMap
export function beadsOfLayer(project: Layered, layer: Layer): BeadMap | undefined
export function beadsOfLayer(project: Layered, layer: Layer): BeadMap | undefined {
  return heldLayer(project, layer)?.beads
}

/** A Frame the Project lacks reads the Canvas's. */
export function beadOfLayer(project: Layered, layer: Layer): Pick<LayerRecord, 'bead'> {
  const held = heldLayer(project, layer) ?? canvasOf(project)
  return held.bead ? { bead: held.bead } : {}
}

/** A Frame the Project lacks reads the Canvas's. */
export function beadIdOfLayer(project: Layered, layer: Layer): string {
  return (heldLayer(project, layer) ?? canvasOf(project)).beadId
}

/** Without the cell its Bead draws it in, for a reader that counts positions as the bare Weave does. None for a
 * Frame the Project lacks. */
export function heldWeave(project: Layered, layer: 'canvas'): Weave
export function heldWeave(project: Layered, layer: Layer): Weave | undefined
export function heldWeave(project: Layered, layer: Layer): Weave | undefined {
  const held = heldLayer(project, layer)
  return held && weaveOf(held)
}

/** None for one saved before it had one, which shows the device's last pick, or for a Frame the Project lacks. */
export function backgroundOf(project: Layered, layer: Layer): Background | undefined {
  return heldLayer(project, layer)?.background
}

/** A view, so not stamped and no Undo step. The same Project without that Frame. */
export function withBackground(project: Project, layer: Layer, background: Background): Project {
  if (!heldLayer(project, layer)) return project
  const set = <T extends LayerFields>(held: T): T => ({ ...held, background })
  return layer === 'canvas' ? { ...project, layers: [set(canvasOf(project)), ...framesOf(project)] } : withFrameById(project, layer, set)
}

/** Only layers that have none: a new Project starts on the device's last pick, and keeps it on every device. Not
 * stamped. */
export function withStartBackground(project: Project, start: Background): Project {
  if (project.layers.every((layer) => layer.background !== undefined)) return project
  const fill = <T extends LayerFields>(layer: T): T => (layer.background === undefined ? { ...layer, background: start } : layer)
  return { ...project, layers: mapLayers(project.layers, fill) }
}
