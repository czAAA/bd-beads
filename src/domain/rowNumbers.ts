/** A row has one number everywhere (ticket 1508): on the rulers, in the counter, on the printed chart and in Row by
 * row. From 1 in the order woven; peyote's first line is rows 1 and 2, and every later line holds two more. */
export interface RowNumbers {
  first: number
  last: number
}

/** A row's numbers, level with its beads. */
export interface PlacedNumbers extends RowNumbers {
  /** A column of its own beads, which the number stands level with; none where the row's beads lie level. */
  column?: number
}

/** One number a ruler shows beside a row. */
export interface RowMark extends PlacedNumbers {
  /** The pass that weaves it. */
  pass: number
}

/** "5", a Drop's "5&6" or "7–9", the same in every language. */
export function rowLabel({ first, last }: RowNumbers): string {
  if (last === first) return String(first)
  return `${first}${last === first + 1 ? '&' : '–'}${last}`
}

/** Round them all; none of no numbers. */
export function joinedNumbers(numbers: readonly RowNumbers[]): RowNumbers | undefined {
  if (numbers.length === 0) return undefined
  return { first: Math.min(...numbers.map((each) => each.first)), last: Math.max(...numbers.map((each) => each.last)) }
}

/** "1–8", or "1–2, 5–6" where the numbers between are elsewhere. */
export function numberRanges(numbers: readonly RowNumbers[]): string {
  const runs: RowNumbers[] = []
  for (const { first, last } of [...numbers].sort((a, b) => a.first - b.first)) {
    const run = runs.at(-1)
    if (run && first <= run.last + 1) run.last = Math.max(run.last, last)
    else runs.push({ first, last })
  }
  return runs.map(({ first, last }) => (first === last ? String(first) : `${first}–${last}`)).join(', ')
}
