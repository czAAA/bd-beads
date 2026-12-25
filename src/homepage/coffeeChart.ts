import type { Translations } from '../i18n/translations'

/**
 * The pattern sheet's cup (Homepage card, The pattern sheet): a letter a bead, a dot for none.
 * @internal Exported for its test.
 */
export const CHART = [
  '...............F................',
  '...............FF...............',
  '..........F....MM...F...........',
  '..........FF..MM....FF..........',
  '.........MM..MM....MM...........',
  '........MM...MM...MM............',
  '........MM....MM..MM............',
  '.........MM....M...MM...........',
  '................................',
  '.........AAAAAAAAAAAA...........',
  '......AAAFFFFFFFFFFFFAAA........',
  '.....AAFFFFFFFFFFFFFFFFAA.......',
  '.....AAAFFFFFFFFFFFFFFAAA.......',
  '.....AAAAAAFFFFFFFFAAAAAAAAAA...',
  '.....AAAAAAAAAAAAAAAHHHHHAAAAA..',
  '.....AAAAAAAAAAAAAAAHHHHH...AAA.',
  '.....AAAAAAAAAAAAAAAHHHHH....AA.',
  '.....AAAAAAAAAAAAAAHHHHHH....HH.',
  '.....AAAAAAAAAAAAAAHHHHHH...HHH.',
  '......AAAAAAAAAAAAHHHHHHHHHHHH..',
  '......AAAAAAAAAAAAHHHHHHHHHHH...',
  '.......AAAAAAAAAAHHHHHH.........',
  '....WWWWAAAAAAAAHHHHHHWWWW......',
  '.WWWWWWWWWAAAAAHHHHHWWWWWWWWW...',
  '.WWWWWWWWWWWWWWWWWWWWWWWWWWWW...',
  '...BBBBBBBBBBBBBBBBBBBBBBBB.....',
  '.......BBBBBBBBBBBBBBBB.........',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
] as const

export const CHART_COLUMNS = CHART[0].length
export const CHART_ROWS = CHART.length

type PromiseId = keyof Translations['homepage']['promises']

/** Each color of the chart is one promise: its letter, and the token it is drawn in. */
export const PROMISE_BEADS: Record<PromiseId, { letter: string; color: string }> = {
  device: { letter: 'A', color: '--accent' },
  offline: { letter: 'M', color: '--muted' },
  noAds: { letter: 'F', color: '--faint' },
  free: { letter: 'T', color: '--accent-2' },
  tablets: { letter: 'W', color: '--ink' },
  mouse: { letter: 'B', color: '--body' },
  shortcuts: { letter: 'H', color: '--cup-shade' },
}

/** Where each letter's beads are, counted from 0. */
export const chartBeads: ReadonlyMap<string, readonly { column: number; row: number }[]> = CHART.reduce((beads, line, row) => {
  for (const [column, letter] of [...line].entries()) {
    if (letter !== '.') beads.set(letter, [...(beads.get(letter) ?? []), { column, row }])
  }
  return beads
}, new Map<string, { column: number; row: number }[]>())

export const beadCount = (id: PromiseId): number => chartBeads.get(PROMISE_BEADS[id].letter)?.length ?? 0
