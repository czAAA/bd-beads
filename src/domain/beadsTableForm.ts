/** What of the table's columns its rows have something for, and how many buttons each ends in. */
export interface BeadsTableColumns {
  codes: boolean
  grams: boolean
  actions: number
  /** Convert image's: a swatch and an arrow before the bead's. */
  fromPicture?: boolean
}

const BLOCK_GAP = 24
/** No column of rows is made for fewer than this. */
const LEAST_ROWS = 3

/** The narrowest the table reads on one line a row, in px: below it the code goes under the name, the grams under the
 * beads. */
function beadsTableLeast({ codes, grams, actions, fromPicture }: BeadsTableColumns): number {
  return 200 + (codes ? 56 : 0) + (grams ? 64 : 0) + 40 * actions + (fromPicture ? 48 : 0)
}

/** A width of 0 is not measured yet. */
export const beadsTableFolds = (width: number, columns: BeadsTableColumns): boolean => width > 0 && width < beadsTableLeast(columns)

/** The rows in blocks side by side, each read down, as many as fit unfolded. */
export function beadsTableBlocks<Row>(rows: readonly Row[], width: number, columns: BeadsTableColumns): Row[][] {
  const fit = Math.max(1, Math.floor((width + BLOCK_GAP) / (beadsTableLeast(columns) + BLOCK_GAP)))
  const blocks = Math.max(1, Math.min(fit, Math.ceil(rows.length / LEAST_ROWS)))
  const each = Math.max(1, Math.ceil(rows.length / blocks))
  return Array.from({ length: Math.ceil(rows.length / each) }, (_, at) => rows.slice(at * each, (at + 1) * each))
}
