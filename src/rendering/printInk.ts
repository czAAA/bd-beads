import { BLACK_WHITE_BALANCE, fromHex, luma, relativeLuminance, toHex } from '../domain/color'
import { BLACK_TONE } from '../domain/printTones'
import { PRINT_THEME, type ProjectTheme } from './beadLook'
import { PRINT_COLORS } from './printColors'
import type { PrintText } from './printText'

// For every printed page after the Cover page, which is always in color.

type PrintColors = { readonly [Role in keyof typeof PRINT_COLORS]: string }

export interface PrintInk {
  oneInk: boolean
  colors: PrintColors
  /** The fill, and the Swatch letter's color on it, of a chart bead or a swatch. */
  fill(hex: string): string
  letter(hex: string): string
  /** Its cell lines give way to paper, so two black beads never run together. */
  solid(hex: string): boolean
  /** A bead on the overview carries no letter: its color, or its color's own grey; and the theme it is drawn in. */
  overview(hex: string): string
  overviewTheme: ProjectTheme
}

/** By the same balance as markOn (`--print-letter-balance`); ink on a color it cannot read. @internal Its test
 * checks the switch from ink to white on its own. */
export function letterColor(hex: string): string {
  const rgb = fromHex(hex)
  return !rgb || relativeLuminance(rgb) > BLACK_WHITE_BALANCE ? PRINT_COLORS.ink : PRINT_COLORS.paper
}

export const COLOR_INK: PrintInk = {
  oneInk: false,
  colors: PRINT_COLORS,
  fill: (hex) => hex,
  letter: letterColor,
  solid: () => false,
  overview: (hex) => hex,
  overviewTheme: PRINT_THEME,
}

const BLACK = '#000000'
/** For what the print theme tints warm: an empty position's mark and bead. */
const NEUTRAL = '#d8d8d8'

/** No board under the beads, and nothing warm. */
const ONE_INK_THEME: ProjectTheme = { ...PRINT_THEME, background: PRINT_COLORS.paper, canvas: PRINT_COLORS.paper, positionMark: NEUTRAL, emptyBead: NEUTRAL }

/** The board is the paper, as the overview has no pale board in one ink. */
const ONE_INK_COLORS: PrintColors = {
  ...(Object.fromEntries(Object.keys(PRINT_COLORS).map((role) => [role, BLACK])) as Record<keyof typeof PRINT_COLORS, string>),
  paper: PRINT_COLORS.paper,
  board: PRINT_COLORS.paper,
}

/** `share` of full black, as a fill. */
function toneHex(share: number): string {
  const level = Math.round(255 * (1 - share))
  return toHex({ r: level, g: level, b: level })
}

export function printInkOf(words: Pick<PrintText, 'tones'>): PrintInk {
  const { tones } = words
  if (!tones) return COLOR_INK
  const toneOf = (hex: string) => tones[hex] ?? 0
  return {
    oneInk: true,
    colors: ONE_INK_COLORS,
    fill: (hex) => toneHex(toneOf(hex)),
    letter: (hex) => (toneOf(hex) === BLACK_TONE ? PRINT_COLORS.paper : BLACK),
    solid: (hex) => toneOf(hex) === BLACK_TONE,
    overview: (hex) => {
      const rgb = fromHex(hex)
      return rgb ? toneHex(1 - luma(rgb) / 255) : NEUTRAL
    },
    overviewTheme: ONE_INK_THEME,
  }
}
