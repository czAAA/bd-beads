import { DRAG_SLOP_PX } from './dragSlop'
import { CANVAS_HOLD_MS } from './hold'
import { pointerDraws, type InputMode } from './inputMode'

/** The right button: */
type RightPress =
  /** it has not yet told a click from a drag, */
  | 'waits'
  /** or it moves the Canvas until it lifts. */
  | 'pan'

/** The drawing pointer: */
type DrawingPress =
  /** it has not moved the drag slop, so its lift may still ask for the ring though its tool has started, */
  | 'held'
  /** or it is the tool's for good. */
  | 'stroke'

/** `ring` once its lift opens the Radial toolbox, `nothing` once it is over. */
export type CanvasPress = RightPress | DrawingPress | 'ring' | 'nothing'

/** `moved` is px from where it went down, `held` the time by the events' own clock. A cancelled press lifts with
 * neither. */
export type CanvasPressStep =
  | { type: 'down'; button: number; pointerType?: string; inputMode?: InputMode }
  | { type: 'move'; moved: number }
  | { type: 'finger' }
  | { type: 'lift'; held?: number; moved?: number }

/** A pen's barrel button reports as it too. */
const RIGHT_BUTTON = 2

/** Never a mouse, whose right click opens the ring, nor the pointer that moves the Canvas (a resting palm in Pen
 * mode). */
function timesHold(step: Extract<CanvasPressStep, { type: 'down' }>): boolean {
  const onGlass = step.pointerType === 'touch' || step.pointerType === 'pen'
  return step.button === 0 && onGlass && (step.inputMode === undefined || pointerDraws(step.inputMode, step.pointerType ?? ''))
}

function liftsStill(step: Extract<CanvasPressStep, { type: 'lift' }>): boolean {
  return (step.held ?? 0) >= CANVAS_HOLD_MS && (step.moved ?? 0) < DRAG_SLOP_PX
}

/** The drawing pointer's press is its tool's for good once moved `DRAG_SLOP_PX` or joined by a finger, but lifted
 * still after `CANVAS_HOLD_MS` it opens the ring (ADR 0098). */
export function pressBecomes(press: CanvasPress, step: Exclude<CanvasPressStep, { type: 'down' }>): CanvasPress
export function pressBecomes(press: CanvasPress | undefined, step: CanvasPressStep): CanvasPress | undefined
export function pressBecomes(press: CanvasPress | undefined, step: CanvasPressStep): CanvasPress | undefined {
  if (step.type === 'down') return step.button === RIGHT_BUTTON ? 'waits' : timesHold(step) ? 'held' : undefined
  if (press === undefined) return undefined
  if (step.type === 'lift') return press === 'waits' || (press === 'held' && liftsStill(step)) ? 'ring' : 'nothing'
  if (step.type === 'finger') return press === 'held' ? 'stroke' : press
  if (step.moved < DRAG_SLOP_PX) return press
  return press === 'waits' ? 'pan' : press === 'held' ? 'stroke' : press
}
