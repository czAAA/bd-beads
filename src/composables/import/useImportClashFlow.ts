import { classifyImport, clashSide, type ClashChoice, type ImportClash } from '../../domain/importClash'
import { fillBlanks } from '../../domain/fillBlanks'
import { projectNameOf } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { freeName, withProjectName } from '../../domain/projectName'
import type { SealedProject } from '../../domain/sealedProject'
import type { Translations } from '../../i18n/translations'
import { useDialogs, type Dialogs } from '../shell/useDialogs'
import type { MessageTone, ToastAction } from '../ui/useToasts'

/** What an import brought once the clashes are answered: the Projects to add, those that took the place of one the
 * library held, and the pictures of their reference images by the ids they now have. */
interface ImportDone {
  added: Project[]
  replaced: Project[]
  pictures: ReadonlyMap<string, Blob>
}

/** What the import question needs from its surface: the library, what joins it, the toast and the dialog registry. */
export interface ImportClashDeps {
  /** Every Project of the library, sealed ones too. */
  held: () => (Project | SealedProject)[]
  /** An imported Project takes the place of the held one of its id; hands back what puts the old one back. */
  replaceImported: (project: Project) => () => void
  openProject: (id: string) => void
  /** Joins the library what the answers let in; what the surface does after an import (its pictures, its "open the
   * imported one?" ask) is its own. */
  commit: (done: ImportDone) => void
  showToast: (id: string, text: string, tone?: MessageTone, action?: ToastAction) => void
  messages: () => Translations
  dialogs?: Dialogs
  newId?: () => string
}

/** What the question asks about, while it is open. */
export interface PendingClashes {
  clashes: ImportClash[]
}

const REPLACED_TOAST = 'import-replaced'
const IDENTICAL_TOAST = 'import-identical'

/** Importing Projects the library may already hold (ticket 1308, ADR 0105): matched by id alone, the identical ones
 * skipped, and each other clash answered by the person: Replace (undoable), Keep current or Save as copy. Touches no
 * history. Deps are lazy. */
export function useImportClashFlow(deps: ImportClashDeps) {
  const dialogs = deps.dialogs ?? useDialogs()
  const pending = dialogs.question<PendingClashes>('import-clash')
  /** What the answers will be applied to: the clashes asked and what came with them that did not clash. */
  let waiting: { fresh: Project[]; clashes: ImportClash[]; pictures: ReadonlyMap<string, Blob> } | undefined

  /** The names the library holds but the Project of `id`'s own, which a replacing Project's name must not repeat. */
  const namesBut = (id: string) => deps.held().filter((project) => project.id !== id).map((project) => clashSide(project).name)

  function onImport(file: Project[], pictures: ReadonlyMap<string, Blob> = new Map()) {
    // A second Project of one id in the same file is no clash with the library: it comes in under a fresh id.
    const seen = new Set<string>()
    const incoming = file.map((project) => {
      const again = seen.has(project.id)
      seen.add(project.id)
      return again ? { ...project, id: (deps.newId ?? (() => crypto.randomUUID()))() } : project
    })
    const { fresh, identical, clashes } = classifyImport(incoming, deps.held())
    if (identical.length > 0) {
      const names = identical.map(projectNameOf).join(', ')
      deps.showToast(IDENTICAL_TOAST, fillBlanks(deps.messages().importClash.identicalToast, { names }), 'success')
    }
    if (clashes.length === 0) {
      if (fresh.length > 0) deps.commit({ added: fresh, replaced: [], pictures })
      return
    }
    waiting = { fresh, clashes, pictures }
    pending.value = { clashes }
  }

  /** Applies one choice per clash, in the order they were asked. */
  function onAnswer(choices: readonly ClashChoice[]) {
    const asked = waiting
    pending.value = undefined
    waiting = undefined
    if (!asked) return
    const newId = deps.newId ?? (() => crypto.randomUUID())
    const added = [...asked.fresh]
    const replaced: Project[] = []
    const kept: string[] = []
    const undos: (() => void)[] = []
    const pictures = new Map(asked.pictures)
    asked.clashes.forEach(({ incoming }, index) => {
      const choice = choices[index] ?? 'keep'
      if (choice === 'keep') {
        kept.push(incoming.id)
        pictures.delete(incoming.id)
      } else if (choice === 'copy') {
        const copy = { ...incoming, id: newId() }
        added.push(copy)
        const picture = pictures.get(incoming.id)
        pictures.delete(incoming.id)
        if (picture) pictures.set(copy.id, picture)
      } else {
        const named = withProjectName(incoming, freeName(projectNameOf(incoming), namesBut(incoming.id)))
        undos.push(deps.replaceImported(named))
        replaced.push(named)
      }
    })
    if (replaced.length > 0) {
      const said = fillBlanks(deps.messages().importClash.replacedToast, { name: replaced.map(projectNameOf).join(', ') })
      const run = () => undos.reverse().forEach((undo) => undo())
      deps.showToast(REPLACED_TOAST, said, 'success', { label: deps.messages().palette.undoButton, run })
    }
    if (added.length > 0 || replaced.length > 0) deps.commit({ added, replaced, pictures })
    else if (kept[0]) deps.openProject(kept[0])
  }

  /** Escape: nothing is replaced and nothing added, for every clash. */
  function onCancel() {
    onAnswer([])
  }

  return { pending, onImport, onAnswer, onCancel }
}
