// The one pass closes on the first word. The line is the brand, not copy: the same in every language.
export const SLOGAN_WORDS = [
  'beads',
  'draw',
  'joy',
  'weave',
  'create',
  'art',
  'canvas',
  'possibility',
  'play',
  'wonder',
  'pattern',
  'ideas',
] as const

/** `--slogan-hold` and `--slogan-roll` (design-values.css), in ms: together under the 5 s that WCAG 2.2.2 lets
 * motion run with no pause. */
export const SLOGAN_HOLD_MS = 1200
export const SLOGAN_ROLL_MS = 3600
