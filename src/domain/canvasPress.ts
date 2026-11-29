import { DRAG_SLOP_PX } from './dragSlop'
import { CANVAS_HOLD_MS } from './hold'
import { pointerDraws, type InputMode } from './inputMode'

/** What a press on the Canvas is so far (spec 1072, "what a press becomes"). The right button: */
type RightPress =
  /** it has not yet told a click from a drag, */
  | 'waits'
  /** or it moves the Canvas until it lifts. */
  | 'pan'

/** The drawing pointer (tickets 1065, 1268): */
type DrawingPress =
  /** it has not moved the drag slop, so its lift may still ask for the ring while its tool has started, */
  | 'held'
  /** or it is the tool's for good. */
  | 'stroke'

/** What a press is so far; `ring` once its lift opens the Radial toolbox, `nothing` once it is over. */
export type CanvasPress = RightPress | DrawingPress | 'ring' | 'nothing'

/** What happens to a press: its button goes down (pointer's kind and input mode, for a hold), its pointer is `moved` px
 * from where it went down, a second `finger` lands, or it lifts, `held` this long by the events' own times and `moved`
 * from where it went down. A cancelled press lifts with neither. */
export type CanvasPressStep =
  | { type: 'down'; button: number; pointerType?: string; inputMode?: InputMode }
  | { type: 'move'; moved: number }
  | { type: 'finger' }
  | { type: 'lift'; held?: number; moved?: number }

/** The mouse's right button, which a pen's barrel button reports too. */
const RIGHT_BUTTON = 2

/** Whether a press may be a hold (ticket 1065): the main button of a finger or a pen that draws in the input mode.
 * Never a mouse, whose right click opens the ring, nor the pointer that moves the Canvas (a resting palm in Pen mode). */
function timesHold(step: Extract<CanvasPressStep, { type: 'down' }>): boolean {
  const onGlass = step.pointerType === 'touch' || step.pointerType === 'pen'
  return step.button === 0 && onGlass && (step.inputMode === undefined || pointerDraws(step.inputMode, step.pointerType ?? ''))
}

/** Whether a drawing press lifted so was still all along, for at least the hold's length. */
function liftsStill(step: Extract<CanvasPressStep, { type: 'lift' }>): boolean {
  return (step.held ?? 0) >= CANVAS_HOLD_MS && (step.moved ?? 0) < DRAG_SLOP_PX
}

/** What a press becomes at each step (tickets 1074, 1064, 1268; ADR 0098). The right button waits, pans once moved
 * `DRAG_SLOP_PX`, or opens the ring at its lift. The drawing pointer's is its tool's: for good once moved as far or
 * joined by a finger, but lifted still after `CANVAS_HOLD_MS` it opens the ring. None for a press it does not decide. */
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
