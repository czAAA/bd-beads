/** Its button's hit area on touch, `--touch-target`. */
export const NEEDLE_HIT_PX = 44

/** Where the needle at a Frame's current row lies on the drawing area, in its px. */
export interface NeedleAnchor {
  /** Its middle, or as near as its button fits in the view. */
  x: number
  y: number
  length: number
  /** Of its full size: a small sheet's is smaller, and a tablet's expanded one's with small beads. */
  scale: number
  /** Clockwise from pointing right. */
  degrees: number
  /** Whether its point is: false past the view's edge or under the paper round an expanded Frame's rows. */
  seen: boolean
}
