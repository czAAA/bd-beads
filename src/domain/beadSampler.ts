import { clamp } from './clamp'
import { toOklab } from './color'

/** The color most of a bead's area has (ADR 0010): its pixels are grouped into families of similar colors in OKLab
 * and the bead is the largest family's mean, or none where most pixels are transparent. */

/** In OKLab: wide enough that a photo's noise is one family, narrow enough that a shine or a shadow is its own.
 * Tuned against the reference suite. */
const FAMILY_DISTANCE = 0.07
/** Pixels along each side of a bead: a larger area is read every few pixels. */
const MAX_SIDE = 8
/** Slack for a centre worked out in floating point. */
const ON_EDGE = 1e-6

/** At 5 bits a channel, built once: a photo has too many colors to convert each exactly, and the families are far
 * wider than the rounding. */
let oklabTable: Float32Array | undefined
function oklabOf(): Float32Array {
  if (oklabTable) return oklabTable
  const table = new Float32Array(32 * 32 * 32 * 3)
  const level = (step: number) => Math.min(255, step * 8 + 4)
  for (let r = 0; r < 32; r += 1) {
    for (let g = 0; g < 32; g += 1) {
      for (let b = 0; b < 32; b += 1) {
        const { l, a, b: blue } = toOklab({ r: level(r), g: level(g), b: level(b) })
        table.set([l, a, blue], ((r << 10) | (g << 5) | b) * 3)
      }
    }
  }
  oklabTable = table
  return table
}

const binOf = (packed: number) => (((packed >> 19) & 31) << 10) | (((packed >> 11) & 31) << 5) | ((packed >> 3) & 31)

/** Whole pixels only, the second end not included: with pixel art enlarged by a fraction a partly covered pixel may
 * be the next cell's. A bead too short for a whole pixel takes its centre pixel. */
function spanAlong(centre: number, size: number, length: number): [number, number] {
  const from = Math.max(0, Math.ceil(centre - size / 2 - ON_EDGE))
  const to = Math.min(length, Math.floor(centre + size / 2 + ON_EDGE))
  if (to > from) return [from, to]
  const pixel = clamp(Math.floor(centre), 0, length - 1)
  return [pixel, pixel + 1]
}

/** `pixels` are packed 0xRRGGBB, or `empty` where too transparent. The working space is made once for a whole
 * lattice, since a Schema has tens of thousands of beads. */
export function beadSampler(
  picture: { width: number; height: number },
  pixelsPerBead: { x: number; y: number },
  pixelAt: (x: number, y: number) => number,
  empty: number,
): (centreX: number, centreY: number) => number {
  const lab = oklabOf()
  // By color at 5 bits a channel, so families are formed from a few dozen colors, not every pixel.
  const binCount = new Int32Array(32 * 32 * 32)
  const binSums = new Int32Array(32 * 32 * 32 * 3)
  const bins = new Int32Array(MAX_SIDE * MAX_SIDE)
  // A bead has no more families than pixels read.
  const count = new Int32Array(MAX_SIDE * MAX_SIDE)
  const sums = new Int32Array(MAX_SIDE * MAX_SIDE * 3)
  const centroid = new Float64Array(MAX_SIDE * MAX_SIDE * 3)

  function near(at: number, family: number): boolean {
    const dl = lab[at]! - centroid[family * 3]!
    const da = lab[at + 1]! - centroid[family * 3 + 1]!
    const db = lab[at + 2]! - centroid[family * 3 + 2]!
    return dl * dl + da * da + db * db <= FAMILY_DISTANCE * FAMILY_DISTANCE
  }

  return (centreX, centreY) => {
    const [x0, x1] = spanAlong(centreX, pixelsPerBead.x, picture.width)
    const [y0, y1] = spanAlong(centreY, pixelsPerBead.y, picture.height)
    const stepX = Math.ceil((x1 - x0) / MAX_SIDE)
    const stepY = Math.ceil((y1 - y0) / MAX_SIDE)
    let total = 0
    let transparent = 0
    let distinct = 0
    for (let y = y0; y < y1; y += stepY) {
      for (let x = x0; x < x1; x += stepX) {
        const packed = pixelAt(x, y)
        total += 1
        if (packed === empty) {
          transparent += 1
          continue
        }
        const bin = binOf(packed)
        if (binCount[bin] === 0) bins[distinct++] = bin
        binCount[bin]! += 1
        binSums[bin * 3]! += (packed >> 16) & 0xff
        binSums[bin * 3 + 1]! += (packed >> 8) & 0xff
        binSums[bin * 3 + 2]! += packed & 0xff
      }
    }
    // Commonest first, so the families start where most of the bead is.
    for (let at = 1; at < distinct; at += 1) {
      const bin = bins[at]!
      let to = at
      for (; to > 0 && binCount[bins[to - 1]!]! < binCount[bin]!; to -= 1) bins[to] = bins[to - 1]!
      bins[to] = bin
    }
    let families = 0
    let winner = 0
    for (let at = 0; at < distinct; at += 1) {
      const bin = bins[at]!
      let family = 0
      while (family < families && !near(bin * 3, family)) family += 1
      if (family === families) {
        families += 1
        count[family] = 0
        sums.fill(0, family * 3, family * 3 + 3)
      }
      count[family]! += binCount[bin]!
      const share = binCount[bin]! / count[family]!
      for (let channel = 0; channel < 3; channel += 1) {
        const slot = family * 3 + channel
        // A new family's share is 1, so its centroid starts at its first color.
        centroid[slot]! += (lab[bin * 3 + channel]! - centroid[slot]!) * share
        sums[slot]! += binSums[bin * 3 + channel]!
        binSums[bin * 3 + channel] = 0
      }
      binCount[bin] = 0
      if (count[family]! > count[winner]!) winner = family
    }
    if (transparent * 2 > total) return empty
    const n = count[winner]!
    const mean = (channel: number) => Math.round(sums[winner * 3 + channel]! / n)
    return (mean(0) << 16) | (mean(1) << 8) | mean(2)
  }
}
