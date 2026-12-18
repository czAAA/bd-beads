import type { Project } from '../domain/project'
import { readProjectsFile } from '../services/projectFileCodec'
import { demoFile } from './demos'

// A live demo's Project (ticket 1397), read from its file as Import file reads one. Loaded only on an Article with a
// demo, with the rest of the demo's code, so the index never fetches the Project file's reader.

const loaded = new Map<string, Promise<Project>>()

/** The Project the demo `name` of the Article at `slug` plays, its file fetched once a page. */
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
