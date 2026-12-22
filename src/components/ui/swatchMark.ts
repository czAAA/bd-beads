import { BLACK_WHITE_BALANCE, fromHex, relativeLuminance } from '../../domain/color'

/** Whichever contrasts more with the swatch's hex, whatever the theme. */
export function markOn(swatch: string): 'dark' | 'light' {
  const rgb = fromHex(swatch)
  return rgb && relativeLuminance(rgb) > BLACK_WHITE_BALANCE ? 'dark' : 'light'
}
