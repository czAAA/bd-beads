import { fillBlanks } from './fillBlanks'

/** "Frame {n}" with the lowest free number. A name in another language or typed by the maker uses no number, and two
 * Frames may share a name, so only names that read as this template's count. */
export function nextFrameName(template: string, taken: readonly (string | undefined)[]): string {
  const [before, after] = template.split('{n}') as [string, string]
  const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const reads = new RegExp(`^${escaped(before)}(\\d+)${escaped(after)}$`)
  const used = new Set(taken.map((name) => Number(reads.exec(name ?? '')?.[1] ?? NaN)))
  let n = 1
  while (used.has(n)) n += 1
  return fillBlanks(template, { n })
}
