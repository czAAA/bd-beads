import { fillBlanks } from '../../domain/fillBlanks'
import type { Translations } from '../../i18n/translations'
import type { ConvertStep } from './useConvertSteps'

/** A section of a converter step's panel that explains itself (ticket 1388). */
export type StepSection = 'picture' | 'beadAndTechnique' | 'size' | 'background' | 'backgroundTool' | 'beadsAndColors' | 'colorByColor'

/** Each step's sections, in the panel's order: Crop's is the same picture section as Picture's. */
const SECTIONS: Record<ConvertStep, readonly StepSection[]> = {
  picture: ['picture'],
  crop: ['picture'],
  grid: ['beadAndTechnique', 'size'],
  background: ['background', 'backgroundTool'],
  colors: ['beadsAndColors'],
  colorByColor: ['colorByColor'],
}

type Words = Translations['convertImage']['wizard']

/** A section's label, as the panel shows it. */
export function sectionLabel(words: Words, section: StepSection): string {
  const labels: Record<StepSection, string> = {
    picture: words.pictureLabel,
    beadAndTechnique: words.beadAndTechnique,
    size: words.grid.size,
    background: words.background,
    backgroundTool: words.backgroundToolSection,
    beadsAndColors: words.beadsAndColors,
    colorByColor: words.colorByColor,
  }
  return labels[section]
}

/** A section's one text (ConvertImage card, Step info): its Step info entry and its Info tooltip button's Tooltip. On the
 * Canvas (`onCanvas`) the grid's bead and size are the Canvas's. */
export function sectionText(words: Words, section: StepSection, onCanvas: boolean): string {
  const info = words.stepInfo
  const texts: Record<StepSection, string> = {
    picture: info.picture.picture,
    beadAndTechnique: onCanvas ? words.grid.locked : info.grid.beadAndTechnique,
    size: onCanvas ? info.gridOnCanvas.size : info.grid.size,
    background: info.background.background,
    backgroundTool: info.background.backgroundTool,
    beadsAndColors: info.colors.beadsAndColors,
    colorByColor: info.colorByColor.colorByColor,
  }
  return texts[section]
}

/** A step's Step info: its overview, then one entry per section. Picture's overview names the device's paste key, or on
 * touch none. */
export function stepInfoOf(words: Words, step: ConvertStep, how: { onCanvas: boolean; touch: boolean; pasteKey: string }) {
  const info = words.stepInfo
  const overviews: Record<ConvertStep, string> = {
    picture: how.touch ? info.picture.overviewTouch : fillBlanks(info.picture.overview, { pasteKey: how.pasteKey }),
    crop: info.crop.overview,
    grid: how.onCanvas ? info.gridOnCanvas.overview : info.grid.overview,
    background: info.background.overview,
    colors: info.colors.overview,
    colorByColor: info.colorByColor.overview,
  }
  return {
    title: words.steps.names[step],
    overview: overviews[step],
    entries: SECTIONS[step].map((section) => ({ label: sectionLabel(words, section), text: sectionText(words, section, how.onCanvas) })),
  }
}
