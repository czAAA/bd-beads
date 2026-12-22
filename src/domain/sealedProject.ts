import { normalizeMakerName } from './makerName'
import { overSizeGate } from './openingLimits'
import { storedLayerBeads } from './storedBeadCount'

// Not decoded, because it is over the size gate or it did not open last time.

/** Read from its stored form alone. */
export interface ProjectSummary {
  id: string
  name: string
  makerName?: string
  createdAt: number
  updatedAt: number
  savedAt?: number
  /** The Canvas first, counted from the stored runs. */
  layerBeads: number[]
  beads: number
}

/** `stored` is its JSON, which a save writes back as it is and an export wraps. */
export interface SealedProject extends ProjectSummary {
  stored: string
}

/** As the library stores it from version 5 on (its layer list), or undefined when it isn't one. */
export function projectSummaryOf(stored: unknown): ProjectSummary | undefined {
  const project = stored as { id?: unknown; createdAt?: unknown; updatedAt?: unknown; savedAt?: unknown; makerName?: unknown; layers?: { name?: unknown }[] } | null
  const layerBeads = storedLayerBeads(stored)
  if (!project || typeof project.id !== 'string' || !Array.isArray(project.layers) || !layerBeads) return undefined
  const updatedAt = typeof project.updatedAt === 'number' ? project.updatedAt : 0
  return {
    id: project.id,
    name: typeof project.layers[0]?.name === 'string' ? project.layers[0].name : '',
    ...(typeof project.makerName === 'string' && project.makerName ? { makerName: project.makerName } : {}),
    createdAt: typeof project.createdAt === 'number' ? project.createdAt : updatedAt,
    updatedAt,
    ...(typeof project.savedAt === 'number' ? { savedAt: project.savedAt } : {}),
    layerBeads,
    beads: layerBeads.reduce((sum, beads) => sum + beads, 0),
  }
}

/** It opens only when picked, after a warning. */
export function gated(project: Pick<ProjectSummary, 'beads'>): boolean {
  return overSizeGate(project.beads)
}

/** Only where it has none of its own, written into its stored form without decoding it. */
export function sealedWithDefaultMakerName(kept: SealedProject, name: string): SealedProject {
  const makerName = normalizeMakerName(name)
  if (kept.makerName || !makerName) return kept
  return { ...kept, makerName, stored: JSON.stringify({ ...JSON.parse(kept.stored), makerName }) }
}
