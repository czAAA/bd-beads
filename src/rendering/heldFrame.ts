import type { DrawingContext, ProjectTheme } from './beadLook'
import type { FrameRef } from '../domain/grid'
import type { Region } from './surfaceView'

/** In the drawing's px, with the margin sheet's own corners. */
export type SheetShape = Region & { radius: number }

export interface HeldFrameLook {
  frame: FrameRef
  sheet: SheetShape
  /** Every other Frame's sheet, `met` where the held one is over it. */
  taken: readonly (SheetShape & { met: boolean })[]
  landing?: SheetShape
}

/** `--frame-taken-fill`, `--frame-taken-met-fill` and `--frame-landing-width`. @internal The test reads them. */
export const HELD_FRAME = { taken: 0.12, met: 0.3, landingPx: 2 }

/** Over the other Frames, then cleared under the held one, whose own overlay comes next: nothing of theirs shows
 * through it. */
export function drawTakenPlaces(context: DrawingContext, { sheet, taken }: Pick<HeldFrameLook, 'sheet' | 'taken'>, pixelRatio: number, theme: ProjectTheme): void {
  context.save()
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
  context.fillStyle = theme.danger
  for (const { x, y, width, height, radius, met } of taken) {
    context.globalAlpha = met ? HELD_FRAME.met : HELD_FRAME.taken
    context.beginPath()
    context.roundRect(x, y, width, height, radius)
    context.fill()
  }
  context.beginPath()
  context.roundRect(sheet.x, sheet.y, sheet.width, sheet.height, sheet.radius)
  context.clip()
  context.clearRect(sheet.x, sheet.y, sheet.width, sheet.height)
  context.restore()
}

/** Over everything, the held Frame too. */
export function drawLanding(context: DrawingContext, { x, y, width, height, radius }: SheetShape, pixelRatio: number, theme: ProjectTheme): void {
  const inset = HELD_FRAME.landingPx / 2
  context.save()
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
  context.strokeStyle = theme.accent
  context.lineWidth = HELD_FRAME.landingPx
  context.setLineDash([])
  context.beginPath()
  context.roundRect(x + inset, y + inset, width - 2 * inset, height - 2 * inset, Math.max(0, radius - inset))
  context.stroke()
  context.restore()
}
