import { BLACK_WHITE_BALANCE, channelsOf, mix, relativeLuminance, toHex, WHITE } from '../domain/color'

// The ground is what lies between round beads (Open weave), from which the bead look parts a pale round bead.

/** From the Background. */
const GROUND_TOWARD_WHITE = { dark: 0.05, light: 0.8 }

/** canvasBackgrounds.ts's rule. */
export function lookSideOf(background: string): 'dark' | 'light' {
  return relativeLuminance(channelsOf(background)) < BLACK_WHITE_BALANCE ? 'dark' : 'light'
}

export function pieceGroundOf(background: string): string {
  return toHex(mix(channelsOf(background), WHITE, GROUND_TOWARD_WHITE[lookSideOf(background)]))
}
