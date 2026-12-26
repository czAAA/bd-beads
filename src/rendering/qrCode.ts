// Version 3, error correction H, byte mode, so up to 24 bytes: room for "https://openbeads.com" and little longer. H
// because the logo in the middle covers part of the code. No dependency: the Cover page's footer is its only use.

const SIZE = 29
/** Version 3 H splits its words into two blocks, each with its own check words, and interleaves them. */
const BLOCKS = 2
const BLOCK_DATA_WORDS = 13
const DATA_WORDS = BLOCKS * BLOCK_DATA_WORDS
const ECC_WORDS = 22
/** 4 bits of mode and 8 of length leave 26 words less 12 bits. */
const MOST_BYTES = 24

/** `true` for dark, row by row. */
export type QrMatrix = readonly (readonly boolean[])[]

// GF(256) with the QR polynomial 0x11d.
const EXP = new Uint8Array(512)
const LOG = new Uint8Array(256)
{
  let value = 1
  for (let power = 0; power < 255; power += 1) {
    EXP[power] = value
    LOG[value] = power
    value <<= 1
    if (value & 0x100) value ^= 0x11d
  }
  for (let power = 255; power < 512; power += 1) EXP[power] = EXP[power - 255]!
}

function multiply(a: number, b: number): number {
  return a === 0 || b === 0 ? 0 : EXP[LOG[a]! + LOG[b]!]!
}

function checkWords(data: readonly number[]): number[] {
  let generator = [1]
  for (let power = 0; power < ECC_WORDS; power += 1) {
    const next = new Array<number>(generator.length + 1).fill(0)
    generator.forEach((coefficient, index) => {
      next[index] = next[index]! ^ multiply(coefficient, EXP[power]!)
      next[index + 1] = next[index + 1]! ^ coefficient
    })
    generator = next
  }
  // `generator` runs lowest power first; the long division wants the highest first.
  const divisor = generator.slice().reverse()
  const remainder = [...data, ...new Array<number>(ECC_WORDS).fill(0)]
  for (let index = 0; index < data.length; index += 1) {
    const factor = remainder[index]!
    if (factor === 0) continue
    divisor.forEach((coefficient, step) => {
      remainder[index + step] = remainder[index + step]! ^ multiply(coefficient, factor)
    })
  }
  return remainder.slice(data.length)
}

/** Byte mode, the length, the bytes, the terminator and the pad words. */
function dataWords(bytes: Uint8Array): number[] {
  const bits: number[] = []
  const put = (value: number, count: number) => {
    for (let bit = count - 1; bit >= 0; bit -= 1) bits.push((value >> bit) & 1)
  }
  put(0b0100, 4)
  put(bytes.length, 8)
  bytes.forEach((byte) => put(byte, 8))
  put(0, Math.min(4, DATA_WORDS * 8 - bits.length))
  while (bits.length % 8 !== 0) bits.push(0)
  const words: number[] = []
  for (let at = 0; at < bits.length; at += 8) words.push(parseInt(bits.slice(at, at + 8).join(''), 2))
  for (let pad = 0; words.length < DATA_WORDS; pad += 1) words.push(pad % 2 === 0 ? 0xec : 0x11)
  return words
}

/** Not picked by penalty: with mask 1 the logo damages 6 words of each block, and no mask brings the worse block under 6. */
const MASK = 1
const masked = (row: number) => row % 2 === 0

/** Error correction H and the mask: 5 data bits, 10 BCH bits, then XOR 0x5412. */
function formatBits(): number {
  const data = (0b10 << 3) | MASK
  let remainder = data << 10
  for (let bit = 14; bit >= 10; bit -= 1) if ((remainder >> bit) & 1) remainder ^= 0x537 << (bit - 10)
  return ((data << 10) | remainder) ^ 0x5412
}

/** `fixed` marks the finders, timing, alignment and format. */
function frame(): { modules: boolean[][]; fixed: boolean[][] } {
  const modules = Array.from({ length: SIZE }, () => new Array<boolean>(SIZE).fill(false))
  const fixed = Array.from({ length: SIZE }, () => new Array<boolean>(SIZE).fill(false))
  const set = (row: number, column: number, dark: boolean) => {
    if (row < 0 || column < 0 || row >= SIZE || column >= SIZE) return
    modules[row]![column] = dark
    fixed[row]![column] = true
  }
  // Finders with their separators.
  for (const [top, left] of [[0, 0], [0, SIZE - 7], [SIZE - 7, 0]] as const) {
    for (let row = -1; row <= 7; row += 1) {
      for (let column = -1; column <= 7; column += 1) {
        const ring = Math.max(Math.abs(row - 3), Math.abs(column - 3))
        set(top + row, left + column, ring !== 2 && ring !== 4)
      }
    }
  }
  for (let at = 8; at < SIZE - 8; at += 1) {
    set(6, at, at % 2 === 0)
    set(at, 6, at % 2 === 0)
  }
  // The one alignment pattern of version 3, and the always-dark module.
  for (let row = -2; row <= 2; row += 1) {
    for (let column = -2; column <= 2; column += 1) set(22 + row, 22 + column, Math.max(Math.abs(row), Math.abs(column)) !== 1)
  }
  set(SIZE - 8, 8, true)
  // Room for the format bits. They step over index 6, which is the timing pattern's and stays dark.
  for (let at = 0; at < 9; at += 1) {
    set(8, at, at === 6)
    set(at, 8, at === 6)
  }
  for (let at = 0; at < 8; at += 1) {
    set(8, SIZE - 1 - at, false)
    set(SIZE - 1 - at, 8, false)
  }
  set(SIZE - 8, 8, true)
  return { modules, fixed }
}

function writeFormat(modules: boolean[][]): void {
  const bits = formatBits()
  const bit = (index: number) => ((bits >> index) & 1) === 1
  for (let index = 0; index < 15; index += 1) {
    if (index < 6) modules[index]![8] = bit(index)
    else if (index < 8) modules[index + 1]![8] = bit(index)
    else if (index === 8) modules[8]![7] = bit(index)
    else modules[8]![14 - index] = bit(index)
    if (index < 8) modules[8]![SIZE - 1 - index] = bit(index)
    else modules[SIZE - 15 + index]![8] = bit(index)
  }
  modules[SIZE - 8]![8] = true
}

/** The data blocks' words in turn, then their check words in turn. */
function interleaved(data: readonly number[]): number[] {
  const blocks = Array.from({ length: BLOCKS }, (_, block) => data.slice(block * BLOCK_DATA_WORDS, (block + 1) * BLOCK_DATA_WORDS))
  return [blocks, blocks.map(checkWords)].flatMap((set) => set[0]!.flatMap((_, at) => set.map((words) => words[at]!)))
}

/** At most 24 bytes of UTF-8. 29 × 29 modules, no quiet zone. */
export function qrMatrix(value: string): QrMatrix {
  const bytes = new TextEncoder().encode(value)
  if (bytes.length > MOST_BYTES) throw new Error(`A QR code of this size holds ${MOST_BYTES} bytes, not ${bytes.length}`)
  const words = interleaved(dataWords(bytes))
  const bits = words.flatMap((word) => Array.from({ length: 8 }, (_, bit) => ((word >> (7 - bit)) & 1) === 1))

  const { modules: base, fixed } = frame()
  // The bits go up and down two-column strips from the right, skipping the timing column.
  let next = 0
  let upward = true
  for (let right = SIZE - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let step = 0; step < SIZE; step += 1) {
      const row = upward ? SIZE - 1 - step : step
      for (const column of [right, right - 1]) {
        if (fixed[row]![column]) continue
        base[row]![column] = bits[next] ?? false
        next += 1
      }
    }
    upward = !upward
  }

  const modules = base.map((row, r) => row.map((dark, c) => (fixed[r]![c] ? dark : dark !== masked(r))))
  writeFormat(modules)
  return modules
}
