import type { GridPosition } from './grid'

// `?open=saved-projects`, `?project=<id>` at `&zoom=&at=<row>,<column>` if given, `?open=first-project` and `-starter`;
// from the Homepage's Menu `?open=new-project` and `?open=convert-image`.

/** This once: the Canvas position is the middle of the drawing area. */
export interface OpeningView {
  zoom: number
  at: GridPosition
}

export interface OpeningAddress {
  savedProjects: boolean
  firstProject: boolean
  /** Menu opens on the New Project form. */
  newProject?: true
  convertImage?: true
  /** The first Project opens on the Frame panel's Starter gallery. */
  starterGallery?: true
  project?: string
  /** In place of the Project's fit. */
  view?: OpeningView
}

const OPEN_PARAM = 'open'
const SAVED_PROJECTS = 'saved-projects'
const FIRST_PROJECT = 'first-project'
const FIRST_PROJECT_STARTER = 'first-project-starter'
const NEW_PROJECT = 'new-project'
const CONVERT_IMAGE = 'convert-image'
const PROJECT_PARAM = 'project'
const ZOOM_PARAM = 'zoom'
const AT_PARAM = 'at'

/** Only when it names one whole: a zoom above 0 and a whole row and column. */
function viewOf(params: URLSearchParams): OpeningView | undefined {
  const zoom = Number(params.get(ZOOM_PARAM) ?? Number.NaN)
  const at = (params.get(AT_PARAM) ?? '').split(',').map((part) => (part.trim() === '' ? Number.NaN : Number(part)))
  if (!(zoom > 0) || !Number.isFinite(zoom) || at.length !== 2 || !at.every(Number.isInteger)) return undefined
  return { zoom, at: { row: at[0]!, column: at[1]! } }
}

/** `search` is `location.search`. */
export function parseOpeningAddress(search: string): OpeningAddress {
  const params = new URLSearchParams(search)
  const project = params.get(PROJECT_PARAM)
  const open = params.get(OPEN_PARAM)
  const view = project ? viewOf(params) : undefined
  const starterGallery = open === FIRST_PROJECT_STARTER
  return {
    savedProjects: open === SAVED_PROJECTS,
    firstProject: open === FIRST_PROJECT || starterGallery,
    ...(open === NEW_PROJECT ? { newProject: true } : {}),
    ...(open === CONVERT_IMAGE ? { convertImage: true } : {}),
    ...(starterGallery ? { starterGallery } : {}),
    ...(project ? { project } : {}),
    ...(view ? { view } : {}),
  }
}

/** With no Project open, under the app's base path. */
export function savedProjectsAddress(base: string): string {
  return `${base}?${OPEN_PARAM}=${SAVED_PROJECTS}`
}

/** Made at once, with no form. */
export function firstProjectAddress(base: string): string {
  return `${base}?${OPEN_PARAM}=${FIRST_PROJECT}`
}

/** Made at once, the Frame panel on its Starter gallery. */
export function firstStarterAddress(base: string): string {
  return `${base}?${OPEN_PARAM}=${FIRST_PROJECT_STARTER}`
}

export function newProjectAddress(base: string): string {
  return `${base}?${OPEN_PARAM}=${NEW_PROJECT}`
}

export function projectAddress(base: string, id: string, view?: OpeningView): string {
  const address = `${base}?${PROJECT_PARAM}=${encodeURIComponent(id)}`
  return view ? `${address}&${ZOOM_PARAM}=${view.zoom}&${AT_PARAM}=${view.at.row},${view.at.column}` : address
}
