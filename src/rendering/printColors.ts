import { PRINT_THEME } from './beadLook'

/** The light theme's values, copied since a canvas can't read CSS; printPages.test.ts keeps them equal to
 * tokens.json. */
export const PRINT_COLORS = {
  paper: '#ffffff',
  ink: '#1f1f1f',
  muted: '#6a6a6a',
  faint: '#a8a8a8',
  line: '#e5e5e5',
  lineSoft: '#ededed',
  lineStrong: '#c7c7c7',
  fieldLine: '#858585',
  accent: '#fa520f',
  accentStrong: '#c23604',
  board: PRINT_THEME.background,
}
