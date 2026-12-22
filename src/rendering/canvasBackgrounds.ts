import type { Background } from '../domain/project'
import { nearestKept } from '../domain/background'
import { BLACK, BLACK_WHITE_BALANCE, channelsOf, contrastRatio, mix, relativeLuminance, toHex, WHITE } from '../domain/color'
import type { ResolvedTheme } from '../theme/theme'
import { PROJECT_THEMES, type ProjectTheme } from './beadLook'
import { autoMarginColor, marginLookOn, readableGrey, RULER_CONTRAST, STRONG_RULER_CONTRAST } from './marginLook'

// The app stores the choice's number, not its color, so switching theme keeps the position. Colors are tokens
// `canvas-bg-1`..`3` copied (a canvas can't read CSS); canvasBackgrounds.test.ts checks them.
type ListedBackgroundId = 'studio' | 'stone' | 'pebble' | 'night' | 'ink' | 'slate'

/** A position in the theme's list, or `custom` for the person's own Custom color. */
export type CanvasChoice = number | 'custom'

export interface CanvasBackground {
  id: ListedBackgroundId | 'custom'
  color: string
  /** The look a Custom color is drawn in, whatever the theme. */
  base?: 'light' | 'dark'
  /** Where the theme's own would not read on this background. A Custom color's marker too, where the look's would
   * not. */
  look?: { emptyBead: string; ruler: string; rulerStrong?: string; marker?: string }
}

type ListedBackground = CanvasBackground & { id: ListedBackgroundId }

const LIGHT: readonly ListedBackground[] = [
  { id: 'studio', color: '#fafafa' },
  { id: 'stone', color: '#e6e3de', look: { emptyBead: '#cbc6bf', ruler: '#5c5c5c' } },
  { id: 'pebble', color: '#cdcac4', look: { emptyBead: '#b3afa8', ruler: '#444444', rulerStrong: '#262626' } },
]

const DARK: readonly ListedBackground[] = [
  { id: 'night', color: '#202020' },
  { id: 'ink', color: '#0e0e0e', look: { emptyBead: '#2c2c2c', ruler: '#8c8c8c' } },
  { id: 'slate', color: '#3b3e43', look: { emptyBead: '#50545a', ruler: '#b4b4b4' } },
]

/** None in high contrast, where the drawing area is white. */
export function canvasBackgrounds(theme: ResolvedTheme): readonly ListedBackground[] {
  if (theme === 'light') return LIGHT
  return theme === 'dark' ? DARK : []
}

export interface BackgroundPick {
  choice: CanvasChoice
  customColor?: string
}

export function pickOf(background: Background): BackgroundPick {
  return typeof background === 'number' ? { choice: background } : { choice: 'custom', customColor: background }
}

const FIRST_BACKGROUND = 1

/** Custom with no color is the first position. */
export function backgroundOfPick({ choice, customColor }: BackgroundPick): Background {
  return choice === 'custom' ? (customColor ?? FIRST_BACKGROUND) : choice
}

/** A stored number out of range, or Custom with no Custom color, shows the first. */
export function shownChoice(theme: ResolvedTheme, choice: CanvasChoice, customColor?: string): CanvasChoice {
  if (choice === 'custom') return customColor ? 'custom' : 1
  return choice >= 1 && choice <= canvasBackgrounds(theme).length ? choice : 1
}

/** Undefined in high contrast, which stays white even for Custom. */
export function canvasBackgroundOf(theme: ResolvedTheme, choice: CanvasChoice, customColor?: string): CanvasBackground | undefined {
  const list = canvasBackgrounds(theme)
  if (!list.length) return undefined
  const shown = shownChoice(theme, choice, customColor)
  return shown === 'custom' ? customBackground(customColor!) : list[shown - 1]
}

/** Night's own step to its `#3c3c3c`. */
const EMPTY_BEAD_STEP = 0.125
/** WCAG for a graphic; under it the marker takes the look's ink. */
const MARKER_CONTRAST = 3

function customBackground(color: string): CanvasBackground {
  const background = channelsOf(color)
  const dark = relativeLuminance(background) < BLACK_WHITE_BALANCE
  const base = PROJECT_THEMES[dark ? 'dark' : 'light']
  const ink = dark ? WHITE : BLACK
  return {
    id: 'custom',
    color,
    base: dark ? 'dark' : 'light',
    look: {
      emptyBead: toHex(mix(background, ink, EMPTY_BEAD_STEP)),
      ruler: readableGrey(base.ruler, RULER_CONTRAST, color),
      rulerStrong: readableGrey(base.rulerStrong, STRONG_RULER_CONTRAST, color),
      marker: contrastRatio(channelsOf(base.marker), background) >= MARKER_CONTRAST ? base.marker : base.outline,
    },
  }
}

const OFF_SHAPE_STEP = 0.5

/** The theme's token, which every listed Background is lighter than, or, for a Custom color as dark as the token or
 * darker, that color darkened itself. */
function offShapeOn(token: string, background: string): string {
  const own = channelsOf(background)
  return relativeLuminance(own) > relativeLuminance(channelsOf(token)) ? token : toHex(mix(own, BLACK, OFF_SHAPE_STEP))
}

export type MarginChoice = 'auto' | CanvasChoice

export interface MarginPick {
  choice: MarginChoice
  customColor?: string
}

const AUTO_MARGIN: MarginPick = { choice: 'auto' }

/** Auto is the Canvas color one step off, in the look it is drawn in. A number out of range, or Custom with no
 * color, is Auto; high contrast is white. */
export function marginColorOf(theme: ResolvedTheme, choice: CanvasChoice, customColor?: string, margin: MarginPick = AUTO_MARGIN): string {
  const background = canvasBackgroundOf(theme, choice, customColor)
  if (!background) return PROJECT_THEMES.contrast.margin.fill
  const picked = margin.choice === 'auto' ? undefined : margin.choice === 'custom' ? margin.customColor : canvasBackgrounds(theme)[margin.choice - 1]?.color
  return picked ?? autoMarginColor(background.color, background.base ?? (theme === 'dark' ? 'dark' : 'light'))
}

/** Exports don't use this: they print on PRINT_THEME. */
export function canvasTheme(theme: ResolvedTheme, choice: CanvasChoice, customColor?: string, margin: MarginPick = AUTO_MARGIN): ProjectTheme {
  const background = canvasBackgroundOf(theme, choice, customColor)
  const base = PROJECT_THEMES[background?.base ?? theme]
  if (!background) return base
  const look: ProjectTheme = { ...base, canvas: background.color, background: background.color }
  if (background.look) {
    look.ruler = background.look.ruler
    look.rulerStrong = background.look.rulerStrong ?? base.rulerStrong
    look.marker = background.look.marker ?? base.marker
    look.positionMark = background.look.emptyBead
    look.emptyBead = background.look.emptyBead
  }
  look.offShape = offShapeOn(base.offShape, background.color)
  look.margin = marginLookOn(marginColorOf(theme, choice, customColor, margin), look)
  return look
}

// The first list had these names in this order; the stored number meant one of them. The second had five in each theme,
// before three were kept.
const FIRST_LIGHT = ['studio', 'linen', 'sage', 'mist', 'blush']
const FIRST_DARK = ['night', 'ink', 'midnight', 'olive', 'umber', 'ash']
const FIVE_LIGHT = ['studio', 'linen', 'stone', 'fog', 'pebble']
const FIVE_DARK = ['night', 'ink', 'midnight', 'ash', 'slate']

/** Moved by name into the list of five (a dropped background falls back to the theme's default, Mist becomes Fog,
 * Ash moves up from 6 to 4) and from there to its nearest kept one. */
export function migratedChoice(theme: ResolvedTheme, stored: number): number {
  const dark = theme === 'dark'
  const first = (dark ? FIRST_DARK : FIRST_LIGHT)[stored - 1]
  const renamed = first === 'mist' ? 'fog' : first
  const index = (dark ? FIVE_DARK : FIVE_LIGHT).findIndex((name) => name === renamed)
  return nearestKept(index + 1 || 1)
}
