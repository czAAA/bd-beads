import { computed, shallowRef } from 'vue'
import { catalogSwatches } from '../../domain/beadSwatch'
import { colorCatalogOf, findBead } from '../../domain/beads'
import type { ColorCatalog } from '../../domain/colorCatalog'
import { catalogName, brandColors } from '../../domain/palette'
import { fillBlanks } from '../../domain/fillBlanks'
import { beadIdOfLayer, beadOfLayer, frameById, heldWeave, lastEditedFrameId, openLayerOf } from '../../domain/layerRecord'
import { setPalette } from '../../domain/paletteEdits'
import { motifProject } from '../../domain/motifProject'
import { motifFileName, shelfFileName } from '../../domain/projectFile'
import type { Project } from '../../domain/project'
import type { FrameRef } from '../../domain/grid'
import { copyLayerSelection, selectionBeadsOver, selectionHasBeads, selectionLayer, type CopiedBlock, type Selection } from '../../domain/selection'
import {
  addMotif,
  frameMotif,
  freeMotifName,
  MAX_MOTIF_BEADS,
  mergeShelves,
  motifBlock,
  motifColors,
  motifFitsShelf,
  motifOf,
  moveMotif,
  recolored,
  removeMotif,
  renameMotif,
  restoreMotif,
  sectionFull,
  withMotifNames,
  type Motif,
  type Shelf,
  type ShelfImport,
  type ShelfRefusal,
} from '../../domain/shelf'
import type { Technique } from '../../domain/weave'
import { plural } from '../../i18n/plural'
import type { Locale, Translations } from '../../i18n/translations'
import { loadColorCatalog } from '../../services/colorCatalogs'
import type { ShelfStore } from '../../services/shelfStore'
import { useDialogs, type Dialogs } from '../shell/useDialogs'
import type { PasteRule } from '../tools/useSelectionGesture'
import type { MessageTone, ToastAction } from '../ui/useToasts'

/** The library's Shelf section, whose fold is kept on the device. */
export const SHELF_SECTION_ID = 'library:shelf'

/** What the Shelf needs from the app shell: its store, the open Project and Selection, Paste mode and the Messages. */
export interface ShelfFlowDeps {
  store: ShelfStore
  currentProject: () => Project | undefined
  selection: () => Selection | undefined
  /** Arms Paste mode with a block that lands by `rule` (none where there is no editor, as the Homepage). */
  arm?: (block: CopiedBlock, rule: PasteRule) => void
  showToast: (id: string, text: string, tone?: MessageTone, action?: ToastAction) => void
  messages: () => Translations
  locale: () => Locale
  /** Hands Motifs over as one `.openbeads` file named so (ticket 1309), never through a Linked file; none where nothing saves files. */
  saveMotifs?: (motifs: Shelf, fileName: string) => Promise<boolean>
  /** Joins a made Project to the library, as an imported one does (ticket 1309's Open as Project); none where there is no library. */
  addProject?: (project: Project) => void
  /** Recently deleted (ticket 1318): told of a Motif Delete took off the Shelf, and of the one Undo brought back. */
  deleted?: { keep: (motif: Motif) => void; undo: (id: string) => void }
  /** The dialog registry its question opens through (ticket 0618); its own when none is given. */
  dialogs?: Dialogs
}

/** The Shelf (spec 1284; Shelf card): Add to Shelf, the tags' rename, move and delete, Paste from a tag and a file's
 * Shelf. Kept on the device, never in a Project's Undo. Deps are lazy. */
export function useShelfFlow(deps: ShelfFlowDeps) {
  const dialogs = deps.dialogs ?? useDialogs()
  /** The Motifs a file brought while this Shelf holds some, until the person answers. */
  const pendingImport = dialogs.question<{ incoming: Motif[]; mine: number }>('shelf-import')
  const shelf = shallowRef<Shelf>([])
  const loaded = deps.store.read().then((kept) => void (shelf.value = kept))
  /** One change at a time, after the first read, so none is made on a Shelf not yet seen. */
  let queue: Promise<unknown> = loaded

  function change(make: (kept: Shelf) => Shelf): Promise<Shelf> {
    const next = queue.then(async () => {
      const result = await deps.store.update(make, shelf.value)
      shelf.value = result.shelf
      if (!result.kept) deps.showToast('shelf-not-kept', deps.messages().projects.shelfNotKept, 'danger')
      return result.shelf
    })
    queue = next
    return next
  }

  const techniqueName = (technique: Technique) => deps.messages().techniques[technique]!
  const motifName = (number: number) => fillBlanks(deps.messages().projects.motifName, { number })

  /** Why Add to Shelf would take nothing of the Selection, with the Technique whose section is full. */
  function refusal(): { reason: ShelfRefusal; technique?: string } | undefined {
    const project = deps.currentProject()
    const selection = deps.selection()
    if (!project || !selection || !selectionHasBeads(project, selection)) return { reason: 'empty' }
    const technique = (heldWeave(project, selectionLayer(selection)) ?? heldWeave(project, 'canvas')).technique
    if (sectionFull(shelf.value, technique)) return { reason: 'full', technique: techniqueName(technique) }
    return selectionBeadsOver(project, selection, MAX_MOTIF_BEADS) ? { reason: 'too-big' } : undefined
  }

  /** Add to Shelf: Copy's own capture of the Selection, saved at once as "Motif N"; the Selection and the clipboard stay. */
  async function add(): Promise<void> {
    const project = deps.currentProject()
    const selection = deps.selection()
    if (!project || !selection || refusal()) return
    const block = copyLayerSelection(project, selection)
    if (!block) return
    const motif = motifOf(project, selectionLayer(selection), block, { id: crypto.randomUUID(), name: '', addedAt: Date.now() })
    await keep(motif, (kept) => freeMotifName(kept, motifName))
  }

  /** Puts a Motif on the Shelf under the name `named` gives for the Shelf as it is, and tells the person. */
  async function keep(motif: Motif, named: (kept: Shelf) => string): Promise<void> {
    let name: string | undefined
    let refused: ShelfRefusal | undefined
    await change((kept) => {
      const next = { ...motif, name: named(kept) }
      const added = addMotif(kept, next)
      refused = added.refused
      name = added.refused ? undefined : next.name
      return added.shelf
    })
    // A few beads spread too far apart pass the bead count; the Shelf still refuses them.
    if (refused === 'too-big') deps.showToast('motif-too-big', deps.messages().projects.addToShelfTooBig, 'warning')
    if (refused === 'full') deps.showToast('motif-shelf-full', fillBlanks(deps.messages().projects.addToShelfFull, { technique: techniqueName(motif.technique) }), 'warning')
    if (name) deps.showToast('motif-added', fillBlanks(deps.messages().projects.motifAdded, { name }), 'success')
  }

  /** Add to Shelf from a Frame's margin (ticket 1342): the whole Frame as a Motif named as the Frame is, "Motif N" when
   * it has no name; one already on the Shelf by that name gets " 2", " 3" and on. */
  async function addFrame(chosen?: FrameRef): Promise<void> {
    const project = deps.currentProject()
    if (!project) return
    const ref = chosen ?? lastEditedFrameId(project)
    const motif = frameMotif(project, ref, { id: crypto.randomUUID(), name: '', addedAt: Date.now() })
    if (!motif) return void deps.showToast('motif-no-beads', deps.messages().projects.addFrameToShelfNoBeads, 'warning')
    const own = frameById(project, ref)?.name ?? ''
    await keep(motif, (kept) => {
      if (!own) return freeMotifName(kept, motifName)
      const taken = new Set(kept.map((each) => each.name))
      let name = own
      for (let number = 2; taken.has(name); number += 1) name = `${own} ${number}`
      return name
    })
  }

  const rename = (id: string, name: string) => change((kept) => renameMotif(kept, id, name))
  const move = (id: string, to: number) => change((kept) => moveMotif(kept, id, to))

  /** Delete: at once, to Recently deleted (ticket 1318), with Undo while its toast shows. */
  async function remove(id: string): Promise<void> {
    const motif = shelf.value.find((each) => each.id === id)
    if (!motif) return
    const at = shelf.value.indexOf(motif)
    await change((kept) => removeMotif(kept, id))
    deps.deleted?.keep(motif)
    const t = deps.messages()
    deps.showToast('motif-deleted', fillBlanks(t.projects.movedToRecentlyDeleted, { name: motif.name }), 'success', {
      label: t.palette.undoButton,
      run: () => {
        void change((kept) => restoreMotif(kept, motif, at))
        deps.deleted?.undo(id)
      },
    })
  }

  /** Restore from Recently deleted: the Motif at the end of its Technique's section; false, and a toast, when that is full. */
  async function restoreDeleted(motif: Motif): Promise<boolean> {
    let refused: ShelfRefusal | undefined
    await change((kept) => {
      const added = addMotif(kept, motif)
      refused = added.refused
      return added.shelf
    })
    if (refused === 'full') {
      const text = fillBlanks(deps.messages().projects.motifRestoreFull, { technique: techniqueName(motif.technique), name: motif.name })
      deps.showToast('motif-restore-full', text, 'warning')
    }
    return !refused
  }

  const catalogs = new Map<string, ColorCatalog>()
  const unreadable = new Set<string>()

  /** How a Motif lands (spec 1284, ticket 1293): on any layer, as Paste, in that layer's Bead, its colors joining the Palette. */
  function ruleOf(motif: Motif): PasteRule {
    return {
      name: motif.name,
      ready: (project, layer) => {
        const id = colorCatalogOf(beadIdOfLayer(project, layer))
        if (!id || id === motif.colorCatalog || catalogs.has(id) || unreadable.has(id)) return undefined
        return loadColorCatalog(id).then(
          (catalog) => void catalogs.set(id, catalog),
          () => void unreadable.add(id),
        )
      },
      paste: (project, block, layer, put) => {
        const beadId = beadIdOfLayer(project, layer)
        const catalog = catalogs.get(colorCatalogOf(beadId) ?? '')
        const bead = beadOfLayer(project, layer).bead ?? findBead(beadId)
        const target = catalog && bead ? { id: catalog.id, swatches: catalogSwatches(catalog, bead.size, [], brandColors(bead.brand.id)) } : undefined
        const colors = motifColors(project, motif, target)
        const pasted = put(project, recolored(block, colors.painted))
        if (pasted === project) return project
        if (colors.swaps.length > 0 && target) {
          const swaps = colors.swaps.map(({ from, to }) => `${from} → ${to}`).join(', ')
          deps.showToast('motif-swaps', fillBlanks(deps.messages().projects.motifColorsChanged, { catalog: catalogName(target.id), swaps }), 'info')
        }
        return colors.ids === project.palette ? pasted : setPalette(pasted, colors.ids, colors.codes)
      },
    }
  }

  /** A tag pressed: Paste mode with the Motif, as after a Copy. */
  function paste(id: string): boolean {
    const motif = shelf.value.find((each) => each.id === id)
    if (!motif || !deps.arm) return false
    const rule = ruleOf(motif)
    const project = deps.currentProject()
    // The catalog is fetched now, so the first stamp lands at once.
    if (project) void rule.ready(project, openLayerOf(project))
    deps.arm(motifBlock(motif), rule)
    return true
  }

  /** The Motif a Frame of the open Project makes, named "Frame {name}" (ticket 1309), without touching the Shelf. */
  function motifOfFrame(chosen?: FrameRef): Motif | undefined {
    const project = deps.currentProject()
    if (!project) return undefined
    const ref = chosen ?? lastEditedFrameId(project)
    const name = fillBlanks(deps.messages().projects.frameMotifName, { name: frameById(project, ref)?.name ?? '' })
    return frameMotif(project, ref, { id: crypto.randomUUID(), name, addedAt: Date.now() })
  }

  /** The Motif a Selection of the open Project makes, named "Motif N", without touching the Shelf (ticket 1309). */
  function motifOfSelection(): Motif | undefined {
    const project = deps.currentProject()
    const selection = deps.selection()
    const block = project && selection && copyLayerSelection(project, selection)
    if (!project || !selection || !block) return undefined
    return motifOf(project, selectionLayer(selection), block, { id: crypto.randomUUID(), name: freeMotifName(shelf.value, motifName), addedAt: Date.now() })
  }

  /** Save as Motif file (ticket 1309): a Selection, a Frame, one Shelf Motif or the whole Shelf, one flow for every trigger. */
  function saveMotifs(motifs: Shelf, fileName: string): Promise<boolean> {
    return motifs.length > 0 && deps.saveMotifs ? deps.saveMotifs(motifs, fileName) : Promise.resolve(false)
  }
  const saveSelection = () => {
    const motif = motifOfSelection()
    return motif ? saveMotifs([motif], motifFileName(motif.name)) : Promise.resolve(false)
  }
  const saveFrame = (chosen?: FrameRef) => {
    const motif = motifOfFrame(chosen)
    return motif ? saveMotifs([motif], motifFileName(motif.name)) : Promise.resolve(false)
  }
  const saveMotif = (id: string) => {
    const motif = shelf.value.find((each) => each.id === id)
    return motif ? saveMotifs([motif], motifFileName(motif.name)) : Promise.resolve(false)
  }
  const saveShelf = () => saveMotifs(shelf.value, shelfFileName())

  /** Make Project (ticket 1309): a Shelf Motif, or one a file brought, as a Project of its own; the same builder every trigger uses. */
  function makeProject(motif: Motif | string): void {
    const found = typeof motif === 'string' ? shelf.value.find((each) => each.id === motif) : motif
    if (found) deps.addProject?.(motifProject(found, found.name))
  }

  /** A Motif file's Motifs (ticket 1309): merged onto the Shelf, never asked about. Already held ones are skipped and
   * those past a cap or a full section listed; one Motif can go on as a Project. */
  async function importMotifFile(motifs: readonly Motif[]): Promise<void> {
    if (motifs.length === 0) return
    await queue
    const incoming = withMotifNames(motifs, motifName)
    let merged: ReturnType<typeof mergeShelves> = { shelf: [], leftOut: [], skipped: [] }
    await change((kept) => (merged = mergeShelves(kept, incoming, 'merge')).shelf)
    const result = merged
    const t = deps.messages().projects
    const names = (list: readonly Motif[]) => list.map((motif) => motif.name).join(', ')
    const added = incoming.length - result.leftOut.length - result.skipped.length
    const parts: string[] = []
    const only = incoming.length === 1 ? incoming[0]! : undefined
    if (added === 1 && only) parts.push(fillBlanks(t.motifAdded, { name: only.name }))
    else if (added > 0) parts.push(plural(deps.locale(), added, t.motifsAdded))
    if (result.skipped.length > 0) parts.push(fillBlanks(t.motifsAlreadyHeld, { names: names(result.skipped) }))
    const tooBig = result.leftOut.filter((motif) => !motifFitsShelf(motif))
    if (only && tooBig.length > 0) parts.push(fillBlanks(t.motifTooBigForShelf, { name: only.name }))
    else if (result.leftOut.length > 0) parts.push(fillBlanks(t.motifsLeftOut, { names: names(result.leftOut) }))
    const open = only && deps.addProject ? { label: t.openAsProject, run: () => makeProject(only) } : undefined
    deps.showToast('motif-file-imported', parts.join(' '), result.leftOut.length > 0 ? 'warning' : 'success', open)
  }

  /** A library file's Shelf: taken as it is into an empty one, else asked about. Resolves to how many Motifs joined at
   * once (ticket 1313), none when it asked. */
  async function importShelf(motifs: readonly Motif[]): Promise<number> {
    if (motifs.length === 0) return 0
    await queue
    const incoming = withMotifNames(motifs, motifName)
    if (shelf.value.length > 0) {
      pendingImport.value = { incoming, mine: shelf.value.length }
      return 0
    }
    let joined = 0
    await change((kept) => {
      const merged = mergeShelves(kept, incoming, 'imported').shelf
      joined = merged.length
      return merged
    })
    return joined
  }

  async function onImportAnswer(mode: ShelfImport): Promise<void> {
    const asked = pendingImport.value
    pendingImport.value = undefined
    if (!asked || mode === 'mine') return
    let leftOut: Motif[] = []
    await change((kept) => {
      const merged = mergeShelves(kept, asked.incoming, mode)
      leftOut = merged.leftOut
      return merged.shelf
    })
    if (mode !== 'merge') return
    const t = deps.messages().projects
    const text = leftOut.length > 0 ? fillBlanks(t.shelvesMergedLeftOut, { names: leftOut.map((motif) => motif.name).join(', ') }) : t.shelvesMerged
    deps.showToast('shelf-merged', text, 'success')
  }

  return {
    shelf: computed(() => shelf.value),
    /** Once the kept Shelf has been read. */
    loaded,
    refusal,
    add,
    addFrame,
    rename,
    move,
    remove,
    restoreDeleted,
    paste,
    importShelf,
    importMotifFile,
    saveSelection,
    saveFrame,
    saveMotif,
    saveShelf,
    makeProject,
    pendingImport,
    onImportAnswer,
  }
}
