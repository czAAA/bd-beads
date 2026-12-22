import { frameIdIn } from './frameId'
import { nextTick } from 'vue'
import { CANVAS_HOLD_MS } from '../domain/hold'
import { beadColorAt } from '../domain/layerBeads'
import { projectDimensions } from '../domain/projectExtent'
import { rowProgressOf, rowProgressOn } from '../domain/rowProgress'
import type { VueWrapper } from '@vue/test-utils'
import ProjectSurface from '../components/canvas/ProjectSurface.vue'
import { isFrameLayer, type GridPosition, type PreviewCell, type Rotation } from '../domain/grid'
import type { Technique, TechniqueSettings } from '../domain/weave'
import { stampCells, type PasteStamp, type Selection } from '../domain/selection'
import { OPEN_SPACE } from '../rendering/space'
import type { RulerLabel } from '../rendering/rulers'
import { surfaceView } from '../rendering/surfaceView'
import { frameGrid } from './frameGrid'
import { frameOf } from '../domain/layerRecord'
import { canvasWeave, placedFrame } from '../domain/layerWeave'
import { frameBeadOnCanvas } from '../domain/sheets'
import { CELL_SIZE_PX } from '../rendering/cellSize'

// jsdom does no layout, so a bead is found by its coordinates and hit-tested as for a real pointer (pointToBead);
// results are read from the props the surface is handed. A bead is named by position (a `layer` naming a Frame is a
// Frame's) or index.
export type BeadAt = number | GridPosition

type Anywhere = VueWrapper<never> | VueWrapper

function surfaceRoot(wrapper: Anywhere) {
  const root = wrapper.find('[data-testid="project-surface"]')
  if (!root.exists()) {
    throw new Error('No Project is drawn: there is no surface to press')
  }
  return root
}

function surface(wrapper: Anywhere) {
  return wrapper.findComponent(ProjectSurface)
}

export function drawnProject(wrapper: Anywhere) {
  return surface(wrapper).props('project')
}

function positionOf(wrapper: Anywhere, at: BeadAt): GridPosition {
  if (typeof at !== 'number') {
    return at
  }
  const { columns } = projectDimensions(drawnProject(wrapper), frameIdIn(drawnProject(wrapper)))
  return { row: Math.floor(at / columns), column: at % columns }
}

/** For a surface at the corner of the page, whichever Technique, zoom, rotation and scroll. */
export function beadPoint(wrapper: Anywhere, at: BeadAt): { clientX: number; clientY: number } {
  const root = surfaceRoot(wrapper)
  const technique = root.attributes('data-technique') as Technique
  const techniqueSettings = JSON.parse(root.attributes('data-technique-settings') ?? '{}') as TechniqueSettings
  const rotation = Number(root.attributes('data-rotation')) as Rotation
  const zoom = Number(root.attributes('data-zoom'))
  const scrollX = Number(root.attributes('data-scroll-x'))
  const scrollY = Number(root.attributes('data-scroll-y'))
  const { row, column, layer } = positionOf(wrapper, at)
  // A Frame bead is aimed at where the Frame lays it: a Custom frame's round and place are no Canvas position.
  const project = drawnProject(wrapper)
  const onFrame = isFrameLayer(layer) && frameOf(project) ? { cell: canvasWeave(project).cell, frame: placedFrame(project, frameIdIn(project)), frameLayer: frameIdIn(project) } : {}

  const view = surfaceView({ space: OPEN_SPACE, technique, techniqueSettings, ...onFrame, rotation, zoom, scroll: { x: scrollX, y: scrollY } })
  // A Frame's cell lies where the Table puts it over the Canvas (spec 1234): aimed at through the Canvas's own view.
  const onCanvas = isFrameLayer(layer) ? frameBeadOnCanvas(project, layer, { row, column }) : undefined
  const point = onCanvas ? view.gridToPoint(onCanvas.x * CELL_SIZE_PX, onCanvas.y * CELL_SIZE_PX) : view.beadToPoint({ row, column }, onFrame.frame ? frameIdIn(project) : undefined)
  return { clientX: point.x, clientY: point.y }
}

// Whether the press is released is up to the test, as it is up to a hand.
export async function pressBead(wrapper: Anywhere, at: BeadAt, options: { pointerType?: string } = {}): Promise<void> {
  await surfaceRoot(wrapper).trigger('pointerdown', {
    ...beadPoint(wrapper, at),
    button: 0,
    buttons: 1,
    isPrimary: true,
    ...(options.pointerType ? { pointerType: options.pointerType } : {}),
  })
}

/** Opens the Radial toolbox there. */
export async function rightClickBead(wrapper: Anywhere, at: BeadAt): Promise<void> {
  const point = beadPoint(wrapper, at)
  await surfaceRoot(wrapper).trigger('pointerdown', { ...point, button: 2, buttons: 2, isPrimary: true })
  await surfaceRoot(wrapper).trigger('pointerup', { ...point, button: 2, buttons: 0, isPrimary: true })
}

/** Stamped `at` ms by the event's own time, which decides a hold. */
export async function sendStamped(wrapper: Anywhere, type: string, at: number, init: PointerEventInit): Promise<void> {
  const event = new PointerEvent(type, { bubbles: true, cancelable: true, ...init })
  Object.defineProperty(event, 'timeStamp', { value: 1000 + at })
  surfaceRoot(wrapper).element.dispatchEvent(event)
  await nextTick()
}

/** Opens the Radial toolbox there in Mouse mode. */
export async function holdBead(wrapper: Anywhere, at: BeadAt): Promise<void> {
  const finger = { ...beadPoint(wrapper, at), button: 0, pointerType: 'touch', isPrimary: true }
  await sendStamped(wrapper, 'pointerdown', 0, { ...finger, buttons: 1 })
  await sendStamped(wrapper, 'pointerup', CANVAS_HOLD_MS, finger)
}

/** `{ buttons: 1 }` continues a stroke; none is a plain hover. */
export async function hoverBead(wrapper: Anywhere, at: BeadAt, options: { buttons?: number; pointerType?: string } = {}): Promise<void> {
  await surfaceRoot(wrapper).trigger('pointermove', {
    ...beadPoint(wrapper, at),
    buttons: options.buttons ?? 0,
    ...(options.pointerType ? { pointerType: options.pointerType } : {}),
  })
}

export async function leaveSurface(wrapper: Anywhere): Promise<void> {
  await surfaceRoot(wrapper).trigger('pointerleave')
}

/** Null while it is empty. */
export function beadColor(wrapper: Anywhere, at: BeadAt): string | null {
  const { row, column } = positionOf(wrapper, at)
  return beadColorAt(drawnProject(wrapper), row, column)
}

export function beadColors(wrapper: Anywhere): (string | null)[][] {
  return frameGrid(drawnProject(wrapper)).map((cells) => cells.map((cell) => cell.color))
}

function selection(wrapper: Anywhere): Selection | undefined {
  return surface(wrapper).props('selection')
}

export function selectedBeadCount(wrapper: Anywhere): number {
  const marked = selection(wrapper)
  if (!marked) {
    return 0
  }
  const { rows, columns } = projectDimensions(drawnProject(wrapper), frameIdIn(drawnProject(wrapper)))
  return (
    Math.max(0, Math.min(marked.top + marked.rows, rows) - marked.top) *
    Math.max(0, Math.min(marked.left + marked.columns, columns) - marked.left)
  )
}

// A bead with no color is drawn as a plain outline and is left out.
export function previewedBeads(wrapper: Anywhere): (GridPosition & { color: string })[] {
  const stamp: PasteStamp | undefined = surface(wrapper).props('previewStamp')
  const cells: PreviewCell[] = [...(surface(wrapper).props('previewCells') ?? []), ...(stamp ? stampCells(stamp) : [])]
  const fallback = surface(wrapper).props('previewColor')
  return cells.flatMap((cell) => {
    const color = cell.color ?? fallback
    return color ? [{ row: cell.row, column: cell.column, color }] : []
  })
}

/** Kept while the Radial toolbox is open on it. */
export function outlinedBead(wrapper: Anywhere): GridPosition | undefined {
  return surface(wrapper).props('outlinedCell')
}

// The rows behind the pointer are finished, dimmed; the one at it is outlined.
export function rowProgressView(wrapper: Anywhere) {
  const project = drawnProject(wrapper)
  const enabled = rowProgressOn(project, frameIdIn(project))
  const current = rowProgressOf(project, frameIdIn(project))
  return { enabled, current, finished: enabled ? current : 0, markerShown: enabled }
}

export function rulerNumbers(wrapper: Anywhere): RulerLabel[] {
  return surface(wrapper).vm.rulerLayout.labels
}

// `index` counts from 0, `edge` is start (left/top) or end (right/bottom, Frame only).
export async function pressRulerNumber(wrapper: Anywhere, axis: 'row' | 'column', index: number, edge: 'start' | 'end' = 'start'): Promise<void> {
  const matches = rulerNumbers(wrapper)
    .filter((label) => label.axis === axis && label.index === index)
    .sort((a, b) => (axis === 'row' ? a.x - b.x : a.y - b.y))
  const label = edge === 'start' ? matches[0] : matches.at(-1)
  if (!label || (edge === 'end' && matches.length < 2)) {
    throw new Error(`No ${edge} ${axis} ruler number ${index + 1} to press`)
  }
  await surfaceRoot(wrapper).trigger('pointerdown', { clientX: label.x, clientY: label.y, button: 0, buttons: 1 })
}
