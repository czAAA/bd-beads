import { beadCount } from './canvas'
import { projectNameOf } from './layerRecord'
import type { Project } from './project'
import type { SealedProject } from './sealedProject'

// Importing a Project the library already holds (ticket 1308, ADR 0105): the id is the only match key, never the name or
// the content. Same id and same `updatedAt` is the very same Project; any other match is an Import clash the person decides.

/** What the person compares of a Project, on either side of an Import clash. */
export interface ClashSide {
  name: string
  updatedAt: number
  beads: number
}

/** An incoming Project whose id the library holds, with both sides as shown. */
export interface ImportClash {
  incoming: Project
  mine: ClashSide
  theirs: ClashSide
}

/** What to do with one Import clash. */
export type ClashChoice = 'replace' | 'keep' | 'copy'

/** What an import splits into: Projects to add as they are, Projects already held as they are, and clashes to ask about. */
export interface ClassifiedImport {
  fresh: Project[]
  identical: Project[]
  clashes: ImportClash[]
}

/** A library Project, decoded or sealed, as far as an import reads it. */
type HeldSide = Project | SealedProject

/** A Project's side of a clash: a sealed one's bead count is read from its stored runs. */
export function clashSide(project: HeldSide): ClashSide {
  if ('stored' in project) return { name: project.name, updatedAt: project.updatedAt, beads: project.beads }
  return { name: projectNameOf(project), updatedAt: project.updatedAt, beads: project.layers.reduce((sum, layer) => sum + beadCount(layer.beads), 0) }
}

/** Sorts an import by id against the library's Projects: absent is fresh, same `updatedAt` is identical, anything else
 * a clash. Two incoming Projects of one id after the first clash with it, not with the library. */
export function classifyImport(incoming: readonly Project[], held: readonly HeldSide[]): ClassifiedImport {
  const byId = new Map<string, HeldSide>(held.map((project) => [project.id, project]))
  const result: ClassifiedImport = { fresh: [], identical: [], clashes: [] }
  for (const project of incoming) {
    const mine = byId.get(project.id)
    if (!mine) {
      result.fresh.push(project)
      byId.set(project.id, project)
    } else if (mine.updatedAt === project.updatedAt) {
      result.identical.push(project)
    } else {
      result.clashes.push({ incoming: project, mine: clashSide(mine), theirs: clashSide(project) })
    }
  }
  return result
}

/** The choice a clash starts on: Replace when the incoming Project is newer, else Keep current. */
export function defaultChoice({ mine, theirs }: ImportClash): ClashChoice {
  return theirs.updatedAt > mine.updatedAt ? 'replace' : 'keep'
}

/** What the incoming side's tag says: it is the later one. */
export function isNewer(side: ClashSide, other: ClashSide): boolean {
  return side.updatedAt > other.updatedAt
}
