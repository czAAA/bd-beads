import { channelsOf, colorDistance, toOklab } from './color'
import { NO_COLOR, unpacked } from './imageConversion'

// A `#rrggbb` per bead, undefined if empty. The exact reduction is too slow per drag move, so while the picture moves
// each bead takes the held color from drag start; at rest it is the grid Create makes (ADR 0018).
export type PreviewColors = (string | undefined)[]

/** Memoised: a picture has far fewer distinct colors than beads. Same distance and earlier-color tie as
 * nearestColor. */
export function nearestColorLookup(colors: readonly string[]): (packed: number) => string | undefined {
  const candidates = colors.map((hex) => toOklab(channelsOf(hex)))
  const answers = new Map<number, string | undefined>()

  return (packed) => {
    if (packed === NO_COLOR) {
      return undefined
    }
    if (answers.has(packed)) {
      return answers.get(packed)
    }

    const color = toOklab(unpacked(packed))
    let best: number | undefined
    let bestDistance = Infinity
    candidates.forEach((candidate, index) => {
      const distance = colorDistance(color, candidate)
      if (distance < bestDistance) {
        best = index
        bestDistance = distance
      }
    })

    const answer = best === undefined ? undefined : colors[best]
    answers.set(packed, answer)
    return answer
  }
}

/** The result of the found color nearest the picture color, so an emptied color stays empty. */
export function heldColorLookup(found: readonly { pictureHex: string; result?: { hex: string } }[]): (packed: number) => string | undefined {
  const nearest = nearestColorLookup(found.map((color) => color.pictureHex))
  const results = new Map(found.map((color) => [color.pictureHex, color.result?.hex]))
  return (packed) => {
    const picture = nearest(packed)
    return picture === undefined ? undefined : results.get(picture)
  }
}

export function approximatePreviewColors(sampled: Int32Array, held: (packed: number) => string | undefined): PreviewColors {
  return Array.from(sampled, (packed) => held(packed))
}
