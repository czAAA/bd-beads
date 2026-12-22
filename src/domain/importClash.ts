import { beadCount } from './canvas'
import { projectNameOf } from './layerRecord'
import type { Project } from './project'
import type { SealedProject } from './sealedProject'

// The id is the only match key, never the name or the content (ADR 0105). Same id and same `updatedAt` is the very same
// Project.

export interface ClashSide {
  name: string
  updatedAt: number
  beads: number
}

/** Both sides as shown. */
export interface ImportClash {
  incoming: Project
  mine: ClashSide
  theirs: ClashSide
}

export type ClashChoice = 'replace' | 'keep' | 'copy'

/** `identical` ones are held already. */
export interface ClassifiedImport {
  fresh: Project[]
  identical: Project[]
  clashes: ImportClash[]
}

/** Decoded or sealed. */
type HeldSide = Project | SealedProject

/** A sealed one's bead count is read from its stored runs. */
export function clashSide(project: HeldSide): ClashSide {
  if ('stored' in project) return { name: project.name, updatedAt: project.updatedAt, beads: project.beads }
  return { name: projectNameOf(project), updatedAt: project.updatedAt, beads: project.layers.reduce((sum, layer) => sum + beadCount(layer.beads), 0) }
}

/** Two incoming Projects of one id after the first clash with it, not with the library. */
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

/** Replace when the incoming Project is newer, else Keep current. */
export function defaultChoice({ mine, theirs }: ImportClash): ClashChoice {
  return theirs.updatedAt > mine.updatedAt ? 'replace' : 'keep'
}

export function isNewer(side: ClashSide, other: ClashSide): boolean {
  return side.updatedAt > other.updatedAt
}
