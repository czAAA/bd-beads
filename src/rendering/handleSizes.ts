// The canvas draws every resize handle from these, AppHandle from their CSS twins in design-values.css and bundle.css,
// which handleSizes.test.ts holds equal to them.

/** Screen px. */
export const HANDLE_PX = {
  /** A corner's two arms along the edges, `line` thick, standing `offset` outside the line. */
  bracket: { arm: 14, line: 3, radius: 4, offset: 3 },
  /** The corner under the pointer or being dragged; `disc` is a radius. */
  hot: { arm: 18, line: 4, disc: 16 },
  /** At an edge's middle, just outside the line. */
  bar: { length: 12, thickness: 4 },
  /** From its centre: a mouse or pen's, and a finger's, half the 44px `touch-target`. */
  reach: { fine: 14, touch: 22 },
} as const

/** So a small rectangle keeps an inside to move. */
export function reachLimit(box: { width: number; height: number }): number {
  return Math.min(box.width, box.height) / 3
}

export const HANDLE_HOT_DISC_ALPHA = 0.18
