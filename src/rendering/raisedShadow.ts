import type { LayoutPoint } from '../domain/frameLayout'
import type { FrameRef } from '../domain/grid'
import { frameById } from '../domain/layerRecord'
import { frameWeave } from '../domain/layerWeave'
import { rowProgressOf } from '../domain/rowProgress'
import { boxLoop, type Loop } from './areaOutline'
import { beadAreaOf, loopsOf, type BeadArea } from './beadArea'
import { type DrawingContext, type ProjectTheme } from './beadLook'
import { drawsDraft } from './draftRenderer'
import { casterGrowth, passCells } from './passCells'
import { lookSideOf } from './pieceGround'
import type { DrawnProject } from './projectRenderer'
import { geometryDrawnAlone, type Space } from './space'

// A hard shadow under the current pass, drawn by the overlay, and a blurred one round and below the rows marked done,
// drawn with the Frame's beads.

/** `blur` is the done rows' (a CSS `blur()`); `down` is in px at 100% zoom, on the screen whatever the turn. */
const RAISED_SHADOW = { blur: 5, down: 2, opacity: { dark: 0.72, light: 0.24 } } as const

/** Further than any Frame reaches in its own px: the outer edge of the cut round the done rows' shadow. */
const OUTSIDE_PX = 1e7

/** Light and dark on screen only, told by the full look's own-color rim, and not the draft look. */
export function showsShadow(deviceScale: number, theme: ProjectTheme): boolean {
  return !!theme.ownColorRim && !drawsDraft(deviceScale)
}

function shadowColorOf(theme: ProjectTheme): string {
  return `rgba(0, 0, 0, ${RAISED_SHADOW.opacity[lookSideOf(theme.canvas)]})`
}

/** Moved down the screen whatever the layer's turn. No blur, so nothing for Safari to be slow over. */
export function dropShadow(context: DrawingContext, deviceScale: number, theme: ProjectTheme, trace: () => void): void {
  const { a = 1, b = 0, c = 0, d = 1, e = 0, f = 0 } = context.getTransform()
  context.save()
  context.setTransform(a, b, c, d, e, f + RAISED_SHADOW.down * deviceScale)
  context.beginPath()
  trace()
  context.fillStyle = shadowColorOf(theme)
  context.fill()
  // Emptied: WebKit moves the current path again at every later change of transform.
  context.beginPath()
  context.restore()
}

/** The shapes `trace` adds lie left of the device's pixels, past the rightmost of `corners`, and the shadow is cast
 * back, so only the shadow shows (Safari took seconds over a blurred path of many shapes). */
function castShadow(context: DrawingContext, corners: readonly LayoutPoint[], deviceScale: number, theme: ProjectTheme, trace: (dx: number, dy: number) => void): void {
  const m = context.getTransform()
  const { a = 1, b = 0, c = 0, d = 1, e = 0 } = m
  let right = 0
  for (const { x, y } of corners) right = Math.max(right, a * x + c * y + e)
  const aside = Math.ceil(right) + 2
  // That shift to the left in the device's px, in the layer's own.
  const det = a * d - b * c
  const [dx, dy] = [(-aside * d) / det, (aside * b) / det]
  context.save()
  context.beginPath()
  trace(dx, dy)
  context.fillStyle = '#000'
  context.shadowColor = shadowColorOf(theme)
  context.shadowBlur = RAISED_SHADOW.blur * 2 * deviceScale
  context.shadowOffsetX = aside
  context.shadowOffsetY = RAISED_SHADOW.down * deviceScale
  context.fill()
  // Emptied: WebKit moves the current path again at every later change of transform.
  context.beginPath()
  context.restore()
}

function traceLoops(context: DrawingContext, loops: readonly Loop[], dx = 0, dy = 0): void {
  for (const loop of loops) {
    loop.forEach(({ x, y }, at) => context[at === 0 ? 'moveTo' : 'lineTo'](x + dx, y + dy))
    context.closePath()
  }
}

/** Kept while a Frame's sheet, place and pointer stay: a pan draws the Frame again and must not walk its done beads. */
const doneAreas = new Map<FrameRef, { key: string; area: BeadArea }>()

function doneAreaOf(project: DrawnProject, space: Space, ref: FrameRef): BeadArea | undefined {
  const done = rowProgressOf(project, ref)
  if (done <= 0) return undefined
  const { beads: _beads, centre: _centre, ...sheet } = frameById(project, ref) ?? {}
  const key = JSON.stringify([sheet, frameWeave(project, ref), rowProgressOf(project, ref), space.origin, space.rows, space.columns, space.hasFrame])
  const kept = doneAreas.get(ref)
  if (kept?.key === key) return kept.area
  const passes = Array.from({ length: done }, (_, pass) => pass)
  const area = beadAreaOf(passCells(project, space, geometryDrawnAlone(project, ref), passes, ref))
  doneAreas.set(ref, { key, area })
  return area
}

/** Drawn over the Frame's beads, whose px are `scale` of the context's: cut to outside the done area's outline, so
 * the faded beads show as they are. Straight edges alone, so its cost grows with the area's edge (ADR 0104). */
export function drawDoneShadow(context: DrawingContext, project: DrawnProject, space: Space, ref: FrameRef, deviceScale: number, theme: ProjectTheme, scale = 1): void {
  if (!showsShadow(deviceScale, theme)) return
  const area = doneAreaOf(project, space, ref)
  if (!area) return
  const weave = frameWeave(project, ref)
  context.save()
  if (scale !== 1) context.scale(scale, scale)
  context.beginPath()
  traceLoops(context, [boxLoop({ x: -OUTSIDE_PX, y: -OUTSIDE_PX, width: 2 * OUTSIDE_PX, height: 2 * OUTSIDE_PX }), ...loopsOf(area, 0, weave, theme)])
  context.clip('evenodd')
  const casters = loopsOf(area, casterGrowth(weave, theme), weave, theme)
  castShadow(context, casters.flat(), deviceScale, theme, (dx, dy) => traceLoops(context, casters, dx, dy))
  context.restore()
}
