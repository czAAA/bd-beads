import type { Box } from '../domain/weaveGeometry'

// The Frame as it was drawn turns over the Frame drawn turned, which shows once it has. Its CSS twin in
// design-values.css is held to this by frameTurn.test.ts.

/** `--frame-turn-duration`, on `--ease-standard`. */
export const FRAME_TURN_MS = 150

/** `image` is a copy of the beads' canvas as it was before the press, `from` the Frame's box in it, `to` the box it
 * lies in now; `progress` runs from 0 to 1, eased. */
export interface FrameTurnFrame {
  image: CanvasImageSource
  from: Box
  to: Box | undefined
  paper: string
  progress: number
  /** The canvas's first px in the drawing area, its bitmap px per drawing px, and its bitmap's size. */
  origin: { x: number; y: number }
  ratio: number
  bitmap: { width: number; height: number }
}

/** The box the Frame lies in now is covered with its paper first, so the Frame drawn turned is not seen twice; the
 * turning one's middle slides to the middle it has now. */
export function drawFrameTurn(context: CanvasRenderingContext2D, { image, from, to, paper, progress, origin, ratio, bitmap }: FrameTurnFrame): void {
  context.setTransform(1, 0, 0, 1, 0, 0)
  context.clearRect(0, 0, bitmap.width, bitmap.height)
  context.setTransform(ratio, 0, 0, ratio, -origin.x * ratio, -origin.y * ratio)
  if (to) {
    context.fillStyle = paper
    context.fillRect(to.x, to.y, to.width, to.height)
  }
  const end = to ?? from
  const middle = (box: Box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 })
  const [was, now] = [middle(from), middle(end)]
  context.translate(was.x + (now.x - was.x) * progress, was.y + (now.y - was.y) * progress)
  context.rotate((progress * Math.PI) / 2)
  const source = { x: (from.x - origin.x) * ratio, y: (from.y - origin.y) * ratio, width: from.width * ratio, height: from.height * ratio }
  context.drawImage(image, source.x, source.y, source.width, source.height, -from.width / 2, -from.height / 2, from.width, from.height)
  context.setTransform(1, 0, 0, 1, 0, 0)
}
