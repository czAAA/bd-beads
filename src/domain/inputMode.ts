/** In Pen mode only the pen draws, so a resting palm does not paint; in Mouse mode a finger or mouse draws and the
 * pen moves the Canvas. */
export type InputMode = 'pen' | 'mouse'

export const DEFAULT_INPUT_MODE: InputMode = 'mouse'

/** The pen's marker stands off the tip away from this hand. */
export type Handedness = 'right' | 'left'

/** By `PointerEvent.pointerType`; the others move the Canvas. */
export function pointerDraws(mode: InputMode, pointerType: string): boolean {
  return (pointerType === 'pen') === (mode === 'pen')
}
