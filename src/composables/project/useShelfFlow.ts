import { computed, shallowRef } from 'vue'
import { catalogSwatches } from '../../domain/beadSwatch'
import { colorCatalogOf, findBead } from '../../domain/beads'
import type { ColorCatalog } from '../../domain/colorCatalog'
import { catalogName, brandColors } from '../../domain/palette'
import { fillBlanks } from '../../domain/fillBlanks'
import { beadIdOfLayer, beadOfLayer, heldWeave, openLayerOf } from '../../domain/layerRecord'
import { setPalette } from '../../domain/paletteEdits'
import type { Project } from '../../domain/project'
import { copyLayerSelection, selectionBeadsOver, selectionHasBeads, selectionLayer, type CopiedBlock, type Selection } from '../../domain/selection'
import {
  addMotif,
  canLand,
  freeMotifName,
  MAX_MOTIF_BEADS,
  mergeShelves,
  motifBlock,
  motifColors,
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
import type { Translations } from '../../i18n/translations'
import { motifNeeds } from '../../i18n/motifNeeds'
import { loadColorCatalog } from '../../services/colorCatalogs'
import type { ShelfStore } from '../../services/shelfStore'
import { useDialogs, type Dialogs } from '../shell/useDialogs'
import type { PasteRule } from '../tools/useSelectionGesture'
import type { MessageTone, ToastAction } from '../ui/useToasts'

/** What the Shelf needs from the app shell: its store, the open Project and Selection, Paste mode and the Messages. */
export interface ShelfFlowDeps {
  store: ShelfStore
  currentProject: () => Project | undefined
  selection: () => Selection | undefined
  /** Arms Paste mode with a block that lands by `rule` (none where there is no editor, as the Homepage). */
  arm?: (block: CopiedBlock, rule: PasteRule) => void
  showToast: (id: string, text: string, tone?: MessageTone, action?: ToastAction) => void
  messages: () => Translations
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
    let name: string | undefined
    let refused: ShelfRefusal | undefined
    await change((kept) => {
      const named = { ...motif, name: freeMotifName(kept, motifName) }
      const added = addMotif(kept, named)
      refused = added.refused
      name = added.refused ? undefined : named.name
      return added.shelf
    })
    // A few beads spread too far apart pass the bead count; the Shelf still refuses them.
    if (refused === 'too-big') deps.showToast('motif-too-big', deps.messages().projects.addToShelfTooBig, 'warning')
    if (name) deps.showToast('motif-added', fillBlanks(deps.messages().projects.motifAdded, { name }), 'success')
  }

  const rename = (id: string, name: string) => change((kept) => renameMotif(kept, id, name))
  const move = (id: string, to: number) => change((kept) => moveMotif(kept, id, to))

  /** Delete: at once, with Undo while its toast shows. */
  async function remove(id: string): Promise<void> {
    const motif = shelf.value.find((each) => each.id === id)
    if (!motif) return
    const at = shelf.value.indexOf(motif)
    await change((kept) => removeMotif(kept, id))
    const t = deps.messages()
    deps.showToast('motif-deleted', fillBlanks(t.projects.motifDeleted, { name: motif.name }), 'success', {
      label: t.palette.undoButton,
      run: () => void change((kept) => restoreMotif(kept, motif, at)),
    })
  }

  const catalogs = new Map<string, ColorCatalog>()
  const unreadable = new Set<string>()

  /** How a Motif lands (spec 1284): on its own Weave alone, in that layer's Bead, its colors joining the Palette. */
  function ruleOf(motif: Motif): PasteRule {
    return {
      name: motif.name,
      lands: (project, layer) => canLand(motif, heldWeave(project, layer) ?? heldWeave(project, 'canvas')),
      refused: (project, layer) => {
        const technique = motifNeeds(deps.messages(), motif, heldWeave(project, layer))
        deps.showToast('motif-refused', fillBlanks(deps.messages().projects.motifPastesOnto, { technique }), 'warning')
      },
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

  /** A library file's Shelf: taken as it is into an empty one, else asked about. */
  async function importShelf(motifs: readonly Motif[]): Promise<void> {
    if (motifs.length === 0) return
    await queue
    const incoming = withMotifNames(motifs, motifName)
    if (shelf.value.length > 0) pendingImport.value = { incoming, mine: shelf.value.length }
    else await change((kept) => mergeShelves(kept, incoming, 'imported').shelf)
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
    rename,
    move,
    remove,
    paste,
    importShelf,
    pendingImport,
    onImportAnswer,
  }
}
