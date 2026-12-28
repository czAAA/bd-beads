import { BLACK, contrastRatio, fromHex, luma, mix, toHex, WHITE, type Rgb } from '../domain/color'
import { hasHalfCircleCorner } from '../domain/weave'
import { autoMarginColor, marginLookOn, type MarginLook } from './marginLook'
import { lookSideOf, pieceGroundOf } from './pieceGround'
import { cachedSprite, type Sprite } from './sprites'

/** Only the part of CanvasRenderingContext2D the drawing needs, so a test can stand in for a real canvas. */
export type DrawingContext = Pick<
  CanvasRenderingContext2D,
  | 'save'
  | 'restore'
  | 'setTransform'
  | 'clearRect'
  | 'fillRect'
  | 'beginPath'
  | 'rect'
  | 'clip'
  | 'moveTo'
  | 'lineTo'
  | 'arcTo'
  | 'bezierCurveTo'
  | 'quadraticCurveTo'
  | 'arc'
  | 'roundRect'
  | 'drawImage'
  | 'createPattern'
  | 'createRadialGradient'
  | 'imageSmoothingEnabled'
  | 'closePath'
  | 'fill'
  | 'fillStyle'
  | 'globalAlpha'
  | 'globalCompositeOperation'
  | 'stroke'
  | 'strokeStyle'
  | 'lineWidth'
  | 'lineCap'
  | 'lineJoin'
  | 'setLineDash'
  | 'fillText'
  | 'font'
  | 'textAlign'
  | 'textBaseline'
  | 'translate'
  | 'rotate'
  | 'scale'
  | 'transform'
  | 'getTransform'
  | 'shadowColor'
  | 'shadowBlur'
  | 'shadowOffsetX'
  | 'shadowOffsetY'
>

/** `bead-seam`, one value in every theme. */
const BEAD_SEAM = '#121113'

/** `bead-rim`, dark. */
const WHITE_RIM = 'rgba(255,255,255,.16)'

// Copied from the design system's tokens, not read from CSS, so the renderer draws the same in a canvas, an export and
// a test; projectThemes.test.ts keeps them equal to tokens.json.
export interface ProjectTheme {
  /** What a finished row on the editor's Canvas fades toward. Exports and the Convert image preview use `background`
   * instead. */
  canvas: string
  /** `position-mark`. */
  positionMark: string
  /** `line-strong`, and `muted` round the piece being drawn. */
  pieceLine: string
  /** `frame-off-shape`, on screen only: exports leave it as the canvas (white). */
  offShape: string
  frameLine: string
  /** Regular (`ruler`) and every 5th, bold (`body`). */
  ruler: string
  rulerStrong: string
  /** `bead-seam`: the one near-black round every bead on a dark Background. Rims changing with the bead made shifted
   * black and white rows look tilted. */
  seam: string
  /** `board`: behind everything, what shows through the gaps and what a finished row fades toward. */
  background: string
  /** `bead-rim`, where `ownColorRim` is off. */
  rim: string
  /** The screen in light and dark. High contrast and exports keep the flat bead in `rim`. */
  ownColorRim: boolean
  /** Empty positions as tiles made from the Background: the screen in light and dark. High contrast and exports keep
   * the `positionMark` outline and the `emptyBead` bead. */
  tonalTiles: boolean
  /** For a near-black bead, where a dark `rim` would vanish. */
  rimOnBlack: string
  /** `bead-empty`: tinted, so "nothing painted here yet" doesn't read as a blank board. */
  emptyBead: string
  marker: string
  /** The 1px line directly inside the current-row outline (`canvas`): with `marker` beside it, one of the two reads
   * on a bead of any color. */
  markerCase: string
  /** `mirror`: apart from the Selection's `marker`, so the Mirror's Area is never taken for a Selection. */
  mirror: string
  accent: string
  /** `danger`: the places a Frame in hand cannot be left in. */
  danger: string
  /** `bead-outline`: a hover preview that has no color to show. */
  outline: string
  /** `drawing-thread`: the needle's and every other thread, so `marker` never means thread. */
  thread: string
  /** Its own color at `opacity` over the board, never grey; `grey` is the greyscale option. `whole` fades the
   * rim and the letter as much. */
  finished: { grey: boolean; opacity: number; whole?: true }
  margin: MarginLook
}

function withAutoMargin(look: 'light' | 'dark', theme: Omit<ProjectTheme, 'margin'>): ProjectTheme {
  return { ...theme, margin: marginLookOn(autoMarginColor(theme.canvas, look), theme) }
}

const FINISHED_OPACITY = 0.5

export const LIGHT_THEME: ProjectTheme = withAutoMargin('light', {
  canvas: '#fafafa',
  positionMark: '#d8d2cc',
  pieceLine: '#c7c7c7',
  offShape: '#a5a19b',
  frameLine: '#1f1f1f',
  ruler: '#6a6a6a',
  rulerStrong: '#4a4a4a',
  background: '#e8e3df',
  rim: 'rgba(20,20,19,.12)',
  ownColorRim: true,
  tonalTiles: true,
  rimOnBlack: WHITE_RIM,
  seam: BEAD_SEAM,
  emptyBead: '#d8d2cc',
  marker: '#1d4ed8',
  markerCase: '#ffffff',
  mirror: '#c026d3',
  accent: '#fa520f',
  danger: '#b91c1c',
  outline: '#1f1f1f',
  thread: '#7f5ee0',
  finished: { grey: false, opacity: FINISHED_OPACITY },
})

/** @internal Tests draw in the dark theme. */
export const DARK_THEME: ProjectTheme = withAutoMargin('dark', {
  canvas: '#202020',
  positionMark: '#3c3c3c',
  pieceLine: '#3a3a3a',
  offShape: '#050505',
  frameLine: '#ffffff',
  ruler: '#8c8c8c',
  rulerStrong: '#cccccc',
  background: '#202020',
  rim: WHITE_RIM,
  ownColorRim: true,
  tonalTiles: true,
  rimOnBlack: WHITE_RIM,
  seam: BEAD_SEAM,
  emptyBead: '#3c3c3c',
  marker: '#faff69',
  markerCase: '#141414',
  mirror: '#b79cff',
  accent: '#faff69',
  danger: '#f87171',
  outline: '#ffffff',
  thread: '#b9a7ee',
  finished: { grey: false, opacity: FINISHED_OPACITY },
})

/** Light-based. Bead colors never change. */
const CONTRAST_THEME: ProjectTheme = {
  canvas: '#ffffff',
  positionMark: '#b8b0a8',
  pieceLine: '#000000',
  offShape: '#9a9a9a',
  frameLine: '#000000',
  ruler: '#3d3d3d',
  rulerStrong: '#1f1f1f',
  background: '#e8e3df',
  rim: 'rgba(0,0,0,.35)',
  ownColorRim: false,
  tonalTiles: false,
  rimOnBlack: 'rgba(0,0,0,.35)',
  seam: BEAD_SEAM,
  emptyBead: '#b8b0a8',
  marker: '#000000',
  markerCase: '#ffffff',
  mirror: '#6d28d9',
  accent: '#a82c00',
  danger: '#a82c00',
  outline: '#000000',
  thread: '#7f5ee0',
  finished: { grey: false, opacity: FINISHED_OPACITY },
  // White paper with a black edge whatever is picked; the inner border is `margin-line`.
  margin: { fill: '#ffffff', line: '#595959', edge: '#000000', edgeWidth: 2, ruler: '#3d3d3d', rulerStrong: '#1f1f1f' },
}

/** PNG and PDF exports: always light, whatever the app's theme. */
export const PRINT_THEME: ProjectTheme = { ...LIGHT_THEME, offShape: LIGHT_THEME.canvas, background: '#f7f3ec', ownColorRim: false, tonalTiles: false }

const flatLooks = new WeakMap<ProjectTheme, ProjectTheme>()

/** One object per theme so its colors stay kept. For the beads the overlay lifts while the Canvas is in the draft
 * look. */
export function flatLook(theme: ProjectTheme): ProjectTheme {
  if (!theme.ownColorRim) return theme
  let look = flatLooks.get(theme)
  if (!look) {
    look = { ...theme, ownColorRim: false }
    flatLooks.set(theme, look)
  }
  return look
}

export const DEFAULT_THEME = LIGHT_THEME

export const PROJECT_THEMES: Readonly<Record<'light' | 'dark' | 'contrast', ProjectTheme>> = {
  light: LIGHT_THEME,
  dark: DARK_THEME,
  contrast: CONTRAST_THEME,
}

/** In the Project's own px at zoom 1: the renderer has already set the transform for zoom and rotation. @internal
 * Tests type the shapes they draw. */
export interface BeadShape {
  x: number
  y: number
  size: number
  width?: number
  height?: number
  cornerRadius: number
  color: string | null
  dimmed: boolean
  // With `dimmed`: the color the faded bead sits over, so it is drawn opaque, already blended. A bead faded on the
  // overlay layer needs it, to cover the bead on the cells layer under it.
  backdrop?: string
  /** Device pixels per px of the bead's own space (zoom times pixel ratio), for a look that keeps bitmaps of its
   * beads. */
  deviceScale: number
  theme: ProjectTheme
  /** Without the edge of a round bead as light as the ground: the current row has a line of its own there. */
  unedged?: boolean
}

export type BeadDrawer = (context: DrawingContext, bead: BeadShape) => void

export function paintedOnly(draw: BeadDrawer): BeadDrawer {
  return (context, bead) => {
    if (bead.color !== null) draw(context, bead)
  }
}

/** In the Project's own px: each bead stands half of it in from its cell on every side. */
export const BEAD_GAP_PX = 1

const GAP_PX = BEAD_GAP_PX / 2

/** In the Project's own px. */
const RIM_PX = 0.75

/** Luma, 0-255. */
const NEAR_BLACK_LUMA = 45

function isNearBlack(color: string): boolean {
  const rgb = parseColor(color)
  return !!rgb && luma(rgb) < NEAR_BLACK_LUMA
}

/** Worked out directly: canvas filters (`ctx.filter = 'grayscale(1)'`) are missing on iPad Safari. The weights are
 * CSS grayscale()'s. @internal Tests check a dimmed bead's grey. */
export function greyscale(color: string): string {
  const rgb = parseColor(color)
  if (!rgb) {
    return color
  }
  const grey = Math.round(luma(rgb))
  return `rgb(${grey}, ${grey}, ${grey})`
}

/** The current row's beads keep their own color. */
export const CURRENT_ROW_BRIGHTNESS = 0

/** `amount` from 0 to 1. A color it cannot read comes back as it was. */
export function brighten(color: string, amount: number): string {
  const rgb = amount ? parseColor(color) : undefined
  return rgb ? rgbText(mix(rgb, WHITE, amount)) : color
}

/** Reads #rgb and #rrggbb, the forms a Project's colors are stored in, and the rgb(r, g, b) that greyscale, a fade
 * and a lit row make. */
export function parseColor(color: string): Rgb | undefined {
  const rgb = /^rgb\(\s*(\d+),\s*(\d+),\s*(\d+)\s*\)$/.exec(color.trim())
  return rgb ? { r: Number(rgb[1]), g: Number(rgb[2]), b: Number(rgb[3]) } : fromHex(color.trim())
}

function rgbText({ r, g, b }: Rgb): string {
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`
}

// Left open on purpose: a fill closes every subpath itself, and closePath made a path of a whole row's beads slow (it
// costs by the subpaths already in the path).
function roundedRectPath(context: DrawingContext, x: number, y: number, width: number, height: number, radius: number): void {
  if (radius <= 0) {
    context.moveTo(x, y)
    context.lineTo(x + width, y)
    context.lineTo(x + width, y + height)
    context.lineTo(x, y + height)
    return
  }
  context.moveTo(x + radius, y)
  context.arcTo(x + width, y, x + width, y + height, radius)
  context.arcTo(x + width, y + height, x, y + height, radius)
  context.arcTo(x, y + height, x, y, radius)
  context.arcTo(x, y, x + width, y, radius)
}

// The browser's own roundRect is a fast path that arcs don't get; arcs where a browser has no roundRect yet.
export function fillShape(context: DrawingContext, x: number, y: number, width: number, height: number, radius: number): void {
  if (radius <= 0) {
    context.fillRect(x, y, width, height)
    return
  }
  context.beginPath()
  if (typeof context.roundRect === 'function') {
    context.roundRect(x, y, width, height, radius)
  } else {
    roundedRectPath(context, x, y, width, height, radius)
  }
  context.fill()
}

/** @internal Tests check a faded bead's color. */
export function fadeOver(color: string, backdrop: string, opacity: number): string {
  const top = parseColor(color)
  const under = parseColor(backdrop)
  return top && under ? rgbText(mix(under, top, opacity)) : color
}

// A Project has few colors but thousands of beads, and re-parsing per bead is what a scroll or framing drag would pay.
const blends = new Map<string, string>()

/** Reads rgba(r,g,b,a) alone; anything else is returned as it is. @internal Tests check a translucent color laid
 * over another. */
export function blendOver(color: string, backdrop: string): string {
  const key = `${color}|${backdrop}`
  let blended = blends.get(key)
  if (blended === undefined) {
    blended = blendUncached(color, backdrop)
    if (blends.size > 4096) blends.clear()
    blends.set(key, blended)
  }
  return blended
}

function blendUncached(color: string, backdrop: string): string {
  const rgba = /^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)$/.exec(color.trim())
  if (!rgba) {
    return color
  }
  return fadeOver(toHex({ r: Number(rgba[1]), g: Number(rgba[2]), b: Number(rgba[3]) }), backdrop, Number(rgba[4]))
}

function finishedColor(color: string, theme: ProjectTheme, backdrop = theme.background): string {
  return fadeOver(theme.finished.grey ? greyscale(color) : color, backdrop, theme.finished.opacity)
}

/** Worked out once per color and theme, not for each of the thousands of beads a draw lays down. */
interface BeadInk {
  rim: string
  fill: string
  /** The light's opacity at the centre and at 45% of its radius. */
  satin?: { color: Rgb; centre: number; middle: number }
  /** A round bead too close to the piece's ground for its neighbours to be told apart is edged in its rim. */
  edged?: boolean
  sprite?: { pixels: number; size: number; width: number; height: number; radius: number; image: Sprite | undefined }
}

const RIM_TOWARD_BLACK = 0.18
const RIM_TOWARD_WHITE = 0.11
/** Under it the lighter rim is taken. */
const RIM_LEAST_CONTRAST = 1.3

/** Toward black, or toward white where the darker rim stands too close (near-black and very deep colors). @internal
 * Tests check the rule on the card's colors. */
export function ownRim(color: string): string {
  const rgb = parseColor(color)
  if (!rgb) return color
  const darker = rounded(mix(rgb, BLACK, RIM_TOWARD_BLACK))
  return rgbText(contrastRatio(rgb, darker) < RIM_LEAST_CONTRAST ? mix(rgb, WHITE, RIM_TOWARD_WHITE) : darker)
}

/** Its own limit, which the owner set equal to the rim's. */
const GROUND_LEAST_CONTRAST = 1.3

/** In the light look only: the dark one is left as it is. @internal Tests check the rule on the card's colors. */
export function standsOnGround(color: string, background: string): boolean {
  const rgb = parseColor(color)
  const ground = parseColor(pieceGroundOf(background))
  if (!rgb || !ground || lookSideOf(background) !== 'light') return false
  return contrastRatio(rgb, ground) < GROUND_LEAST_CONTRAST
}

function rounded({ r, g, b }: Rgb): Rgb {
  return { r: Math.round(r), g: Math.round(g), b: Math.round(b) }
}

/** The bead's color halfway to white, 38% opaque at its centre and 21% at 45% of its radius, scaled down so its lift
 * at the centre is at most 3 plus 7.5% of the bead's luma (levels of 255). */
const SATIN_TOWARD_WHITE = 0.5
const SATIN_CENTRE = 0.38
const SATIN_MIDDLE = 0.21
const SATIN_MIDDLE_AT = 0.45
const SATIN_LIFT_BASE = 3
const SATIN_LIFT_SHARE = 0.075

/** Shares of the body's width and height. */
const SATIN_CENTRE_X = 0.5
const SATIN_CENTRE_Y = 0.46
const SATIN_RADIUS_X = 0.4
const SATIN_RADIUS_Y = 0.44

/** @internal The visual check reads a bead's centre pixel against it. */
export function satinCentre(color: Rgb): Rgb {
  const satin = satinOf(rgbText(color))
  return satin ? mix(color, satin.color, satin.centre) : color
}

/** In the Project's own px. */
const OWN_BODY_LEAST_RADIUS = 1.25

function satinOf(color: string): BeadInk['satin'] {
  const rgb = parseColor(color)
  if (!rgb) return undefined
  const light = rounded(mix(rgb, WHITE, SATIN_TOWARD_WHITE))
  const lift = (luma(light) - luma(rgb)) * SATIN_CENTRE
  const allowed = SATIN_LIFT_BASE + SATIN_LIFT_SHARE * luma(rgb)
  const scale = lift > allowed ? allowed / lift : 1
  return { color: light, centre: SATIN_CENTRE * scale, middle: SATIN_MIDDLE * scale }
}

const inks = new WeakMap<ProjectTheme, { plain: Map<string, BeadInk>; dimmed: Map<string, BeadInk> }>()

/** Kept per theme; one faded over a backdrop of its own (the overlay's) is worked out afresh. */
function inkOf({ color, dimmed, backdrop, theme }: Pick<BeadShape, 'color' | 'dimmed' | 'backdrop' | 'theme'>): BeadInk {
  if (backdrop !== undefined) return mixInk(color, dimmed, backdrop, theme)
  let known = inks.get(theme)
  if (!known) {
    known = { plain: new Map(), dimmed: new Map() }
    inks.set(theme, known)
  }
  const byColor = dimmed ? known.dimmed : known.plain
  let ink = byColor.get(color ?? '')
  if (!ink) {
    ink = mixInk(color, dimmed, backdrop, theme)
    byColor.set(color ?? '', ink)
  }
  return ink
}

function mixInk(color: string | null, dimmed: boolean, backdrop: string | undefined, theme: ProjectTheme): BeadInk {
  const own = color ?? theme.emptyBead
  const fill = dimmed ? finishedColor(own, theme, backdrop) : own
  if (dimmed && theme.finished.whole) {
    const ink = mixInk(color, false, undefined, theme)
    return { ...ink, fill, rim: finishedColor(ink.rim, theme, backdrop), satin: ink.satin && satinOf(fill) }
  }
  // The rim and the light are a painted bead's: an empty position keeps the flat bead.
  if (theme.ownColorRim && color !== null) {
    // On a dark Background the seam parts every bead but a near-black one, which keeps its own rim.
    const offSeam = contrastRatio(parseColor(fill) ?? BLACK, parseColor(theme.seam) ?? BLACK) >= RIM_LEAST_CONTRAST
    const rim = lookSideOf(theme.canvas) === 'dark' && offSeam ? theme.seam : ownRim(fill)
    return { fill, rim, satin: satinOf(fill), edged: standsOnGround(fill, theme.canvas) }
  }
  return { fill, rim: blendOver(isNearBlack(own) ? theme.rimOnBlack : theme.rim, fill) }
}

function rgbaText({ r, g, b }: Rgb, alpha: number): string {
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

/** A half circle corner makes a round bead: read from the shape, never from a Bead's name. @internal Tests name it. */
export function isOpenWeave(cornerRadius: number, width: number): boolean {
  return width > 0 && hasHalfCircleCorner(cornerRadius / width)
}

/** As a share of the bead's short side. */
const TOUCHING_CORNER = 0.3

export type TouchingShapes = Partial<Pick<ProjectTheme, 'ownColorRim'>>

export function touchesRounds(theme: TouchingShapes): boolean {
  return !!theme.ownColorRim
}

/** The flat look keeps the pill, a gap in. */
export function drawsTouching(cornerRadius: number, width: number, theme: TouchingShapes): boolean {
  return touchesRounds(theme) && isOpenWeave(cornerRadius, width)
}

/** For what is laid round or over the bead: a touching round bead's own corner, else the `cornerRadius` it carries. */
export function bodyCorner(cornerRadius: number, width: number, height: number, theme: TouchingShapes): number {
  return drawsTouching(cornerRadius, width, theme) ? touchingCorner(width, height) : cornerRadius
}

/** One rule for the canvas and the PDF's vector chart. */
export function touchingCorner(width: number, height: number): number {
  return TOUCHING_CORNER * Math.min(width, height)
}

/** In grid px. */
export interface BeadCellBox {
  x: number
  y: number
  width: number
  height: number
  cornerRadius: number
}

/** The one shape painted beads and empty positions share, so the empty grid looks like the beads that will lie on
 * it. */
export function beadOutline({ x, y, width, height, cornerRadius }: BeadCellBox, theme: TouchingShapes): { x: number; y: number; width: number; height: number; radius: number } {
  const touching = drawsTouching(cornerRadius, width, theme)
  const inset = touching ? 0 : GAP_PX
  const [across, down] = [width - inset * 2, height - inset * 2]
  const least = theme.ownColorRim ? OWN_BODY_LEAST_RADIUS : 0
  const radius = touching ? touchingCorner(width, height) : Math.max(0, Math.min(Math.max(least, cornerRadius - GAP_PX), across / 2, down / 2))
  return { x: x + inset, y: y + inset, width: across, height: down, radius }
}

// The cell in the rim, the body a gap in, one soft light in its middle. A round bead is its body alone, filling its
// cell so neighbours touch; one as light as the ground keeps its rim as a thin edge.
function drawOwnColorBead(context: DrawingContext, { x, y, size, width = size, height = size, cornerRadius, theme }: BeadShape, { rim, fill, satin, edged }: BeadInk): void {
  const open = isOpenWeave(cornerRadius, width)
  const { x: left, y: top, width: bodyWidth, height: bodyHeight, radius } = beadOutline({ x, y, width, height, cornerRadius }, theme)
  if (!open) {
    context.fillStyle = rim
    context.fillRect(x, y, width, height)
  }
  if (open && edged) {
    context.fillStyle = rim
    fillShape(context, left, top, bodyWidth, bodyHeight, radius)
    context.fillStyle = fill
    fillShape(context, left + RIM_PX, top + RIM_PX, bodyWidth - RIM_PX * 2, bodyHeight - RIM_PX * 2, Math.max(0, radius - RIM_PX))
  } else {
    context.fillStyle = fill
    fillShape(context, left, top, bodyWidth, bodyHeight, radius)
  }
  if (!satin) return
  const light = context.createRadialGradient(0, 0, 0, 0, 0, 1)
  light.addColorStop(0, rgbaText(satin.color, satin.centre))
  light.addColorStop(SATIN_MIDDLE_AT, rgbaText(satin.color, satin.middle))
  light.addColorStop(1, rgbaText(satin.color, 0))
  context.save()
  context.translate(left + bodyWidth * SATIN_CENTRE_X, top + bodyHeight * SATIN_CENTRE_Y)
  context.scale(bodyWidth * SATIN_RADIUS_X, bodyHeight * SATIN_RADIUS_Y)
  context.fillStyle = light
  context.beginPath()
  context.arc(0, 0, 1, 0, Math.PI * 2)
  context.fill()
  context.restore()
}

// Every shape is an opaque fill, so a finished bead covers whatever is under it (the bead on the cells layer, when
// drawn on the overlay).
function drawBeadShapes(context: DrawingContext, { x, y, size, width = size, height = size, cornerRadius, theme }: BeadShape, { rim, fill }: BeadInk): void {
  const outer = beadOutline({ x, y, width, height, cornerRadius }, theme)
  context.fillStyle = rim
  fillShape(context, outer.x, outer.y, outer.width, outer.height, outer.radius)
  context.fillStyle = fill
  fillShape(context, outer.x + RIM_PX, outer.y + RIM_PX, outer.width - RIM_PX * 2, outer.height - RIM_PX * 2, Math.max(0, outer.radius - RIM_PX))
}

/** The ink keeps its last bitmap while the size holds, as it does through a draw. */
function spriteFor(bead: BeadShape, ink: BeadInk, draw: (context: DrawingContext, bead: BeadShape, ink: BeadInk) => void): Sprite | undefined {
  const { size, width = size, height = size, cornerRadius } = bead
  const pixels = Math.max(1, Math.round(size * bead.deviceScale))
  const made = ink.sprite
  if (made && made.pixels === pixels && made.size === size && made.width === width && made.height === height && made.radius === cornerRadius) {
    return made.image
  }
  const [across, down] = [Math.max(1, Math.round(width * bead.deviceScale)), Math.max(1, Math.round(height * bead.deviceScale))]
  const key = `bead|${drawsTouching(cornerRadius, width, bead.theme) ? 'touching|' : ''}${pixels}|${size}|${width}x${height}|${cornerRadius}|${ink.rim}|${ink.fill}|${ink.satin ? 'satin' : 'flat'}${ink.edged ? '|edged' : ''}`
  const image = cachedSprite(key, across, width, (context) => draw(context, { ...bead, x: 0, y: 0 }, ink), down)
  ink.sprite = { pixels, size, width, height, radius: cornerRadius, image }
  return image
}

export function beadFill(color: string | null, dimmed: boolean, theme: ProjectTheme): string {
  return inkOf({ color, dimmed, theme }).fill
}

const EDGE_LINE_CONTRAST = 1.5

/** The one line between two round beads as light as the ground, as their two edges look side by side; none for a bead
 * that has no such edge. */
export function edgeLineOf(color: string, dimmed: boolean, theme: ProjectTheme): string | undefined {
  const { fill, edged } = inkOf({ color, dimmed, theme })
  const rgb = edged ? parseColor(fill) : undefined
  if (!rgb) return undefined
  let share = 0
  while (contrastRatio(rgb, rounded(mix(rgb, BLACK, share))) < EDGE_LINE_CONTRAST) share += 0.01
  return rgbText(mix(rgb, BLACK, share))
}

/** Redrawn thousands of times per drag or scroll, so a flat square is two rectangles and every other bead a cached
 * bitmap (a gradient per bead is too slow; so was one path a row). */
export const drawFlatBead: BeadDrawer = (context, bead) => {
  const known = inkOf(bead)
  const ink = bead.unedged && known.edged ? { ...known, edged: false } : known
  const ownColor = ink.satin !== undefined
  const draw = ownColor ? drawOwnColorBead : drawBeadShapes
  const asBitmap = ownColor || ((bead.cornerRadius > 0 || bead.dimmed) && bead.width === undefined)
  const sprite = asBitmap ? spriteFor(bead, ink, draw) : undefined
  if (sprite) {
    context.drawImage(sprite, bead.x, bead.y, bead.width ?? bead.size, bead.height ?? bead.size)
    return
  }
  draw(context, bead, ink)
}

/** Over a reference image: the rim stays opaque so the grid stays readable, the fill is at `opacity` so the picture
 * reads through. */
export function drawSeeThroughBead(context: DrawingContext, { x, y, size, width = size, height = size, cornerRadius, theme }: BeadShape, opacity: number): void {
  const outer = beadOutline({ x, y, width, height, cornerRadius }, theme)
  const inner = [outer.x + RIM_PX, outer.y + RIM_PX, outer.width - RIM_PX * 2, outer.height - RIM_PX * 2, Math.max(0, outer.radius - RIM_PX)] as const
  context.beginPath()
  roundedRectPath(context, outer.x, outer.y, outer.width, outer.height, outer.radius)
  roundedRectPath(context, ...inner)
  context.fillStyle = blendOver(theme.rim, theme.emptyBead)
  context.fill('evenodd')
  const alpha = context.globalAlpha
  context.globalAlpha = alpha * opacity
  context.fillStyle = theme.emptyBead
  fillShape(context, ...inner)
  context.globalAlpha = alpha
}

/** @internal Tests check the letter drawn on a dark bead. */
export const LETTER_ON_DARK = '#ffffff'
/** The design system's `ink`, the same in every theme because bead colors are. @internal Tests check the letter
 * drawn on a light bead. */
export const LETTER_ON_LIGHT = '#1f1f1f'

/** Luma, 0-255. */
const DARK_BEAD_LUMA = 140

/** Of the bead's shorter side. */
const LETTER_HEIGHT_SHARE = 0.56

/** In em, and what a second letter adds: a two-letter label shrinks to stay inside the bead. */
const LETTER_WIDTH_EM = 0.62
const LETTER_BASE_EM = 0.38

/** Sans capitals sit a little high when centred on the middle baseline; this lowers them, in em. */
const LETTER_DROP_EM = 0.04

export interface BeadLetter {
  x: number
  y: number
  size: number
  width?: number
  height?: number
  /** As painted (a hex): the letter is chosen against it. */
  color: string
  letter: string
  dimmed: boolean
  theme: ProjectTheme
  /** Where the page sets it (Black and white); else white or `ink` by the bead. */
  ink?: string
}

export function letterInk(color: string): string {
  const rgb = parseColor(color)
  return rgb && luma(rgb) < DARK_BEAD_LUMA ? LETTER_ON_DARK : LETTER_ON_LIGHT
}

/** Judged on the color the bead shows, a finished row's faded one included; a finished bead keeps its letter at the
 * same fade. */
export function drawBeadLetter(context: DrawingContext, { x, y, size, width = size, height = size, color, letter, dimmed, theme, ink }: BeadLetter): void {
  const shown = dimmed ? finishedColor(color, theme) : color
  const side = Math.min(width, height)
  const fontSize = (side * LETTER_HEIGHT_SHARE) / Math.max(1, letter.length * LETTER_WIDTH_EM + LETTER_BASE_EM)
  context.font = `600 ${fontSize}px Inter, system-ui, sans-serif`
  context.fillStyle = ink ?? (dimmed && theme.finished.whole ? finishedColor(letterInk(color), theme) : letterInk(shown))
  fillUpright(context, letter, { x: x + width / 2, y: y + height / 2 }, fontSize)
}

/** In the font and fill set, centred on `at`, as `drawUpright` has it. */
export function fillUpright(context: DrawingContext, text: string, at: { x: number; y: number }, fontSize: number): void {
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  drawUpright(context, at, () => context.fillText(text, 0, fontSize * LETTER_DROP_EM))
}

/** `draw` has `at` as its 0, 0. Undoes the turn (and any mirror) the bead is drawn at, keeping its size: what it draws
 * stands upright on the screen. */
export function drawUpright(context: DrawingContext, at: { x: number; y: number }, draw: () => void): void {
  const { a, b, c, d } = context.getTransform()
  const det = a * d - b * c
  const kept = Math.sqrt(Math.abs(det)) / det
  context.save()
  context.translate(at.x, at.y)
  if (det !== 0) context.transform(d * kept, -b * kept, -c * kept, a * kept, 0, 0)
  draw()
  context.restore()
}
