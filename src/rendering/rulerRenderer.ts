import type { FrameRef } from '../domain/grid'
import type { FrameSheet, Rect } from '../domain/canvas'
import { frameRowOrder, rowProgressOf, rowProgressOn } from '../domain/rowProgress'
import type { DrawingContext } from './beadLook'
import type { RulerScale } from './rulerScale'
import { shownBox, type RuledBox, type RulerDot, type RulerLabel, type RulerLayout } from './rulers'
import { frameGeometryOf } from '../domain/frameGeometryOf'
import { layoutPosition } from '../domain/frameLayout'
import { MARGIN_PX } from './marginSizes'
import { HANDLE_HOT_DISC_ALPHA, HANDLE_PX } from './handleSizes'
import type { Region, SurfaceView } from './surfaceView'
import type { ProjectTheme } from './beadLook'
import type { DrawnProject } from './projectRenderer'
import { areaHandles, frameHandles, outsetBox, type Handle, type HandleId, type Outset } from './frameHandles'
import { frameById } from '../domain/layerRecord'
import { ROW_MOTION, easeIn, easeStandard } from './rowMotion'

/** The mono stack every number and label on the canvas is set in. */
const MONO_FONT = '"DM Mono", "JetBrains Mono", ui-monospace, monospace'

/** The corner radius of a piece's rectangle and of the Frame's line (BeadBoard and Frame cards). */
const PIECE_RADIUS_PX = 6
const FRAME_RADIUS_PX = 7
const PIECE_LINE_PX = 1
const FRAME_LINE_PX = 1.5

export interface RulerDrawInput {
  project: DrawnProject
  /** The view the layout was made for, to place the boxes' lines. */
  surface: SurfaceView
  /** What to draw; with its numbers off, the Pieces' rectangles go too, but the Frame's line is drawn either way. */
  layout: RulerLayout
  pixelRatio: number
  theme: ProjectTheme
  /** Whether the current pass is marked, on its number or by a tick. Defaults to `rowProgressOn(project, ref)` (tickets 434, 0685). */
  rowMarks?: boolean
  /** Row done or Row not done just pressed (ticket 0730): the pass the marker left and the ms since, so the pill and the
   * tick glide on from it, or fade out once every pass is done. */
  glide?: { from: number; elapsed: number }
}

/** The box's line: a rounded rectangle just outside its outermost beads. */
function strokeBoxLine(context: DrawingContext, box: RuledBox, surface: SurfaceView, theme: ProjectTheme): void {
  const shown = surface.laidBox(box, box.layer)
  const outset = box.outset
  const isFrame = box.kind === 'frame'
  context.setLineDash([])
  context.lineWidth = isFrame ? FRAME_LINE_PX : PIECE_LINE_PX
  context.strokeStyle = isFrame ? theme.frameLine : theme.pieceLine
  context.beginPath()
  context.roundRect(shown.x - outset, shown.y - outset, shown.width + outset * 2, shown.height + outset * 2, isFrame ? FRAME_RADIUS_PX : PIECE_RADIUS_PX)
  context.stroke()
}

/** One Ruler dot: the number's colours, every 5th bolder; its radius follows the zoom (ticket 377). */
function drawDot(context: DrawingContext, dot: RulerDot, scale: RulerScale, theme: ProjectTheme): void {
  context.fillStyle = dot.fifth ? theme.rulerStrong : theme.ruler
  context.beginPath()
  context.arc(dot.x, dot.y, dot.fifth ? scale.fifthDotRadius : scale.dotRadius, 0, Math.PI * 2)
  context.fill()
}

/** The current pass's `marker` pill (ticket 0685): fully rounded round a box centred at `x`, `y`. */
function drawPill(context: DrawingContext, { x, y, width, height }: { x: number; y: number; width: number; height: number }, theme: ProjectTheme): void {
  context.fillStyle = theme.marker
  context.beginPath()
  context.roundRect(x - width / 2, y - height / 2, width, height, Math.min(width, height) / 2)
  context.fill()
}

/** A ruler number's box grown by `pad` all round: the pill it sits on. */
const pillOf = (label: RulerLabel, pad: number) => ({ x: label.x, y: label.y, width: label.width + pad * 2, height: label.height + pad * 2 })

/** How the numbers and dots of the Frame and of the Piece areas look in one view (ticket 1012): the Frame's stand on its
 * margin sheet, in its colors and at its scale, a Piece's on the Canvas. */
type Looks = Record<RulerLabel['kind'], { theme: ProjectTheme; scale: RulerScale }>

function looksOf({ project, layout, theme }: Pick<RulerDrawInput, 'project' | 'layout' | 'theme'>, ref: FrameRef): Looks {
  return {
    frame: { theme: frameById(project, ref) ? { ...theme, ruler: theme.margin.ruler, rulerStrong: theme.margin.rulerStrong } : theme, scale: layout.frameScale },
    piece: { theme, scale: layout.scale },
  }
}

/** One ruler number, in the style its role asks for (Rulers card); the current pass's on its `marker` pill, `pad` round
 * the number (ticket 0685), or `false` for any other. */
function drawLabel(context: DrawingContext, label: RulerLabel, looks: Looks, pad: number | false): void {
  if (pad !== false) drawPill(context, pillOf(label, pad), looks[label.kind].theme)
  drawNumber(context, label, looks, pad !== false)
}

/** A ruler number's text alone: bold in `canvas` where it is on the pill. */
function drawNumber(context: DrawingContext, label: RulerLabel, looks: Looks, current: boolean): void {
  const { theme, scale: { fontPx } } = looks[label.kind]
  const weight = current || label.fifth ? 700 : 400
  context.font = `${weight} ${fontPx}px ${MONO_FONT}`
  context.fillStyle = current ? theme.canvas : label.fifth ? theme.rulerStrong : theme.ruler
  context.textAlign = 'center'
  context.textBaseline = 'middle'

  if (label.turned) {
    context.save()
    context.translate(label.x, label.y)
    context.rotate(-Math.PI / 2)
    context.fillText(label.text, 0, 0)
    context.restore()
  } else {
    context.fillText(label.text, label.x, label.y)
  }
}

/** The current pass of a Frame with lines, or of a part's ruler, as it lies on screen: which line of the Frame or the
 * part it is, and where its first bead is. None for another Custom frame, nor once every pass is done. */
interface PassOnScreen {
  /** The ruler that numbers it: a Frame's rows, or a fringe's strands (ticket 1371) or loops (ticket 1437), of the whole
   * Frame or of a part. */
  axis: 'row' | 'column'
  part?: number
  line: number
  /** Every line the pass weaves, `line` first: a brick stitch Drop of N takes the N rows of a block together, on a Frame's
   * rows and on a part's (ticket 1438), a loop its two ends. */
  lines: number[]
  /** Whether the pass runs across the screen: its number is on the left ruler (ticket 1170) and its ticks on the Frame's
   * left and right sides, not its top. */
  across: boolean
  first: { x: number; y: number }
  /** Where the first bead of each of `lines` is, `first` first. */
  firsts: { x: number; y: number }[]
  box: RuledBox
}

function passOnScreen({ project, surface, layout }: RulerDrawInput, at: number | undefined, ref: FrameRef): PassOnScreen | undefined {
  const pass = at ?? rowProgressOf(project, ref)
  const frame = frameById(project, ref)
  const order = frameRowOrder(project, ref)
  if (!frame || pass >= order.count) return undefined
  const parts = frame.shape ? frameGeometryOf(project, ref).parts : undefined
  if (parts) {
    // A part's pass is a row of its own grid, a brick stitch top's block of Drop rows (ticket 1438), or a whole strand
    // (ticket 1371): marked at the first bead of each row, a strand at its first alone.
    const step = order.stepOf?.(pass)
    const positions = order.positionsOf(pass)
    const position = positions[0]
    const starts = step?.kind === 'row' ? positions.filter(({ row }, at) => row !== positions[at - 1]?.row) : positions.slice(0, 1)
    for (const part of parts.all) {
      const found = starts.flatMap(({ row, column }) => part.cells.find(({ name }) => name.row === row && name.column === column) ?? [])
      const box = layout.boxes.find((ruled) => ruled.part === part.base)
      if (!found[0] || !box) continue
      const axis = step?.kind === 'strand' ? 'column' : 'row'
      const across = (axis === 'row') !== (part.turns % 2 === 1)
      // A strand's mark starts where its number stands, in a diamond's notch at the strand's own first bead (ticket 1433).
      const from = axis === 'column' ? part.numbersOver(found[0].cell.column) : box.row
      const firsts = found.map(({ name }) => surface.beadToPoint(name, ref))
      return { axis, part: part.base, line: found[0].cell[axis], lines: found.map(({ cell }) => cell[axis]), across, first: firsts[0]!, firsts, box: { ...box, row: from, rows: box.row + box.rows - from } }
    }
    for (const { base, layout: own } of parts.loops) {
      const box = layout.boxes.find((ruled) => ruled.part === base)
      if (!box?.loops || !position || !layoutPosition(own, position)) continue
      const { ends, up } = box.loops
      const firsts = ends.filter(({ number }) => (step?.kind === 'loop' || step?.kind === 'strand') && number === step.number)
      return { axis: 'column', part: base, line: firsts[0]!.column, lines: firsts.map(({ column }) => column), across: Math.abs(up.x) > Math.abs(up.y), first: firsts[0]!, firsts, box }
    }
    return undefined
  }
  const box = layout.boxes.find((ruled) => ruled.kind === 'frame')
  const line = order.lineOf(pass)
  if (!box || line === undefined) return undefined
  const lines = [...new Set([line, ...order.positionsOf(pass).map(({ row }) => row)])]
  const firsts = lines.map((row) => surface.beadToPoint({ row, column: 0 }, ref))
  const first = firsts[0]!
  const along = surface.beadStep(ref).column
  // A Frame lying a quarter round runs its own rows the other way on screen (ticket 0667).
  const across = Math.abs(along.x) >= Math.abs(along.y) !== ((frame.quarterTurns ?? 0) % 2 === 1)
  return { axis: 'row', line, lines, across, first, firsts, box }
}

/** Whether a ruler number is the current pass's own: only the Frame's can be, never a Piece's on the same Canvas line
 * (ticket 1115). */
function numbersPass(label: RulerLabel, pass: PassOnScreen, project: DrawnProject, ref: FrameRef): boolean {
  if (label.kind !== 'frame' || !frameById(project, ref)) return false
  return label.axis === pass.axis && label.part === pass.part && pass.lines.includes(label.position)
}

// Where the current pass has no number drawn (Rulers off, a turned Frame, a Ruler step
// past it), a `marker` tick from the Frame's line in to the beads (ticket 0685): inside the line, so never under a tool.
function drawPassTicks(context: DrawingContext, { surface, layout: { frameScale: { frameOutset } } }: RulerDrawInput, { across, firsts, box }: Pick<PassOnScreen, 'across' | 'firsts' | 'box'>, theme: ProjectTheme): void {
  const shown = shownBox(surface, box)
  const thick = MARGIN_PX.pass.tick
  // A part has no line: its tick reaches as far out as a Frame's line stands.
  const reach = box.part === undefined ? box.outset + FRAME_LINE_PX / 2 : frameOutset
  const up = box.loops?.up
  const ticks = firsts.flatMap((first): { x: number; y: number; width: number; height: number }[] => {
    // A loop's stand at its two ends, between it and the top.
    if (up) return [across ? { x: first.x - (up.x < 0 ? reach : 0), y: first.y - thick / 2, width: reach, height: thick } : { x: first.x - thick / 2, y: first.y - (up.y < 0 ? reach : 0), width: thick, height: reach }]
    return across
      ? [{ x: shown.x - reach, y: first.y - thick / 2, width: reach, height: thick }, { x: shown.x + shown.width, y: first.y - thick / 2, width: reach, height: thick }]
      : [{ x: first.x - thick / 2, y: shown.y - reach, width: thick, height: reach }]
  })
  context.fillStyle = theme.marker
  for (const tick of ticks) {
    context.beginPath()
    context.roundRect(tick.x, tick.y, tick.width, tick.height, thick / 2)
    context.fill()
  }
}

/** Draws the lines and the Ruler layout's numbers and dots, in the viewport's own px over whatever is drawn. */
export function drawRulers(context: DrawingContext, input: RulerDrawInput, ref: FrameRef): void {
  const { project, surface, layout, pixelRatio, rowMarks = rowProgressOn(project, ref) } = input
  // The Frame's rulers sit on its margin sheet (ticket 0656), a Piece's on the Canvas (ticket 1012).
  const looks = looksOf(input, ref)
  const { theme } = looks.piece
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)

  for (const box of layout.boxes) {
    if (box.outlined !== false) strokeBoxLine(context, box, surface, theme)
  }
  // The paper under numbers held at the expanded room's edge (ticket 1260): the beads run on beneath it.
  context.fillStyle = theme.margin.fill
  for (const header of layout.headers) context.fillRect(header.x, header.y, header.width, header.height)
  for (const dot of layout.dots) {
    drawDot(context, dot, looks[dot.kind].scale, looks[dot.kind].theme)
  }
  // The current pass is marked on its number, or by a tick where it has none (MarginSheet card, ticket 0685).
  const marked = rowMarks && layout.passMark
  const pass = marked ? passOnScreen(input, undefined, ref) : undefined
  const pad = MARGIN_PX.pass.pillPad * layout.sheetScale
  const { glide } = input
  const left = marked && glide && glide.elapsed < ROW_MOTION.glide ? passOnScreen(input, glide.from, ref) : undefined
  if (glide && left && glide.from !== rowProgressOf(project, ref)) {
    drawGliding(context, input, { left, reached: pass, elapsed: glide.elapsed }, looks, pad, ref)
    return
  }
  let numbered = false
  for (const label of layout.labels) {
    const current = pass !== undefined && numbersPass(label, pass, project, ref)
    numbered ||= current
    drawLabel(context, label, looks, current && pad)
  }
  if (pass && !numbered) drawPassTicks(context, input, pass, theme)
}

/** Draws `draw` at an opacity, as the canvas's motion does: opacity and position only (ADR 0018). */
function faded(context: DrawingContext, alpha: number, draw: () => void): void {
  if (alpha <= 0) return
  context.save()
  context.globalAlpha *= Math.min(1, alpha)
  draw()
  context.restore()
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t

// Row done's marker (ticket 0730, Rulers card): the pill glides from the number of the pass it left to the next one's
// on the ruler that numbers both (ticket 1170), the two numbers crossfading, and the tick glides along the Frame's line. Once every
// pass is done there is no next one: the pill and the tick fade out where they were.
function drawGliding(context: DrawingContext, input: RulerDrawInput, motion: { left: PassOnScreen; reached?: PassOnScreen; elapsed: number }, looks: Looks, pad: number, ref: FrameRef): void {
  const { project, layout } = input
  const { theme } = looks.frame
  const { left, reached, elapsed } = motion
  const t = easeStandard(elapsed / ROW_MOTION.glide)
  const fade = 1 - easeIn(Math.min(1, elapsed / ROW_MOTION.markFade))
  const fromLabels = layout.labels.filter((label) => numbersPass(label, left, project, ref))
  const toLabels = reached ? layout.labels.filter((label) => numbersPass(label, reached, project, ref)) : []
  // A band is the run of numbers on one side: its pass's numbers share an x or a y with each other.
  const sameBand = (a: RulerLabel, b: RulerLabel) => Math.abs(a.x - b.x) < 1 || Math.abs(a.y - b.y) < 1
  for (const label of layout.labels) {
    if (!fromLabels.includes(label) && !toLabels.includes(label)) drawNumber(context, label, looks, false)
  }
  const reachedBy = new Set<RulerLabel>()
  for (const from of fromLabels) {
    // The n-th number of the pass left glides to the n-th of the pass reached on the same ruler.
    const rank = fromLabels.filter((label) => sameBand(from, label)).indexOf(from)
    const to = toLabels.filter((label) => sameBand(from, label))[rank]
    if (!reached) {
      faded(context, fade, () => drawPill(context, pillOf(from, pad), theme))
      faded(context, fade, () => drawNumber(context, from, looks, true))
      faded(context, 1 - fade, () => drawNumber(context, from, looks, false))
      continue
    }
    if (!to) {
      drawNumber(context, from, looks, false)
      continue
    }
    reachedBy.add(to)
    const [a, b] = [pillOf(from, pad), pillOf(to, pad)]
    drawPill(context, { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), width: mix(a.width, b.width, t), height: mix(a.height, b.height, t) }, theme)
    faded(context, 1 - t, () => drawNumber(context, from, looks, true))
    faded(context, t, () => drawNumber(context, from, looks, false))
    faded(context, 1 - t, () => drawNumber(context, to, looks, false))
    faded(context, t, () => drawNumber(context, to, looks, true))
  }
  // A number of the pass reached that none glides to: at rest on its pill.
  for (const to of toLabels.filter((label) => !reachedBy.has(label))) drawLabel(context, to, looks, pad)
  // The tick, where a pass has no number drawn: gliding on from the one left where that had a tick too.
  if (!reached) {
    if (fromLabels.length === 0) faded(context, fade, () => drawPassTicks(context, input, left, theme))
    return
  }
  if (toLabels.length > 0) return
  const glides = fromLabels.length === 0 && reached.across === left.across
  const shift = { x: mix(left.first.x, reached.first.x, t) - reached.first.x, y: mix(left.first.y, reached.first.y, t) - reached.first.y }
  // A loop's two ends each glide their own way, inward.
  const gliding = (point: { x: number; y: number }, at: number) => {
    const from = left.firsts[at]
    return from ? { x: mix(from.x, point.x, t), y: mix(from.y, point.y, t) } : { x: point.x + shift.x, y: point.y + shift.y }
  }
  drawPassTicks(context, input, glides ? { ...reached, firsts: reached.firsts.map(gliding) } : reached, theme)
}

/** The size tooltip's look (Frame card): `ink` on the canvas, 12px mono, at the Frame's bottom-right corner. */
const TOOLTIP_PAD_X = 8
const TOOLTIP_HEIGHT = 24
const TOOLTIP_GAP = 10

// The handle (Handle card, ticket 0867), in screen px: a bracket at each corner of the line, a bar at each edge's
// middle, and the corner under the pointer grown on a faint disc.
const BRACKET_ARM_PX = HANDLE_PX.bracket.arm
const BRACKET_LINE_PX = HANDLE_PX.bracket.line
const HOT_ARM_PX = HANDLE_PX.hot.arm
const HOT_LINE_PX = HANDLE_PX.hot.line
const HOT_DISC_RADIUS_PX = HANDLE_PX.hot.disc
const HOT_DISC_ALPHA = HANDLE_HOT_DISC_ALPHA
const BRACKET_RADIUS_PX = HANDLE_PX.bracket.radius
/** How far outside the line a bracket's stroke starts. */
const BRACKET_OFFSET_PX = HANDLE_PX.bracket.offset
const EDGE_BAR_LENGTH_PX = HANDLE_PX.bar.length
const EDGE_BAR_THICKNESS_PX = HANDLE_PX.bar.thickness

/** Which way a handle's corner opens, toward the Frame's inside: +1 or -1 on each axis, 0 along an edge. */
function inward(id: HandleId): { x: number; y: number } {
  return { x: id.includes('left') ? 1 : id.includes('right') ? -1 : 0, y: id.startsWith('top') ? 1 : id.startsWith('bottom') ? -1 : 0 }
}

/** One handle: a bracket round a corner, a bar along an edge's middle, in `color`; `hot`, grown on its disc. */
function drawHotHandle(context: DrawingContext, handle: Handle, hot: boolean, color: string): void {
  const into = inward(handle.id)
  context.fillStyle = color
  context.strokeStyle = color
  if (into.x === 0 || into.y === 0) {
    // An edge's bar, just outside the line, along it.
    const along = into.x === 0
    const width = along ? EDGE_BAR_LENGTH_PX : EDGE_BAR_THICKNESS_PX
    const height = along ? EDGE_BAR_THICKNESS_PX : EDGE_BAR_LENGTH_PX
    const x = handle.x - width / 2 - into.x * EDGE_BAR_THICKNESS_PX / 2
    const y = handle.y - height / 2 - into.y * EDGE_BAR_THICKNESS_PX / 2
    context.beginPath()
    context.roundRect(x, y, width, height, EDGE_BAR_THICKNESS_PX / 2)
    context.fill()
    return
  }
  if (hot) {
    context.save()
    context.globalAlpha = HOT_DISC_ALPHA
    context.beginPath()
    context.arc(handle.x, handle.y, HOT_DISC_RADIUS_PX, 0, Math.PI * 2)
    context.fill()
    context.restore()
  }
  const line = hot ? HOT_LINE_PX : BRACKET_LINE_PX
  const arm = hot ? HOT_ARM_PX : BRACKET_ARM_PX
  const off = BRACKET_OFFSET_PX + line / 2
  const corner = { x: handle.x - into.x * off, y: handle.y - into.y * off }
  context.setLineDash([])
  context.lineWidth = line
  context.lineCap = 'butt'
  context.beginPath()
  context.moveTo(corner.x + into.x * arm, corner.y)
  context.arcTo(corner.x, corner.y, corner.x, corner.y + into.y * arm, BRACKET_RADIUS_PX)
  context.lineTo(corner.x, corner.y + into.y * arm)
  context.stroke()
}

/** What the Frame carries while being set (Frame and MarginSheet cards): its hot corners on its line in `accent`, and
 * the size Tooltip. */
export function drawFrameEditing(context: DrawingContext, input: { frame: Rect | FrameSheet; surface: SurfaceView; pixelRatio: number; theme: ProjectTheme; touch: boolean; tooltip: string; hot?: HandleId }): void {
  const box = input.surface.frameBox(input.frame)
  drawHotCorners(context, { ...input, box, handles: frameHandles(box, input.touch), color: input.theme.accent })
}

/** A rectangle Selection's or a Canvas Area's handles (ContextBar card, Area sheet, tickets 0807, 0808): the Frame's
 * hot corners on its sheet's outer edge, in the area's own colour, with its size Tooltip beside the hot corner. */
export function drawAreaCorners(context: DrawingContext, input: { box: Region; outset: Outset; surface: SurfaceView; pixelRatio: number; theme: ProjectTheme; color: string; touch: boolean; tooltip: string; hot?: HandleId }): void {
  drawHotCorners(context, { ...input, box: outsetBox(input.box, input.outset), handles: areaHandles(input.box, input.touch, input.outset) })
}

// Hot corners (MarginSheet card) in viewport px over all else, and the size Tooltip beside the corner under the
// pointer, else under the box's bottom-right corner.
function drawHotCorners(context: DrawingContext, input: { box: Region; handles: readonly Handle[]; surface: SurfaceView; pixelRatio: number; theme: ProjectTheme; color: string; tooltip: string; hot?: HandleId }): void {
  const { box, handles, surface, pixelRatio, theme, color, tooltip, hot } = input
  const { viewport } = surface
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
  for (const handle of handles) {
    drawHotHandle(context, handle, handle.id === hot, color)
  }

  if (tooltip === '') {
    return
  }
  context.font = `500 12px ${MONO_FONT}`
  const width = tooltip.length * 12 * 0.6 + TOOLTIP_PAD_X * 2
  const corner = handles.find((handle) => handle.id === hot && inward(handle.id).x !== 0 && inward(handle.id).y !== 0)
  // Beside the hot corner, out from the Frame; with none, under its bottom-right corner.
  const into = corner ? inward(corner.id) : { x: -1, y: -1 }
  const at = corner ?? { x: box.x + box.width, y: box.y + box.height }
  const wantedX = corner ? (into.x > 0 ? at.x - HOT_DISC_RADIUS_PX - width : at.x + HOT_DISC_RADIUS_PX) : at.x - width
  const wantedY = corner ? (into.y > 0 ? at.y - HOT_DISC_RADIUS_PX - TOOLTIP_HEIGHT : at.y + HOT_DISC_RADIUS_PX) : at.y + TOOLTIP_GAP
  const x = Math.max(4, Math.min(wantedX, viewport.width - width - 4))
  const y = Math.max(4, Math.min(wantedY, viewport.height - TOOLTIP_HEIGHT - 4))
  context.fillStyle = theme.frameLine
  context.beginPath()
  context.roundRect(x, y, width, TOOLTIP_HEIGHT, 6)
  context.fill()
  context.fillStyle = theme.canvas
  context.textAlign = 'left'
  context.textBaseline = 'middle'
  context.fillText(tooltip, x + TOOLTIP_PAD_X, y + TOOLTIP_HEIGHT / 2)
}
