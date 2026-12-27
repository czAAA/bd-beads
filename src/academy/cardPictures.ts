import type { Article } from '../domain/academyArticle'
import { SHAPES_FIGURE } from './beadForms'
import { BEAD_SKETCHES } from './beadSketch'
import { CLASP_FIGURES } from './claspFigures'
import { ZIP_FIGURES } from './zipFigures'

/** Articles about what the app shows: a piece of it, `public/academy/pictures/card-<slug>-<theme>.webp`. */
const PICTURED = ['draw-a-peyote-bracelet', 'keep-your-place', 'beads-needed', 'print-the-pattern', 'starters', 'convert-image', 'saved-projects-and-files']

/** A drawing is scaled to fit in this, in px (the picture on an iPad's card), but no smaller than `SMALLEST`. */
const ROOM = { width: 236, height: 100 }
const SMALLEST = 0.5

/** On an Article's card: its piece of the app, or its own first Drawing. None for one with neither. */
export function cardPicture({ slug, article }: { slug: string; article: Pick<Article, 'blocks'> }): { file: string } | { drawing: string; zoom: number } | undefined {
  if (PICTURED.includes(slug)) return { file: `card-${slug}-{theme}.webp` }
  const sizes: Partial<Record<string, { width: number; height: number }>> = { 'bead-shapes': SHAPES_FIGURE, ...BEAD_SKETCHES, ...ZIP_FIGURES, ...CLASP_FIGURES }
  const drawing = article.blocks.flatMap((block) => (block.kind === 'drawing' ? [block.name] : [])).find((name) => sizes[name])
  if (!drawing) return undefined
  const { width, height } = sizes[drawing]!
  return { drawing, zoom: Math.max(SMALLEST, Math.min(ROOM.width / width, ROOM.height / height)) }
}
