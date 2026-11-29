import { describe, expect, it } from 'vitest'
import { pressBecomes, type CanvasPress, type CanvasPressStep } from './canvasPress'
import { DRAG_SLOP_PX } from './dragSlop'
import { CANVAS_HOLD_MS } from './hold'

/** What a press is after these steps, in order. */
function after(...steps: CanvasPressStep[]): CanvasPress | undefined {
  return steps.reduce<CanvasPress | undefined>(pressBecomes, undefined)
}

const RIGHT_DOWN: CanvasPressStep = { type: 'down', button: 2 }

describe('pressBecomes (spec 1072, the right button)', () => {
  it('waits when the right button goes down', () => {
    expect(after(RIGHT_DOWN)).toBe('waits')
  })

  it('still waits while the pointer has moved less than the drag slop', () => {
    expect(after(RIGHT_DOWN, { type: 'move', moved: DRAG_SLOP_PX - 0.5 })).toBe('waits')
  })

  it('is a pan once the pointer has moved the drag slop', () => {
    expect(after(RIGHT_DOWN, { type: 'move', moved: DRAG_SLOP_PX })).toBe('pan')
  })

  it('stays a pan when the pointer comes back to where it was pressed', () => {
    expect(after(RIGHT_DOWN, { type: 'move', moved: 20 }, { type: 'move', moved: 0 })).toBe('pan')
  })

  it('opens the ring when the button lifts before the pointer has moved the drag slop', () => {
    expect(after(RIGHT_DOWN, { type: 'lift' })).toBe('ring')
    expect(after(RIGHT_DOWN, { type: 'move', moved: 3 }, { type: 'lift' })).toBe('ring')
  })

  it('opens the ring once: a second lift is nothing', () => {
    expect(after(RIGHT_DOWN, { type: 'lift' }, { type: 'lift' })).toBe('nothing')
  })

  it('is nothing more when the button lifts after a pan', () => {
    expect(after(RIGHT_DOWN, { type: 'move', moved: 30 }, { type: 'lift' })).toBe('nothing')
  })

  it('does not decide a press of the left or the middle button', () => {
    for (const button of [0, 1]) {
      expect(after({ type: 'down', button })).toBeUndefined()
      expect(after({ type: 'down', button }, { type: 'move', moved: 30 })).toBeUndefined()
      expect(after({ type: 'down', button }, { type: 'lift' })).toBeUndefined()
    }
  })
})

/** A press of the main button by this pointer in this input mode. */
function down(pointerType: string, inputMode?: 'pen' | 'mouse'): CanvasPressStep {
  return { type: 'down', button: 0, pointerType, ...(inputMode ? { inputMode } : {}) }
}

const PEN_DOWN = down('pen', 'pen')
/** The lift of a press that stayed still for this many ms. */
const lift = (held: number, moved = 0): CanvasPressStep => ({ type: 'lift', held, moved })
const STILL = lift(CANVAS_HOLD_MS)

describe('pressBecomes (spec 1072, the drawing pointer\'s press, tickets 1065, 1268)', () => {
  it('times a hold for the pointer that draws: the pen in Pen mode, the finger in Mouse mode', () => {
    expect(after(down('pen', 'pen'))).toBe('held')
    expect(after(down('touch', 'mouse'))).toBe('held')
  })

  it('never times the pointer that moves the Canvas: a finger in Pen mode (a resting palm), the pen in Mouse mode', () => {
    expect(after(down('touch', 'pen'), STILL)).toBeUndefined()
    expect(after(down('pen', 'mouse'), STILL)).toBeUndefined()
  })

  it('never times a mouse\'s left button, in either mode', () => {
    expect(after(down('mouse', 'mouse'), STILL)).toBeUndefined()
    expect(after(down('mouse', 'pen'), STILL)).toBeUndefined()
  })

  it('times a finger and a pen alike where no input mode is set', () => {
    expect(after(down('touch'))).toBe('held')
    expect(after(down('pen'))).toBe('held')
  })

  it('times the main button only', () => {
    expect(after({ type: 'down', button: 1, pointerType: 'pen', inputMode: 'pen' })).toBeUndefined()
  })

  it('opens the ring when it lifts still at the hold\'s length or after', () => {
    expect(after(PEN_DOWN, STILL)).toBe('ring')
    expect(after(PEN_DOWN, lift(CANVAS_HOLD_MS * 20))).toBe('ring')
    expect(after(PEN_DOWN, { type: 'move', moved: DRAG_SLOP_PX - 0.5 }, lift(CANVAS_HOLD_MS, DRAG_SLOP_PX - 0.5))).toBe('ring')
  })

  it('is the tool\'s tap when it lifts still before that', () => {
    expect(after(PEN_DOWN, lift(CANVAS_HOLD_MS - 1))).toBe('nothing')
  })

  it('is the tool\'s drag once the pointer has moved the drag slop, before the hold\'s length or after, for good', () => {
    expect(after(PEN_DOWN, { type: 'move', moved: DRAG_SLOP_PX })).toBe('stroke')
    expect(after(PEN_DOWN, { type: 'move', moved: DRAG_SLOP_PX }, { type: 'move', moved: 0 })).toBe('stroke')
    expect(after(PEN_DOWN, { type: 'move', moved: DRAG_SLOP_PX }, STILL)).toBe('nothing')
  })

  it('is the tool\'s when it lifts the drag slop away, no move heard on the way', () => {
    expect(after(PEN_DOWN, lift(CANVAS_HOLD_MS, DRAG_SLOP_PX))).toBe('nothing')
  })

  it('is the tool\'s when a second finger lands (a pinch)', () => {
    expect(after(down('touch', 'mouse'), { type: 'finger' })).toBe('stroke')
    expect(after(down('touch', 'mouse'), { type: 'finger' }, STILL)).toBe('nothing')
  })

  it('opens nothing when it is cancelled', () => {
    expect(after(PEN_DOWN, { type: 'lift' })).toBe('nothing')
  })

  it('opens the ring once: a second lift is nothing', () => {
    expect(after(PEN_DOWN, STILL, STILL)).toBe('nothing')
  })
})
