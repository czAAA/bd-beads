const MARK = '…'

/** Whole when it fits, otherwise its start and end round "…", so a file name keeps both what it begins with and its
 * extension. Cuts between code points. */
export function middleCut(text: string, fits: (candidate: string) => boolean): string {
  if (fits(text)) return text
  const chars = Array.from(text)
  const cutTo = (kept: number) => chars.slice(0, Math.ceil(kept / 2)).join('') + MARK + chars.slice(chars.length - Math.floor(kept / 2)).join('')
  let low = 0
  let high = chars.length - 1
  while (low < high) {
    const kept = Math.ceil((low + high) / 2)
    if (fits(cutTo(kept))) low = kept
    else high = kept - 1
  }
  return cutTo(low)
}
