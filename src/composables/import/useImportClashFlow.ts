import { classifyImport, clashSide, type ClashChoice, type ImportClash } from '../../domain/importClash'
import { fillBlanks } from '../../domain/fillBlanks'
import { projectNameOf } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { freeName, withProjectName } from '../../domain/projectName'
import type { SealedProject } from '../../domain/sealedProject'
import type { FlowDeps } from '../shell/flowDeps'

/** `pictures` go by the ids the Projects now have. */
interface ImportDone {
  added: Project[]
  replaced: Project[]
  pictures: ReadonlyMap<string, Blob>
}

export interface ImportClashDeps extends Pick<FlowDeps, 'messages' | 'showToast' | 'dialogs'> {
  /** Sealed ones too. */
  held: () => (Project | SealedProject)[]
  /** Hands back what puts the old Project back. */
  replaceImported: (project: Project) => () => void
  openProject: (id: string) => void
  /** What the surface does after an import (its pictures, its "open the imported one?" ask) is its own. */
  commit: (done: ImportDone) => void
  newId?: () => string
}

export interface PendingClashes {
  clashes: ImportClash[]
}

const REPLACED_TOAST = 'import-replaced'
const IDENTICAL_TOAST = 'import-identical'

/** Matched by id alone (ADR 0105), the identical ones skipped, and each other clash answered by the person. Touches
 * no history. Deps are lazy. */
export function useImportClashFlow(deps: ImportClashDeps) {
  const dialogs = deps.dialogs
  const pending = dialogs.question<PendingClashes>('import-clash')
  let waiting: { fresh: Project[]; clashes: ImportClash[]; pictures: ReadonlyMap<string, Blob> } | undefined

  /** The names a replacing Project's name must not repeat. */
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

  /** One choice per clash, in the order they were asked. */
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
