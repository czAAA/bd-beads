import { fillBlanks } from '../../domain/fillBlanks'
import { firstFrameId, heldWeave } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { projectExportFileName } from '../../domain/projectFile'
import { settingsOffDefault } from '../../domain/weave'
import { weaveSettingWords } from '../../i18n/settingWords'
import { techniqueName } from '../../i18n/techniqueName'
import type { Translations } from '../../i18n/translations'
import type { PrintChoices, PrintText } from '../../rendering/printText'

/** The switches the PDF's name says (ticket 1125): Large beads only where the printed words carry it, as only there it
 * acts; none while the words are not worked out yet. */
export function namedChoices(choices: PrintChoices, words: Pick<PrintText, 'largeBeads'> | undefined): PrintChoices {
  return { ...choices, largeBeads: !!words?.largeBeads }
}

/** The Frame's Technique and each setting off its default, as its file name's first words: "brick stitch", "brick stitch
 * 2-drop"; a single Drop, the default, says nothing. */
function weaveFileWords(project: Project, t: Translations): string[] {
  const weave = heldWeave(project, firstFrameId(project))
  if (!weave) return []
  const settings = Object.entries(settingsOffDefault(weave.techniqueSettings)).map(([id, count]) => fillBlanks(weaveSettingWords(t, { labelKey: id }).short, { count }))
  return [[techniqueName(t, weave.technique), ...settings].join(' ')]
}

/** The name a picture or document is saved under: the Frame's, the maker's, then its Technique and the words given. */
export function exportFileName(project: Project, extension: 'png' | 'pdf', t: Translations, words: readonly string[] = []): string {
  return projectExportFileName(project, extension, [...weaveFileWords(project, t), ...words], firstFrameId(project))
}

/** The name the PDF is saved under (ticket 1096; ExportPanel card): the Project's export name, then a word in the app's
 * language for each print switch that is on, in the panel's order. One place, so the "Saves as" line, the file and its
 * saved-file toast name the same file. */
export function pdfFileName(project: Project, choices: PrintChoices, t: Translations): string {
  const words = [choices.cover && t.frame.fileWordCover, choices.blackAndWhite && t.frame.fileWordBlackAndWhite, choices.emptyGrid && t.frame.fileWordEmptyGrid, choices.chartBorder && t.frame.fileWordChartBorder, choices.largeBeads && t.frame.fileWordLargeBeads, choices.rowByRow && t.frame.fileWordRowByRow]
  return exportFileName(project, 'pdf', t, words.filter((word): word is string => !!word))
}
