import { mergedActivity, type ActivityLog } from './activityLog'
import type { Project } from './project'
import { distinctMotifs, type Motif } from './shelf'

interface ImportedFile {
  projects: Project[]
  /** By the ids the file gave its Projects. */
  pictures: ReadonlyMap<string, Blob>
  shelf: Motif[]
  activity: ActivityLog
  motifFile: boolean
}

interface JoinedImport extends Omit<ImportedFile, 'motifFile'> {
  /** The Motif files', which merge onto the Shelf unasked. */
  motifs: Motif[]
}

/** Several files as one import. A Project unchanged between files comes in once; of its versions the newest keeps the
 * id, so it is the one matched with the library (ADR 0105), and the others get a fresh one. */
export function joinedImport(files: readonly ImportedFile[], newId: () => string = () => crypto.randomUUID()): JoinedImport {
  const newest = new Map<string, number>()
  for (const { id, updatedAt } of files.flatMap((file) => file.projects)) newest.set(id, Math.max(newest.get(id) ?? updatedAt, updatedAt))

  const seen = new Set<string>()
  const projects: Project[] = []
  const pictures = new Map<string, Blob>()
  for (const file of files) {
    for (const project of file.projects) {
      const version = `${project.updatedAt} ${project.id}`
      if (seen.has(version)) continue
      seen.add(version)
      const joined = project.updatedAt === newest.get(project.id) ? project : { ...project, id: newId() }
      projects.push(joined)
      const picture = file.pictures.get(project.id)
      if (picture) pictures.set(joined.id, picture)
    }
  }

  const shelf = files.flatMap((file) => (file.motifFile ? [] : file.shelf))
  const motifs = files.flatMap((file) => (file.motifFile ? file.shelf : []))
  // With a library's Shelf the Motif files' join its question: answered Replace, it would take them off again.
  const asked = shelf.length > 0
  return {
    projects,
    pictures,
    shelf: asked ? distinctMotifs([...shelf, ...motifs]) : [],
    motifs: asked ? [] : distinctMotifs(motifs),
    activity: files.reduce<ActivityLog>((log, file) => mergedActivity(log, file.activity), {}),
  }
}
