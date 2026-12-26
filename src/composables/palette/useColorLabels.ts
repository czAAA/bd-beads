import type { PaletteColor } from '../../domain/palette'
import { fillBlanks } from '../../domain/fillBlanks'
import { codeName, colorLabel, nameAlone } from '../../i18n/colorLabel'
import { useI18n } from '../../i18n/useI18n'
import { catalogOfColor, loadCatalogWhen, loadCatalogsOf, useBeadColorsList } from './useBeadColors'

/** Names `colors`, whose catalogs load once a code of theirs needs one. */
export function useColorLabels(colors: () => readonly PaletteColor[]) {
  const { t } = useI18n()
  const beadColors = useBeadColorsList()
  loadCatalogWhen(beadColors, () => colors().some((color) => !!color.code))
  loadCatalogsOf(beadColors, colors)
  return {
    labelOf: (color: PaletteColor) => colorLabel(t.value, color, catalogOfColor(beadColors, color)),
    /** "Opaque Red", as the PDF names it: none for a Custom color. */
    nameOf: (color: PaletteColor) => nameAlone(t.value, color, catalogOfColor(beadColors, color)),
    /** "Replace DB200", by the hex where there is no code. */
    replaceLabelOf: (color: PaletteColor) => fillBlanks(t.value.replaceColor.title, { name: color.code ?? color.hex.toUpperCase() }),
    /** "Red · DB723", the way the Palette's Tooltips name a code. */
    codeNameOf: (color: PaletteColor) => codeName(t.value, color, catalogOfColor(beadColors, color)),
  }
}
