import type { Project } from '../domain/project'
import { readProjectsFile } from '../services/projectFileCodec'
import { demoFile } from './demos'

// Loaded only on an Article with a demo, so the index never fetches the Project file's reader.

const loaded = new Map<string, Promise<Project>>()

/** Fetched once a page. */
export function demoProject(slug: string, name: string): Promise<Project> {
  const file = demoFile(slug, name)
  if (!file) return Promise.reject(new Error(`articles/${slug}/ has no ${name}.openbeads`))
  let project = loaded.get(file)
  if (!project) {
    project = fetch(file)
      .then((response) => (response.ok ? response.blob() : Promise.reject(new Error(`${file}: ${response.status}`))))
      .then(readProjectsFile)
      .then(({ projects: [first] }) => first ?? Promise.reject(new Error(`${file} holds no Project`)))
    // One that failed (no network) is fetched again at the next ask.
    project.catch(() => loaded.delete(file))
    loaded.set(file, project)
  }
  return project
}
