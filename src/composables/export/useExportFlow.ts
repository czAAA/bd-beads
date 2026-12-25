import { computed, ref, watch } from 'vue'
import { withMakerName } from '../../domain/makerName'
import type { FrameId, Layer } from '../../domain/grid'
import { lastEditedFrameId, lettersOn, withLetters, firstFrameId, soloFrame } from '../../domain/layerRecord'
import type { ColorCatalog } from '../../domain/colorCatalog'
import { catalogsToName, projectPalette } from '../../domain/palette'
import type { Project } from '../../domain/project'
import { libraryFileName, projectFileName, projectFileNameOf } from '../../domain/projectFile'
import type { SealedProject } from '../../domain/sealedProject'
import { pdfPageDpi, pngDpiFor } from '../../rendering/exportDpi'
import { loadPrintCode, type PrintCode } from '../../rendering/loadPrintCode'
import { downloadFile as browserDownloadFile, type DownloadFile } from '../../services/fileDownload'
import { loadColorCatalog } from '../../services/colorCatalogs'
import type { FileWriter, PickedFile } from '../../services/fileWriter'
import type { LinkedFileStore } from '../../services/linkedFileStore'
import type { Shelf } from '../../domain/shelf'
import { packLibraryFile, packMotifFile, packProjectFile, packStoredProjectFile } from '../../services/projectFileCodec'
import { useExportQuality } from './useExportQuality'
import { usePrintChoices } from './usePrintChoices'
import { exportFileName, namedChoices, pdfFileName } from './pdfFileName'
import { savedFileToast } from './savedFileToast'
import { frameOf } from '../../domain/layerRecord'
import { activityOf, type ActivityLog } from '../../domain/activityLog'
import type { FlowDeps } from '../shell/flowDeps'

export interface ExportFlowDeps extends Pick<FlowDeps, 'currentProject' | 'messages' | 'locale' | 'showToast'> {
  projects: () => Project[]
  /** Exported from their stored form. */
  sealed?: () => SealedProject[]
  /** The maker's name is not an undo step (ADR 0060). */
  replaceProject: (project: Project) => void
  downloadFile?: DownloadFile
  picturesOf?: (projectIds: readonly string[]) => Promise<ReadonlyMap<string, Blob>>
  shelf?: () => Shelf
  /** A library file carries all of it; a file of some Projects carries only theirs. */
  activity?: () => ActivityLog
  /** Without it, or where the browser can't write into a picked file, every save hands the file over. */
  fileWriter?: FileWriter
  linkedFiles?: LinkedFileStore
  /** Sealed ones too: a Linked file whose Project is not among them is dropped. */
  libraryIds?: () => readonly string[]
  /** Resolves once `libraryIds` is complete (Recently deleted is read late): the start-up drop waits for it. */
  libraryIdsReady?: Promise<unknown>
  /** A Project file of these Projects reached the device: their Beads since last file go back to 0. */
  onFileSaved?: (projectIds: readonly string[], fileName: string) => void
  /** Any file, a Project file or an export: the first asks the browser to keep Projects. */
  onFileReached?: () => void
  /** The one whose sheet opened the Export panel; the Last edited Frame without one. */
  exportFrame?: () => FrameId | undefined
}

export function useExportFlow(deps: ExportFlowDeps) {
  const download = deps.downloadFile ?? browserDownloadFile
  /** A hand-over that answers nothing (a test's) counts as a download. */
  const downloadFile = async (fileName: string, contents: BlobPart, type: string) => (await download(fileName, contents, type)) ?? 'downloaded'
  const picturesOf = (ids: readonly string[]): Promise<ReadonlyMap<string, Blob>> => deps.picturesOf?.(ids) ?? Promise.resolve(new Map())
  const quality = useExportQuality()
  const { choices: printChoices } = usePrintChoices()
  const toast = savedFileToast(deps.showToast, deps.messages)

  const makerName = computed(() => deps.currentProject()?.makerName ?? '')

  function onSaveMakerName(name: string) {
    const project = deps.currentProject()
    if (project) {
      deps.replaceProject(withMakerName(project, name))
    }
  }

  /** Saved with the Project, no Undo step. */
  function onSetLetters(on: boolean, layer: Layer) {
    const project = deps.currentProject()
    if (project && lettersOn(project, layer) !== on) {
      deps.replaceProject(withLetters(project, layer, on))
    }
  }

  /** Drawing a large Project takes a moment, so the buttons wait until it is done. */
  const exporting = ref<'png' | 'pdf' | undefined>()

  function reached(fileName: string, projectIds?: readonly string[]) {
    if (projectIds) deps.onFileSaved?.(projectIds, fileName)
    deps.onFileReached?.()
  }

  /** Safari shares only from a fresh tap, so when it refuses because the build took too long the toast's action is
   * the new tap. */
  async function makeAndHandOver(fileName: string, make: () => Promise<BlobPart>, type: string, projectIds?: readonly string[]): Promise<boolean> {
    const contents = await make()
    const outcome = await downloadFile(fileName, contents, type)
    if (outcome === 'cancelled') {
      return false
    }
    if (outcome === 'refused') {
      // A refused share hands nothing over until its action does: the count stays till then.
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
    // Exports take the Frame's beads, so with no Frame there is nothing to export.
    if (!given || !frameOf(given) || exporting.value) {
      return
    }
    const project = soloFrame(given, deps.exportFrame?.() ?? lastEditedFrameId(given))
    exporting.value = extension
    try {
      await makeAndHandOver(await nameOf(project), () => make(project), type)
    } finally {
      exporting.value = undefined
    }
  }

  /** The blob type stays JSON though the bytes are gzip: pickers and in-app browsers may grey out an unknown type. */
  const FILE_TYPE = 'application/json'

  function handOverFile(fileName: string, make: () => Promise<BlobPart>, projectIds: readonly string[]) {
    return makeAndHandOver(fileName, make, FILE_TYPE, projectIds)
  }

  const linking = computed(() => !!deps.fileWriter?.available && !!deps.linkedFiles)
  /** Only where a file can be linked; elsewhere Save as is Save. */
  const canSaveAs = linking

  const linkedFileName = ref<string>()
  async function readLinkedName(projectId: string | undefined) {
    const file = projectId && linking.value ? await deps.linkedFiles!.get(projectId) : undefined
    if (deps.currentProject()?.id === projectId) linkedFileName.value = file?.name
  }
  watch(() => deps.currentProject()?.id, (id) => void readLinkedName(id), { immediate: true })

  /** 'cancelled' when the dialog was closed, 'unavailable' when the browser wouldn't open it. Asked before the file
   * is made, inside the press, as the browser allows a prompt only there. */
  async function fileToWrite(project: Project, again: boolean, stem?: string): Promise<PickedFile | 'cancelled' | 'unavailable'> {
    const current = again ? undefined : await deps.linkedFiles!.get(project.id)
    if (current && (await deps.fileWriter!.ready(current))) return current
    const picked = await deps.fileWriter!.pick(stem ? `${stem}.openbeads` : projectFileName(project))
    return picked.kind === 'picked' ? picked.file : picked.kind === 'failed' ? 'unavailable' : 'cancelled'
  }

  /** Into the Linked file where the browser can, else (or if the dialog or write fails) handed over. */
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

  /** With none open it offers the whole library, the way out when a save fails. */
  function saveOpen(again: boolean, stem?: string): Promise<boolean> {
    const project = deps.currentProject()
    return project ? save(project, again, stem) : onExportLibraryFile()
  }

  /** `typedName` names the file when one is handed over or picked, never a Linked file. */
  const onSave = (typedName?: string) => saveOpen(false, typedName)
  const onSaveAs = () => saveOpen(true)

  function onSaveFileOf(id: string): Promise<boolean> {
    const project = deps.projects().find((each) => each.id === id)
    if (project) return save(project, false)
    const kept = deps.sealed?.().find((each) => each.id === id)
    return kept ? onExportSealed(kept) : Promise.resolve(false)
  }

  // At start, every link of no Project is dropped.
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

  function handOverLibrary(only?: ReadonlySet<string>, withShelf = true) {
    const keep = <T extends { id: string }>(all: readonly T[]) => (only ? all.filter((each) => only.has(each.id)) : [...all])
    const projects = keep(deps.projects())
    const kept = keep(deps.sealed?.() ?? [])
    const ids = [...projects.map((project) => project.id), ...kept.map((project) => project.id)]
    const log = deps.activity?.() ?? {}
    return handOverFile(libraryFileName(), async () => packLibraryFile(projects, kept.map((project) => project.stored), await picturesOf(ids), withShelf ? deps.shelf?.() : undefined, only ? activityOf(log, only) : log), ids)
  }

  /** Never linked: it is handed over, and counts every Project from 0 again (ADR 0090). */
  function onExportLibraryFile() {
    return handOverLibrary()
  }

  function onExportProjectsFile(ids: readonly string[]) {
    return handOverLibrary(new Set(ids), false)
  }

  /** Handed over as it is, never written into its Linked file. */
  function onDownloadFileOf(id: string): Promise<boolean> {
    const project = deps.projects().find((each) => each.id === id)
    if (!project) return onSaveFileOf(id)
    return handOverFile(projectFileName(project), async () => packProjectFile(project, await picturesOf([id])), [id])
  }

  /** Never through the Linked file, and counting no Project. */
  function onSaveMotifFile(motifs: Shelf, fileName: string) {
    return makeAndHandOver(fileName, () => packMotifFile(motifs), FILE_TYPE)
  }

  /** Written from its stored form, never decoded: this is the way out for one that didn't open. */
  function onExportSealed(project: SealedProject) {
    return handOverFile(projectFileNameOf(project.name, project.makerName), async () => packStoredProjectFile(project.stored, await picturesOf([project.id])), [project.id])
  }

  const wordsOf = (code: PrintCode, project: Project, catalogs?: readonly ColorCatalog[]) => code.printText(project, deps.messages(), deps.locale(), new Date(), printChoices.value, firstFrameId(project), catalogs)

  /** One that doesn't load (offline) never stops the export: its colors print their hex. */
  async function catalogsOf(project: Project): Promise<ColorCatalog[]> {
    const loading = catalogsToName(projectPalette(project).colors).map((id) => loadColorCatalog(id).catch(() => undefined))
    return (await Promise.all(loading)).filter((catalog) => catalog !== undefined)
  }

  /** `part` is a Selection's export: the Project laid on just the Selection, exported in place of the open one. */
  function onExportPng(typedName?: string, part?: Project) {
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

  /** `typedName` is saved as it is under `.pdf`; without one the name says which print switches are on. */
  function onExportPdf(typedName?: string, part?: Project) {
    return runExport(
      // Large beads is named only where it acts, which takes the print code to know.
      async (project) => (typedName ? `${typedName}.pdf` : pdfFileName(project, namedChoices(printChoices.value, wordsOf(await loadPrintCode(), project)), deps.messages())),
      async (project) => {
        const [code, catalogs] = await Promise.all([loadPrintCode(), catalogsOf(project)])
        return code.exportProjectPdf(project, wordsOf(code, project, catalogs), pdfPageDpi())
      },
      'pdf',
      'application/pdf',
      part,
    )
  }

  return { makerName, onSaveMakerName, onSetLetters, exporting, onSave, onSaveAs, onSaveFileOf, onDownloadFileOf, canSaveAs, linkedFileName, onExportLibraryFile, onExportProjectsFile, onSaveMotifFile, onExportSealed, onExportPng, onExportPdf }
}
