import { fillBlanks } from '../../domain/fillBlanks'
import { firstFrameId, heldWeave } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { projectExportFileName } from '../../domain/projectFile'
import { settingsOffDefault } from '../../domain/weave'
import { weaveSettingWords } from '../../i18n/settingWords'
import { techniqueName } from '../../i18n/techniqueName'
import type { Translations } from '../../i18n/translations'
import type { PrintChoices, PrintText } from '../../rendering/printText'

/** Large beads only where the printed words carry it, as only there it acts; none while the words are not worked out
 * yet. */
export function namedChoices(choices: PrintChoices, words: Pick<PrintText, 'largeBeads'> | undefined): PrintChoices {
  return { ...choices, largeBeads: !!words?.largeBeads }
}

/** Only settings off their default: "brick stitch", "brick stitch 2-drop". */
function weaveFileWords(project: Project, t: Translations): string[] {
  const weave = heldWeave(project, firstFrameId(project))
  if (!weave) return []
  const settings = Object.entries(settingsOffDefault(weave.techniqueSettings)).map(([id, count]) => fillBlanks(weaveSettingWords(t, { labelKey: id }).short, { count }))
  return [[techniqueName(t, weave.technique), ...settings].join(' ')]
}

export function exportFileName(project: Project, extension: 'png' | 'pdf', t: Translations, words: readonly string[] = []): string {
  return projectExportFileName(project, extension, [...weaveFileWords(project, t), ...words], firstFrameId(project))
}

/** One place, so the "Saves as" line, the file and its saved-file toast name the same file. */
export function pdfFileName(project: Project, choices: PrintChoices, t: Translations): string {
  const words = [choices.cover && t.frame.fileWordCover, choices.blackAndWhite && t.frame.fileWordBlackAndWhite, choices.emptyGrid && t.frame.fileWordEmptyGrid, choices.largeBeads && t.frame.fileWordLargeBeads, choices.wordChart && t.frame.fileWordWordChart]
  return exportFileName(project, 'pdf', t, words.filter((word): word is string => !!word))
}
