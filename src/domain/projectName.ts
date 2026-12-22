import { MAX_MAKER_NAME } from './makerName'
import { projectNameOf, withLayer } from './layerRecord'
import type { Project } from './project'

export const MAX_PROJECT_NAME = MAX_MAKER_NAME

/** Trimmed and cut to the longest allowed; empty means the name is refused. */
export function normalizeProjectName(name: string): string {
  return name.trim().slice(0, MAX_PROJECT_NAME).trim()
}

/** The caller has checked it is not empty. */
export function withProjectName(project: Project, name: string): Project {
  return withLayer(project, 'canvas', { name: normalizeProjectName(name) })
}

/** At the last word that fits whole; a single word longer than `room` is cut where it ends. */
function shortenAtWord(name: string, room: number): string {
  if (name.length <= room) return name
  const cut = name.slice(0, room)
  const lastSpace = /\s(?=\S*$)/.exec(cut)
  return (/\s/.test(name[room]!) || !lastSpace ? cut : cut.slice(0, lastSpace.index)).trim()
}

/** From 2 ("Moth 2", "Moth 3"), shortened at a word to fit. */
function nextFreeName(name: string, existingNames: readonly string[]): string {
  const taken = new Set(existingNames.map((existing) => existing.trim().toLowerCase()))
  const trailing = /^(.*\S)\s+(\d+)$/.exec(name.trim())
  const base = trailing ? trailing[1]! : name.trim()
  let number = trailing ? Number(trailing[2]) + 1 : 2
  for (;;) {
    const suffix = ` ${number}`
    const candidate = `${shortenAtWord(base, MAX_PROJECT_NAME - suffix.length)}${suffix}`
    if (!taken.has(candidate.toLowerCase())) return candidate
    number += 1
  }
}

/** The name as it is when the library holds none the same, else the next free number. */
export function freeName(name: string, existingNames: readonly string[]): string {
  const key = name.trim().toLowerCase()
  return existingNames.some((existing) => existing.trim().toLowerCase() === key) ? nextFreeName(name, existingNames) : name
}

/** A name taken by the library or by one arriving before it gets the next free number, so no two rows share a name. */
export function withFreeNames(arriving: readonly Project[], existingNames: readonly string[]): Project[] {
  const names = [...existingNames]
  return arriving.map((project) => {
    const name = projectNameOf(project)
    const free = freeName(name, names)
    names.push(free)
    return free === name ? project : withProjectName(project, free)
  })
}

/** Everything else is kept, Row progress included. */
export function duplicateProject(project: Project, name: string, id: string = crypto.randomUUID(), now = Date.now()): Project {
  return { ...withProjectName(structuredClone(project), name), id, createdAt: now, updatedAt: now }
}
