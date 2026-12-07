import { fillBlanks } from '../../domain/fillBlanks'
import { projectNameOf } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { importProjects, whyNotOpened } from '../../domain/projectFile'
import type { ActivityLog } from '../../domain/activityLog'
import type { Motif } from '../../domain/shelf'
import { plural } from '../../i18n/plural'
import type { Locale, Translations } from '../../i18n/translations'
import type { MessageTone, ToastAction } from '../ui/useToasts'
import { readImportedFile } from './readImportedFile'

/** What Import file needs from the surface it runs on: the clash flow and Shelf flow it hands the file's contents to. */
export interface ImportFileDeps {
  /** The Projects a file held, to the library (they may ask about a clash; `landed` is called once they join). */
  importProjects: (projects: Project[], pictures: ReadonlyMap<string, Blob>) => void
  /** A library file's Shelf; resolves to how many Motifs joined it at once (0 when it asked first). */
  importShelf: (motifs: readonly Motif[]) => Promise<number>
  /** A library file's Activity log, merged into this device's (ticket 1321). */
  importActivity: (log: ActivityLog) => void
  /** A Motif file's Motifs, which say where they landed in a toast of their own. */
  importMotifFile: (motifs: readonly Motif[]) => Promise<void>
  openProject: (id: string) => void
  showToast: (id: string, text: string, tone?: MessageTone, action?: ToastAction) => void
  messages: () => Translations
  locale: () => Locale
}

const RESULT_TOAST = 'import-file-result'
const FAILED_TOAST = 'import-file-failed'

/** Import file (ticket 1313, control `import-file`): one handler for a picked file and one dropped anywhere. It reads
 * the file's kind (Project, library or Motif file), hands it on, and says in one toast where things landed, or in a
 * danger toast why the file didn't open. Deps are lazy. */
export function useImportFileFlow(deps: ImportFileDeps) {
  /** The Shelf's part of the import in flight, so the toast can name it; none for a Project added any other way. */
  let shelfJoined: Promise<number> | undefined

  function say(landed: Project[], motifs: number) {
    const { transfer, importSwitch } = deps.messages()
    const only = landed.length === 1 ? landed[0] : undefined
    const parts: string[] = []
    if (only) parts.push(fillBlanks(transfer.importedOne, { name: projectNameOf(only) }))
    else if (landed.length > 1) parts.push(plural(deps.locale(), landed.length, { other: transfer.importedLabel }))
    if (motifs > 0) parts.push(plural(deps.locale(), motifs, transfer.importedMotifs))
    if (parts.length === 0) return
    const open = only && { label: importSwitch.switchButton, run: () => deps.openProject(only.id) }
    deps.showToast(RESULT_TOAST, parts.join(' '), 'success', open)
  }

  /** The Clash flow's commit calls this once Projects joined the library, so the toast names them as they landed. */
  function landed(projects: Project[]) {
    const motifs = shelfJoined
    shelfJoined = undefined
    if (motifs) void motifs.then((count) => say(projects, count))
  }

  /** A Project added another way (Make Project) goes through the same clash flow and must not be announced as an import. */
  function forget() {
    shelfJoined = undefined
  }

  async function onFile(file: File): Promise<void> {
    const { transfer, form } = deps.messages()
    let read
    try {
      read = await readImportedFile(file)
    } catch {
      const words = { picture: transfer.pictureFile, damaged: transfer.damagedFile, 'not-project': transfer.notProjectFile }
      deps.showToast(FAILED_TOAST, words[whyNotOpened(file)], 'danger')
      return
    }
    if (read.motifFile) return void deps.importMotifFile(read.shelf)
    const projects = importProjects(read.projects, fillBlanks(form.unnamedProject, { number: 1 }))
    shelfJoined = deps.importShelf(read.shelf)
    deps.importActivity(read.activity)
    if (projects.length === 0) landed([])
    deps.importProjects(projects, read.pictures)
  }

  return { onFile, landed, forget }
}
