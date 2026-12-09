import { computed, ref, watch } from 'vue'
import { withMakerName } from '../../domain/makerName'
import type { FrameId, Layer } from '../../domain/grid'
import { lastEditedFrameId, lettersOn, withLetters, firstFrameId, soloFrame } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { libraryFileName, projectFileName, projectFileNameOf } from '../../domain/projectFile'
import type { SealedProject } from '../../domain/sealedProject'
import type { Locale, Translations } from '../../i18n/translations'
import { pdfPageDpi, pngDpiFor } from '../../rendering/exportDpi'
import { loadPrintCode, type PrintCode } from '../../rendering/loadPrintCode'
import { downloadFile as browserDownloadFile, type DownloadFile } from '../../services/fileDownload'
import type { FileWriter, PickedFile } from '../../services/fileWriter'
import type { LinkedFileStore } from '../../services/linkedFileStore'
import type { Shelf } from '../../domain/shelf'
import { packLibraryFile, packMotifFile, packProjectFile, packStoredProjectFile } from '../../services/projectFileCodec'
import { useExportQuality } from './useExportQuality'
import { usePrintChoices } from './usePrintChoices'
import { exportFileName, namedChoices, pdfFileName } from './pdfFileName'
import { savedFileToast } from './savedFileToast'
import type { MessageTone, Toast } from '../ui/useToasts'
import { frameOf } from '../../domain/layerRecord'
import { activityOf, type ActivityLog } from '../../domain/activityLog'

/** What exporting needs from the app shell: the open Project and the library, and the app's language. */
export interface ExportFlowDeps {
  currentProject: () => Project | undefined
  projects: () => Project[]
  /** The Projects the library keeps sealed (ticket 0716): exported from their stored form. */
  sealed?: () => SealedProject[]
  messages: () => Translations
  locale: () => Locale
  /** Saves the open Project with its new maker's name; the name is not an undo step (ADR 0060). */
  replaceProject: (project: Project) => void
  /** How a file is handed over (ADR 0020); the browser's by default. */
  downloadFile?: DownloadFile
  /** Shows a toast with an action (useToasts). */
  showToast?: (id: string, text: string, tone?: MessageTone, action?: Toast['action']) => void
  /** The reference images' pictures of these Projects, for the file to carry (ticket 0790); none when not given. */
  picturesOf?: (projectIds: readonly string[]) => Promise<ReadonlyMap<string, Blob>>
  /** The Shelf's Motifs, which the library file carries (spec 1284). */
  shelf?: () => Shelf
  /** The Activity log, which a library file carries (ticket 1321, ADR 0107); a file of some Projects carries only theirs. */
  activity?: () => ActivityLog
  /** Writing into a picked file (ADR 0090); without it, or where the browser can't, every save hands the file over. */
  fileWriter?: FileWriter
  /** Each Project's Linked file (ADR 0090); needed with `fileWriter`. */
  linkedFiles?: LinkedFileStore
  /** Every Project in the library, sealed ones too: a Linked file of none is dropped (Delete, Delete all, start-up). */
  libraryIds?: () => readonly string[]
  /** Resolves once `libraryIds` is complete (Recently deleted is read late, ticket 1318): the start-up drop waits for it. */
  libraryIdsReady?: Promise<unknown>
  /** A Project file of these Projects reached the device (ticket 0796): their Beads since last file go back to 0, and
   * the file's name is their last file's (ticket 0859). */
  onFileSaved?: (projectIds: readonly string[], fileName: string) => void
  /** Any file reached the device by the person's press, a Project file or an export (ticket 0839: the first asks the
   * browser to keep Projects). */
  onFileReached?: () => void
  /** The Frame the Export panel exports (ticket 1220): the one whose sheet opened it; the Last edited Frame without one. */
  exportFrame?: () => FrameId | undefined
}

/** Exporting a Project (tickets 68, 73, 74, 158, 161, 202; ADR 0020) as a Project file, PNG or PDF, printing the
 * maker's name (ADR 0060). Deps are lazy. */
export function useExportFlow(deps: ExportFlowDeps) {
  const download = deps.downloadFile ?? browserDownloadFile
  /** Hands a file over and answers its route; a hand-over that answers nothing (a test's) counts as a download. */
  const downloadFile = async (fileName: string, contents: BlobPart, type: string) => (await download(fileName, contents, type)) ?? 'downloaded'
  const picturesOf = (ids: readonly string[]): Promise<ReadonlyMap<string, Blob>> => deps.picturesOf?.(ids) ?? Promise.resolve(new Map())
  const quality = useExportQuality()
  /** Large beads and Row by row (ticket 0916): page 1 of both formats follows the first, the PDF's pages the second. */
  const { choices: printChoices } = usePrintChoices()
  const toast = savedFileToast(deps.showToast, deps.messages)

  /** The open Project's maker's name for the PDF and PNG exports (ADR 0060; CONTEXT.md); empty when none is set. */
  const makerName = computed(() => deps.currentProject()?.makerName ?? '')

  /** Saves the name on the open Project at once; it is not part of Undo (NameOnExports card). */
  function onSaveMakerName(name: string) {
    const project = deps.currentProject()
    if (project) {
      deps.replaceProject(withMakerName(project, name))
    }
  }

  /** A layer's Letters on or off (tickets 0573, 1092): the Frame's from its panel and title block, the Canvas's from
   * the Palette. Saved with the Project, no Undo step, like the maker's name. */
  function onSetLetters(on: boolean, layer: Layer) {
    const project = deps.currentProject()
    if (project && lettersOn(project, layer) !== on) {
      deps.replaceProject(withLetters(project, layer, on))
    }
  }

  /** Which export is being drawn, if any: the save box says so while it takes a while (ticket 158). Drawing a large
   * Project takes a moment, so the buttons wait until it is done. */
  const exporting = ref<'png' | 'pdf' | undefined>()

  /** The one place every save and export lands once its file is on the device: a Project file counts its Projects from
   * 0 again (ticket 0796), and any file may ask the browser to keep Projects (ticket 0839). */
  function reached(fileName: string, projectIds?: readonly string[]) {
    if (projectIds) deps.onFileSaved?.(projectIds, fileName)
    deps.onFileReached?.()
  }

  /** Makes a file and hands it over inside the tap, then names it in the saved-file toast (tickets 523, 0859). Safari
   * shares only from a fresh tap, so when it refuses because the build took too long the toast's action is the new tap
   * (ticket 306). */
  async function makeAndHandOver(fileName: string, make: () => Promise<BlobPart>, type: string, projectIds?: readonly string[]): Promise<boolean> {
    const contents = await make()
    const outcome = await downloadFile(fileName, contents, type)
    if (outcome === 'cancelled') {
      return false
    }
    if (outcome === 'refused') {
      // A refused share hands nothing over until its action does (SaveReminder card: the count stays till then).
      toast.readyToSave(fileName, async () => {
        const again = await downloadFile(fileName, contents, type)
        if (again === 'refused' || again === 'cancelled') return undefined
        reached(fileName, projectIds)
        return again
      })
      return false
    }
    reached(fileName, projectIds)
    toast.saved(fileName, outcome)
    return true
  }

  async function runExport(nameOf: (project: Project) => string | Promise<string>, make: (project: Project) => Promise<Blob>, extension: 'png' | 'pdf', type: string, part?: Project) {
    const given = part ?? deps.currentProject()
    // Exports take the Frame's beads, so with no Frame there is nothing to export (Export asks for one first).
    if (!given || !frameOf(given) || exporting.value) {
      return
    }
    // Always of one Frame (spec 1214): the one whose sheet's Export opened the panel, else the Last edited Frame; Export
    // picks one itself in ticket 1222.
    const project = soloFrame(given, deps.exportFrame?.() ?? lastEditedFrameId(given))
    exporting.value = extension
    try {
      await makeAndHandOver(await nameOf(project), () => make(project), type)
    } finally {
      exporting.value = undefined
    }
  }

  /** The blob type stays JSON though the bytes are gzip: pickers and in-app browsers may grey out an unknown type
   * (ADR 0048). */
  const FILE_TYPE = 'application/json'

  /** Hands a Project file over, and counts the Projects it holds from 0 again once it is handed (ticket 0796). */
  function handOverFile(fileName: string, make: () => Promise<BlobPart>, projectIds: readonly string[]) {
    return makeAndHandOver(fileName, make, FILE_TYPE, projectIds)
  }

  const linking = computed(() => !!deps.fileWriter?.available && !!deps.linkedFiles)
  /** Whether Save as is offered: only where a file can be linked (ADR 0090); elsewhere it is Save. */
  const canSaveAs = linking

  /** The open Project's Linked file's name, for the Project panel's Save row; none without one. */
  const linkedFileName = ref<string>()
  async function readLinkedName(projectId: string | undefined) {
    const file = projectId && linking.value ? await deps.linkedFiles!.get(projectId) : undefined
    if (deps.currentProject()?.id === projectId) linkedFileName.value = file?.name
  }
  watch(() => deps.currentProject()?.id, (id) => void readLinkedName(id), { immediate: true })

  /** The file a Save writes into: the Linked file while it may be written, else one picked in the Save dialog;
   * 'cancelled' when the dialog was closed, 'unavailable' when the browser wouldn't open it. Asked before the file is
   * made, inside the press, as the browser allows a prompt only there. */
  async function fileToWrite(project: Project, again: boolean, stem?: string): Promise<PickedFile | 'cancelled' | 'unavailable'> {
    const current = again ? undefined : await deps.linkedFiles!.get(project.id)
    if (current && (await deps.fileWriter!.ready(current))) return current
    const picked = await deps.fileWriter!.pick(stem ? `${stem}.openbeads` : projectFileName(project))
    return picked.kind === 'picked' ? picked.file : picked.kind === 'failed' ? 'unavailable' : 'cancelled'
  }

  /** Save, or with `again` Save as (ADR 0090, ticket 0796), which the Project panel, the save ring and the keys run:
   * into the Linked file where the browser can, else (or if the dialog or write fails) handed over as before. */
  async function save(project: Project, again: boolean, stem?: string): Promise<boolean> {
    const make = async () => packProjectFile(project, await picturesOf([project.id]))
    const named = stem ? `${stem}.openbeads` : projectFileName(project)
    const target = linking.value ? await fileToWrite(project, again, stem) : 'unavailable'
    if (target === 'cancelled') {
      return false
    }
    if (target !== 'unavailable') {
      const contents = await make()
      if (await deps.fileWriter!.write(target, contents)) {
        await deps.linkedFiles!.put(project.id, target)
        if (deps.currentProject()?.id === project.id) linkedFileName.value = target.name
        reached(target.name, [project.id])
        toast.saved(target.name, 'written')
        return true
      }
      return handOverFile(named, async () => contents, [project.id])
    }
    return handOverFile(named, make, [project.id])
  }

  /** Save of the open Project; with none open it offers the whole library, the way out when a save fails (ticket 158). */
  function saveOpen(again: boolean, stem?: string): Promise<boolean> {
    const project = deps.currentProject()
    return project ? save(project, again, stem) : onExportLibraryFile()
  }

  /** `typedName` is the stem typed in the Export panel: it names the file when one is handed over or picked, never a Linked file. */
  const onSave = (typedName?: string) => saveOpen(false, typedName)
  const onSaveAs = () => saveOpen(true)

  /** Export Project file for any Project of the library, open or not (ticket 0842: the Delete dialog's): a decoded one
   * saves as Save does, a sealed one from its stored form. */
  function onSaveFileOf(id: string): Promise<boolean> {
    const project = deps.projects().find((each) => each.id === id)
    if (project) return save(project, false)
    const kept = deps.sealed?.().find((each) => each.id === id)
    return kept ? onExportSealed(kept) : Promise.resolve(false)
  }

  // A Project gone from the library takes its Linked file with it; at start, every link of no Project is dropped.
  if (deps.libraryIds && deps.linkedFiles) {
    const store = deps.linkedFiles
    const dropStrays = () => void store.keepOnly(new Set(deps.libraryIds!()))
    if (deps.libraryIdsReady) void deps.libraryIdsReady.then(dropStrays)
    else dropStrays()
    watch(deps.libraryIds, (now, before) => {
      const kept = new Set(now)
      for (const id of before ?? []) if (!kept.has(id)) void store.remove(id)
    })
  }

  /** One library file of the given Projects (every one when `only` is left out), a sealed one from its stored form (ticket 0716). */
  function handOverLibrary(only?: ReadonlySet<string>, withShelf = true) {
    const keep = <T extends { id: string }>(all: readonly T[]) => (only ? all.filter((each) => only.has(each.id)) : [...all])
    const projects = keep(deps.projects())
    const kept = keep(deps.sealed?.() ?? [])
    const ids = [...projects.map((project) => project.id), ...kept.map((project) => project.id)]
    const log = deps.activity?.() ?? {}
    return handOverFile(libraryFileName(), async () => packLibraryFile(projects, kept.map((project) => project.stored), await picturesOf(ids), withShelf ? deps.shelf?.() : undefined, only ? activityOf(log, only) : log), ids)
  }

  /** Export library: every saved Project in one file. Never linked: it is handed over, and counts every Project from 0
   * again (ADR 0090). */
  function onExportLibraryFile() {
    return handOverLibrary()
  }

  /** The library page's Select mode, Save as file (ticket 1320): the chosen Projects in one library file, with no Shelf. */
  function onExportProjectsFile(ids: readonly string[]) {
    return handOverLibrary(new Set(ids), false)
  }

  /** The library's save-file button (ticket 1309): the Project's file handed over as it is, never written into its Linked file. */
  function onDownloadFileOf(id: string): Promise<boolean> {
    const project = deps.projects().find((each) => each.id === id)
    if (!project) return onSaveFileOf(id)
    return handOverFile(projectFileName(project), async () => packProjectFile(project, await picturesOf([id])), [id])
  }

  /** Export Motif file (ticket 1309): Motifs handed over alone, never through the Linked file, and counting no Project. */
  function onSaveMotifFile(motifs: Shelf, fileName: string) {
    return makeAndHandOver(fileName, () => packMotifFile(motifs), FILE_TYPE)
  }

  /** Export of a sealed Project (the notice's, for the one that didn't open): the file written from its stored form,
   * never decoded (ticket 0716). */
  function onExportSealed(project: SealedProject) {
    return handOverFile(projectFileNameOf(project.name, project.makerName), async () => packStoredProjectFile(project.stored, await picturesOf([project.id])), [project.id])
  }

  /** The words a printed page carries (tickets 162, 164, 0583), in the app's language, with the Project's maker's name
   * (ADR 0060). */
  const wordsOf = (code: PrintCode, project: Project) => code.printText(project, deps.messages(), deps.locale(), new Date(), printChoices.value, firstFrameId(project))

  /** `part` is a Selection's export (ticket 1210, `selectionPart`): the Project laid on just the Selection, which is
   * exported in place of the open one. */
  function onExportPng(typedName?: string, part?: Project) {
    // The words the picture prints (tickets 164, 0583), in the app's language, with the Project's maker's name (ADR 0060).
    // It is the Cover page, one file (ticket 1096; PngExport card).
    const dpi = pngDpiFor(quality.value)
    return runExport(
      (project) => (typedName ? `${typedName}.png` : exportFileName(project, 'png', deps.messages())),
      async (project) => {
        const code = await loadPrintCode()
        return code.exportProjectPng(project, wordsOf(code, project), dpi)
      },
      'png',
      'image/png',
      part,
    )
  }

  /** `typedName` is a name typed in the Export panel for this export (ticket 1096), saved as it is under `.pdf`; without one the name
   * says which print switches are on. */
  function onExportPdf(typedName?: string, part?: Project) {
    // The words the pages print (ticket 162), in the app's language, with the Project's maker's name (ADR 0060).
    return runExport(
      // Large beads is named only where it acts (ticket 1125), which takes the print code to know.
      async (project) => (typedName ? `${typedName}.pdf` : pdfFileName(project, namedChoices(printChoices.value, wordsOf(await loadPrintCode(), project)), deps.messages())),
      async (project) => {
        const code = await loadPrintCode()
        return code.exportProjectPdf(project, wordsOf(code, project), pdfPageDpi())
      },
      'pdf',
      'application/pdf',
      part,
    )
  }

  return { makerName, onSaveMakerName, onSetLetters, exporting, onSave, onSaveAs, onSaveFileOf, onDownloadFileOf, canSaveAs, linkedFileName, onExportLibraryFile, onExportProjectsFile, onSaveMotifFile, onExportSealed, onExportPng, onExportPdf }
}
