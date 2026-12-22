import { BLACK, BLACK_WHITE_BALANCE, channelsOf, contrastRatio, mix, relativeLuminance, toHex, WHITE } from '../domain/color'

// Colors are the `margin-line` token copied (a canvas can't read CSS); canvasBackgrounds.test.ts checks them.

export interface MarginLook {
  fill: string
  /** The inner border (`margin-line`). */
  line: string
  /** The hairline round its outside, and its px: `margin-line` 1px, black 2px in high contrast. */
  edge: string
  edgeWidth: number
  /** Regular and every 5th, readable on `fill`. */
  ruler: string
  rulerStrong: string
}

/** Toward white in the dark look, toward black in the light one, hue kept. */
const AUTO_STEP = 0.05
/** WCAG AA for text, and AAA for a strong one: on the margin and on a Custom Canvas color alike. */
export const RULER_CONTRAST = 4.5
export const STRONG_RULER_CONTRAST = 7

/** `margin-line`: a dark tint on a light sheet, a light tint on a dark one. */
const MARGIN_LINE = { light: 'rgba(20,20,19,.16)', dark: 'rgba(255,255,255,.18)' } as const

export function autoMarginColor(canvas: string, look: 'light' | 'dark'): string {
  return toHex(mix(channelsOf(canvas), look === 'dark' ? WHITE : BLACK, AUTO_STEP))
}

/** Moves toward white on a dark background and black on a light one; that ink itself when no grey reads. */
export function readableGrey(start: string, ratio: number, background: string): string {
  const behind = channelsOf(background)
  const dark = relativeLuminance(behind) < BLACK_WHITE_BALANCE
  for (let level = channelsOf(start).r; level >= 0 && level <= 255; level += dark ? 1 : -1) {
    const grey = { r: level, g: level, b: level }
    if (contrastRatio(grey, behind) >= ratio) return toHex(grey)
  }
  return toHex(dark ? WHITE : BLACK)
}

export function marginLookOn(fill: string, look: { ruler: string; rulerStrong: string }): MarginLook {
  const line = MARGIN_LINE[relativeLuminance(channelsOf(fill)) < BLACK_WHITE_BALANCE ? 'dark' : 'light']
  return {
    fill,
    line,
    edge: line,
    edgeWidth: 1,
    ruler: readableGrey(look.ruler, RULER_CONTRAST, fill),
    rulerStrong: readableGrey(look.rulerStrong, STRONG_RULER_CONTRAST, fill),
  }
}
