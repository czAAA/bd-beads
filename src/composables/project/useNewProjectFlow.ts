import { FIRST_PROJECT_START, starterProject, type Starter, type StarterProjectChoice } from '../../domain/starters'
import { createProject, type CreateProjectInput } from '../../domain/createProject'
import { fillBlanks } from '../../domain/fillBlanks'
import { withDefaultMakerName } from '../../domain/makerName'
import type { Project } from '../../domain/project'
import { freeName } from '../../domain/projectName'
import type { FlowDeps } from '../shell/flowDeps'

export interface NewProjectFlowDeps extends Pick<FlowDeps, 'messages'> {
  addProject: (project: Project) => void
  /** Sealed Projects' too, so an unnamed Project takes a number none of them has. */
  projectNames: () => readonly string[]
  /** For a Project made without the form; empty when none is set. */
  makerName?: () => string
}

export function useNewProjectFlow(deps: NewProjectFlowDeps) {
  function unnamedName(): string {
    return freeName(fillBlanks(deps.messages().form.unnamedProject, { number: 1 }), deps.projectNames())
  }

  function onCreateProject(payload: CreateProjectInput) {
    deps.addProject(createProject({ ...payload, name: payload.name?.trim() || unnamedName() }))
  }

  /** Peyote on Delica 11/0, the piece the Homepage shows, made without showing the form. */
  function onCreateFirstProject() {
    onCreateProject({ ...FIRST_PROJECT_START, makerName: deps.makerName?.() })
  }

  function onCreateFromStarter(starter: Starter, choice: StarterProjectChoice) {
    deps.addProject(withDefaultMakerName(starterProject(starter, choice), deps.makerName?.() ?? ''))
  }

  return { onCreateProject, onCreateFirstProject, onCreateFromStarter, unnamedName }
}
