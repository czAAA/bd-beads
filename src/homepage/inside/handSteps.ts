import type { GridPosition } from '../../domain/grid'
import type { Hand } from './hand'
import { DEMO_COLORS, demoSwatchId, onCanvas, type DemoColor, type DemoFrame } from './demoProjects'
import type { TraceBead } from './peacockTrace'

// Shared by What's inside's rows and the Academy's demos.

/** Its Bead's default colors, and Ring's own three, named as Custom color names what it adds. */
export const SWATCH_IDS = Object.fromEntries((Object.keys(DEMO_COLORS) as DemoColor[]).map((color) => [color, demoSwatchId(color)])) as Record<DemoColor, string>

/** Through the color popover. */
export async function pickSwatch(hand: Hand, id: string): Promise<void> {
  await hand.press('pill-color')
  await hand.press(() => hand.root.querySelector(`[data-testid="palette-swatch"][data-color-id="${id}"]`))
  if (hand.root.querySelector('[data-testid="color-popover"]')) await hand.press('color-popover-close')
}

/** A recent swatch, or the color popover for one that isn't recent. */
export async function pickColor(hand: Hand, color: DemoColor): Promise<void> {
  const hex = DEMO_COLORS[color]
  const recent = () => [...hand.root.querySelectorAll('[data-testid="pill-recent"]')].find((button) => button.getAttribute('aria-label')?.toLowerCase().includes(hex))
  if (recent()) await hand.press(recent)
  else await pickSwatch(hand, SWATCH_IDS[color])
}

/** On Ring's Canvas. */
export function beadsOn(frame: DemoFrame, beads: readonly TraceBead[]): GridPosition[] {
  return beads.map(([line, along]) => onCanvas(frame, line, along))
}

/** For a drag over the whole of it. */
export function cornersOf(frame: DemoFrame): [GridPosition, GridPosition] {
  return [onCanvas(frame, 0, 0), onCanvas(frame, frame.columns - 1, frame.rows - 1)]
}

/** The bar arms itself a moment after a Selection, so a stylus tap that selects doesn't press it too; applied at
 * once there is no tap to guard against, so the hand reaches the button's handler rather than wait for it to arm. */
export async function pressSelectionBar(hand: Hand, id: 'frame' | 'clear', run: () => void): Promise<void> {
  if (!hand.instant) {
    await hand.press(`context-bar-${id}`)
    return
  }
  run()
  await hand.wait(0)
}

