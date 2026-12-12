import { channelsOf, colorDistance, toOklab } from './color'
import { NO_COLOR, unpacked } from './imageConversion'

// What color each bead of the Convert image preview shows (ticket 104, ADR 0018): a `#rrggbb` per bead, undefined if
// empty. The exact reduction is too slow per drag move, so while the picture moves each bead takes the held color from
// drag start (approximatePreviewColors); at rest it is the grid Create makes.
export type PreviewColors = (string | undefined)[]

/** A memoised nearest of `colors` for a packed color, by the same colorDistance as nearestColor and earlier-color
 * tie: a picture has far fewer distinct colors than beads, so it searches once per distinct color, not per bead. */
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

/** What a bead shows while the picture moves (spec 0645): the result of the found color nearest its picture color, so
 * an emptied color stays empty. */
export function heldColorLookup(found: readonly { pictureHex: string; result?: { hex: string } }[]): (packed: number) => string | undefined {
  const nearest = nearestColorLookup(found.map((color) => color.pictureHex))
  const results = new Map(found.map((color) => [color.pictureHex, color.result?.hex]))
  return (packed) => {
    const picture = nearest(packed)
    return picture === undefined ? undefined : results.get(picture)
  }
}

/** The colors of the beads while the picture is being moved: each the held color (heldColorLookup). */
export function approximatePreviewColors(sampled: Int32Array, held: (packed: number) => string | undefined): PreviewColors {
  return Array.from(sampled, (packed) => held(packed))
}
