import type { Project } from './project'

export const MAX_MAKER_NAME = 40

/** Trimmed and cut to the length the field allows. */
export function normalizeMakerName(name: string): string {
  return name.trim().slice(0, MAX_MAKER_NAME).trim()
}

/** An empty name takes it off, and the exports then print none. */
export function withMakerName(project: Project, name: string): Project {
  const { makerName: _old, ...rest } = project
  const makerName = normalizeMakerName(name)
  return makerName ? { ...rest, makerName } : rest
}

/** Only where the Project has none of its own. */
export function withDefaultMakerName(project: Project, name: string): Project {
  return project.makerName || !normalizeMakerName(name) ? project : withMakerName(project, name)
}
