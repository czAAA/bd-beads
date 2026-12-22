// From 19 November to 13 January.
import file from '../../docs/design/system/components/Homepage/winter-charms.json'
import { beadsFromColors } from '../domain/canvas'
import { createProject } from '../domain/createProject'
import { withLayer, firstFrameId } from '../domain/layerRecord'
import type { Project } from '../domain/project'
import type { Technique } from '../domain/weave'
import { CELL_SIZE_PX } from '../rendering/cellSize'
import { spaceOf } from '../rendering/space'
const FIRST_NOVEMBER_DAY = 19
const LAST_JANUARY_DAY = 13
/** As `Date.getMonth` counts from January's 0. */
const [JANUARY, NOVEMBER, DECEMBER] = [0, 10, 11]

/** By the device's date; `?winter` previews it in the dev build alone. */
export function winterShown(today: Date, search: string, dev: boolean): boolean {
  if (dev && new URLSearchParams(search).has('winter')) return true
  const month = today.getMonth()
  const date = today.getDate()
  return (
    month === DECEMBER ||
    (month === NOVEMBER && date >= FIRST_NOVEMBER_DAY) ||
    (month === JANUARY && date <= LAST_JANUARY_DAY)
  )
}

export type Side = 'left' | 'right'

/** `out` is a share of the black beside the box, 0 at the box; `down` a share of the screen's height; `turn` degrees
 * clockwise; a mark's `size` px at 1440. The small ones, for black too narrow for the ten, lie across the box's
 * edge, `down` the drawing area. */
export interface WinterLayout {
  charms: { id: string; side: Side; out: number; down: number; turn: number; size: number }[]
  small: { id: string; side: Side; down: number; turn: number; size: number }[]
  marks: { side: Side; out: number; down: number; size: number; large: boolean }[]
}

/** In CSS px. The bead is `--winter-charm-bead` × `--homepage-scale`. */
export interface WinterRoom {
  width: number
  height: number
  box: { left: number; right: number }
  drawing: { top: number; bottom: number }
  bead: number
  scale: number
  clear: number
  least: number
  drift: number
  small: { clear: number; reach: number; leastBead: number }
}

/** Its middle, its bead in px (its size and any shrinking counted), and whether it lies over the box's edge, drawn
 * above the box. */
export interface PlacedCharm {
  id: string
  side: Side
  x: number
  y: number
  bead: number
  turn: number
  over: boolean
}

/** Its middle, and its size in px. */
export interface PlacedMark {
  side: Side
  x: number
  y: number
  size: number
  large: boolean
}

/** In bead widths, across and down. */
type CharmSizes = Readonly<Record<string, { width: number; height: number }>>

/** Under this a charm is left out. */
const LEAST_SHRINK = 0.6
const HALF_TURN_DEGREES = 180

/** The ten whole on the black where it holds them, else the small ones across the box's edge; the marks at their
 * places, cut at the edge as it comes. */
export function placeWinter(
  room: WinterRoom,
  layout: WinterLayout = WINTER_LAYOUT,
  sizes: CharmSizes = charmSizes(),
): { charms: PlacedCharm[]; marks: PlacedMark[] } {
  const black = { left: room.box.left, right: room.width - room.box.right }
  const middleX = (side: Side, out: number) =>
    side === 'left' ? room.box.left - out * black.left : room.box.right + out * black.right
  const marks = layout.marks.map(({ side, out, down, size, large }) => ({
    side,
    x: middleX(side, out),
    y: down * room.height,
    size: size * room.scale,
    large,
  }))
  const wide = black.left >= room.least && black.right >= room.least
  return { charms: wide ? placeTen(room, layout, sizes, middleX) : placeSmall(room, layout, sizes), marks }
}

/** In px at a bead, its angle counted. */
function halves(beads: { width: number; height: number }, bead: number, turn: number) {
  const angle = (turn * Math.PI) / HALF_TURN_DEGREES
  const [cos, sin] = [Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))]
  return {
    halfWidth: ((beads.width * cos + beads.height * sin) * bead) / 2,
    halfHeight: ((beads.width * sin + beads.height * cos) * bead) / 2,
  }
}

/** Each whole on the black, clear of the box and the screen's edge with its angle and drift counted, shrunk to fit. */
function placeTen(room: WinterRoom, layout: WinterLayout, sizes: CharmSizes, middleX: (side: Side, out: number) => number): PlacedCharm[] {
  return layout.charms.flatMap(({ id, side, out, down, turn, size }) => {
    const beads = sizes[id]
    if (!beads) return []
    const x = middleX(side, out)
    const y = down * room.height
    const bead = room.bead * size
    const { halfWidth, halfHeight } = halves(beads, bead, turn)
    const [inner, outer] = side === 'left' ? [room.box.left, 0] : [room.box.right, room.width]
    const across = Math.min(Math.abs(x - inner), Math.abs(outer - x)) - room.clear
    const upDown = Math.min(y, room.height - y) - room.clear - room.drift
    const fit = Math.min(1, across / halfWidth, upDown / halfHeight)
    return fit < LEAST_SHRINK ? [] : [{ id, side, x, y, bead: bead * fit, turn, over: false }]
  })
}

/** Each from the clear off the screen's edge to the reach over the box, on the drawing area's height clear of the
 * strip and the bar, shrunk to fit and left out under the least bead. */
function placeSmall(room: WinterRoom, layout: WinterLayout, sizes: CharmSizes): PlacedCharm[] {
  const { clear, reach, leastBead } = room.small
  const across = {
    left: [clear, room.box.left + reach],
    right: [room.box.right - reach, room.width - clear],
  } as const
  const height = room.drawing.bottom - room.drawing.top
  return layout.small.flatMap(({ id, side, down, turn, size }) => {
    const beads = sizes[id]
    if (!beads) return []
    const [from, to] = across[side]
    const x = (from + to) / 2
    const y = room.drawing.top + down * height
    const bead = room.bead * size
    const { halfWidth, halfHeight } = halves(beads, bead, turn)
    const upDown = Math.min(y - room.drawing.top, room.drawing.bottom - y) - clear - room.drift
    const fitted = bead * Math.min(1, (to - from) / 2 / halfWidth, upDown / halfHeight)
    return fitted < leastBead ? [] : [{ id, side, x, y, bead: fitted, turn, over: true }]
  })
}

/** The same every visit. */
const WINTER_LAYOUT = file.layout as WinterLayout

const NO_BEAD = '.'
const charms: Readonly<Record<string, { name: string; technique: string; width: number; rows: string[] }>> = file.charms
const colors: Readonly<Record<string, string>> = file.colors

const projects = new Map<string, Project>()

/** On its Technique and the card's Bead, drawn by the Project renderer. */
export function charmProject(id: string): Project | undefined {
  const charm = charms[id]
  if (!charm) return undefined
  let project = projects.get(id)
  if (!project) {
    const rows = charm.rows.map((row) =>
      [...row.padEnd(charm.width, NO_BEAD)].map((bead) => (bead === NO_BEAD ? null : (colors[bead] ?? null))),
    )
    const technique = charm.technique as Technique
    const size = { unit: 'beads' as const, width: charm.width, height: rows.length }
    const made = createProject({ name: charm.name, technique, beadId: file.bead, size, background: 1 })
    project = withLayer(made, firstFrameId(made), { beads: beadsFromColors(rows) })
    projects.set(id, project)
  }
  return project
}

let sizes: CharmSizes | undefined

/** As the renderer lays it out: a brick row's half-bead shift and a loom bead's height counted. */
function charmSizes(): CharmSizes {
  sizes ??= Object.fromEntries(
    Object.keys(charms).map((id) => {
      const { extent } = spaceOf(charmProject(id)!, false, firstFrameId(charmProject(id)!))
      return [id, { width: extent.width / CELL_SIZE_PX, height: extent.height / CELL_SIZE_PX }]
    }),
  )
  return sizes
}
