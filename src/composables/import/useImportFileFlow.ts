import { projectBeadCount } from '../../domain/canvas'
import { fillBlanks } from '../../domain/fillBlanks'
import { joinedImport } from '../../domain/joinedImport'
import { projectNameOf } from '../../domain/layerRecord'
import { FILE_BEAD_CAP } from '../../domain/openingLimits'
import type { Project } from '../../domain/project'
import { importProjects, whyNotOpened } from '../../domain/projectFile'
import type { ActivityLog } from '../../domain/activityLog'
import type { Motif } from '../../domain/shelf'
import { plural } from '../../i18n/plural'
import { readImportedFile, type ReadProjectFile } from './readImportedFile'
import type { FlowDeps } from '../shell/flowDeps'

export interface ImportFileDeps extends Pick<FlowDeps, 'messages' | 'locale' | 'showToast'> {
  /** They may ask about a clash; `landed` is called once they join. */
  importProjects: (projects: Project[], pictures: ReadonlyMap<string, Blob>) => void
  /** Resolves to how many Motifs joined at once (0 when it asked first). */
  importShelf: (motifs: readonly Motif[]) => Promise<number>
  importActivity: (log: ActivityLog) => void
  /** They say where they landed in a toast of their own; `among` other files, a lone one asks nothing. */
  importMotifFile: (motifs: readonly Motif[], among?: boolean) => Promise<void>
  openProject: (id: string) => void
}

const RESULT_TOAST = 'import-file-result'
const FAILED_TOAST = 'import-file-failed'

/** One handler for files picked and files dropped anywhere, several of them one import. Deps are lazy. */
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

  /** A Project added another way (Make Project) goes through the same clash flow and must not be announced as an
   * import. */
  function forget() {
    shelfJoined = undefined
  }

  /** Read one after the other, as the bead cap is for all of them together. */
  async function readFiles(files: readonly File[], beadCap: number) {
    const read: ReadProjectFile[] = []
    const failed: File[] = []
    let beadsLeft = beadCap
    for (const file of files) {
      try {
        const contents = await readImportedFile(file, beadsLeft)
        beadsLeft -= contents.projects.reduce((sum, project) => sum + projectBeadCount(project), 0)
        read.push(contents)
      } catch {
        failed.push(file)
      }
    }
    return { read, failed }
  }

  function sayFailed(failed: readonly File[], alone: boolean) {
    const { transfer } = deps.messages()
    if (!failed[0]) return
    const words = { picture: transfer.pictureFile, damaged: transfer.damagedFile, 'not-project': transfer.notProjectFile }
    const text = alone ? words[whyNotOpened(failed[0])] : fillBlanks(transfer.filesNotImported, { names: failed.map((file) => file.name).join(', ') })
    deps.showToast(FAILED_TOAST, text, 'danger')
  }

  /** `beadCap` is the file cap unless a test needs fewer. */
  async function onFiles(files: readonly File[], beadCap = FILE_BEAD_CAP): Promise<void> {
    const { read, failed } = await readFiles(files, beadCap)
    sayFailed(failed, files.length === 1)
    if (read.length === 0) return
    const among = files.length > 1
    if (read.every((file) => file.motifFile)) return void deps.importMotifFile(among ? joinedImport(read).motifs : read[0]!.shelf, among)
    const joined = read.length === 1 ? { ...read[0]!, motifs: [] } : joinedImport(read)
    const projects = importProjects(joined.projects, fillBlanks(deps.messages().form.unnamedProject, { number: 1 }))
    shelfJoined = deps.importShelf(joined.shelf)
    // After the library's Shelf, which is taken as it is or may replace this one.
    if (joined.motifs.length > 0) void shelfJoined.then(() => deps.importMotifFile(joined.motifs, true))
    deps.importActivity(joined.activity)
    if (projects.length === 0) landed([])
    deps.importProjects(projects, joined.pictures)
  }

  return { onFiles, landed, forget }
}
