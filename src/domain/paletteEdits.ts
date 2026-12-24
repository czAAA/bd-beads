import { addUsedColor, codesInPalette, paletteColors, type PaletteCodes, type PaletteIds } from './palette'
import { touch, type Project } from './project'
import type { Layer } from './grid'
import { projectColors } from './layerBeads'
import { lettersFor, withLetter, type SwatchLetters } from './swatchLetters'
import { lettersOn, type Layered } from './layerRecord'

/** Each color keeps the letter it had and a new one takes the lowest unused. */
export function lettersOfPalette(palette: PaletteIds, kept: unknown): SwatchLetters {
  return lettersFor(paletteColors(palette).map((color) => color.hex), kept)
}

/** Each section's swatches together. `codes` join the Project's by hex, and a swatch's code leaves with it. */
export function setPalette(project: Project, palette: PaletteIds, codes: PaletteCodes = {}): Project {
  const held = { ...project.paletteCodes, ...codes }
  const ids = paletteColors(palette, held).map((color) => color.id)
  const kept = codesInPalette(held, ids)
  const { paletteCodes: _codes, ...rest } = project
  return touch(rest, { palette: ids, paletteLetters: lettersOfPalette(ids, project.paletteLetters), ...(Object.keys(kept).length > 0 ? { paletteCodes: kept } : {}) })
}

/** Missing colors go last, among the Custom colors, in the order the layers hold them: every bead's color has a
 * Swatch letter, so no export prints "?". The same ids when none is missing. */
export function withUsedColors(palette: PaletteIds, project: Layered, codes: PaletteCodes = {}): PaletteIds {
  return projectColors(project).reduce((ids, hex) => addUsedColor(ids, hex, codes).ids, palette)
}

/** As every Edit leaves it (a Paste from another Project, a Frame grown back over its Folded beads) and opening
 * does. Not stamped. The same Project when none is missing. */
export function withColorsInPalette(project: Project): Project {
  const palette = withUsedColors(project.palette, project, project.paletteCodes)
  return palette === project.palette ? project : { ...project, palette, paletteLetters: lettersOfPalette(palette, project.paletteLetters) }
}

/** The swatches in their order, their codes and their letters. */
export function samePalette(a: PaletteFields, b: PaletteFields): boolean {
  const same = (x: object = {}, y: object = {}) => x === y || JSON.stringify(Object.entries(x).sort()) === JSON.stringify(Object.entries(y).sort())
  return same(a.palette, b.palette) && same(a.paletteCodes, b.paletteCodes) && same(a.paletteLetters, b.paletteLetters)
}
type PaletteFields = Pick<Project, 'palette' | 'paletteCodes' | 'paletteLetters'>

/** A color that had the letter takes this one's; the very same Project when nothing changes. */
export function setSwatchLetter(project: Project, hex: string, letter: string): Project {
  const changed = project.paletteLetters && withLetter(project.paletteLetters, hex, letter)
  return changed ? touch(project, { paletteLetters: changed.letters }) : project
}

/** A color put back by a removal's Undo keeps the letter the maker gave it, unless another color has taken it since. */
export function withLettersBack(project: Project, kept: SwatchLetters): Project {
  const letters = { ...project.paletteLetters }
  for (const [hex, letter] of Object.entries(kept)) {
    if (letters[hex] !== undefined && !Object.entries(letters).some(([other, held]) => other !== hex && held === letter)) letters[hex] = letter
  }
  return { ...project, paletteLetters: letters }
}

/** None while that layer's Letters is off. */
export function shownLetters(project: Pick<Project, 'layers' | 'paletteLetters'>, layer: Layer): SwatchLetters | undefined {
  return lettersOn(project, layer) ? project.paletteLetters : undefined
}
