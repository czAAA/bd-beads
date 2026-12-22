import { nearestQuarterTurn } from '../domain/canvasOrientation'
import type { Rotation } from '../domain/grid'
import type { Scroll } from './surfaceView'
import type { TableTurnView } from './tableTurnView'

// The Canvas and each Frame are drawn at their own nearest quarter turn on the one square the Table turn leans
// (`tableTurnView`). Layers differ by quarter turns alone, so they lean alike; a turn of the Canvas alone leaves the
// Frame's drawing where it is.

export interface LayerDrawing {
  /** The drawn Project's Canvas's: the Frame's own is this plus its quarter turns on the Canvas. */
  rotation: Rotation
  /** The drawing's top-left, in its displayed px: the view's scroll less how far the larger square the Table turn
   * draws on reaches past the screen. */
  scroll: Scroll
}

export function canvasDrawing(view: TableTurnView, orientation: number, scroll: Scroll): LayerDrawing {
  const { offset } = view
  return { rotation: nearestQuarterTurn(orientation), scroll: offset.x === 0 && offset.y === 0 ? scroll : { x: scroll.x - offset.x, y: scroll.y - offset.y } }
}

/** The Frame's centre in its drawing's displayed px at scroll 0, and where it shows on the screen. */
export interface FramePin {
  displayed: Scroll
  onScreen: Scroll
}

/** Its Canvas drawn at `rotation`, scrolled so the Frame's centre shows where `pin` says. */
export function frameDrawing({ view, rotation, pin }: { view: TableTurnView; rotation: Rotation; pin: () => FramePin }): LayerDrawing {
  const { displayed, onScreen } = pin()
  const at = view.toDrawn(onScreen)
  return { rotation, scroll: { x: displayed.x - at.x, y: displayed.y - at.y } }
}
