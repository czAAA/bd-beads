import type { FrameRef } from './grid'
import { inKnownTechniques, normalizeProject, type StoredProject } from './storedProject'
import type { Project } from './project'
import { decodeFlatProject, decodeProject, decodeVersionElevenProject, decodeVersionTwelveProject, encodeProject, type EncodedFlatProject, type EncodedLayer, type EncodedProject } from './projectEncoding'
import type { FlatProject } from './flatWeave'
import { isTechnique } from './weave'
import { projectNameOf, frameById } from './layerRecord'
import { looksLikePicture } from './imageConversion'
import { normalizeProjectName, withProjectName } from './projectName'
import { readShelf, type Motif, type Shelf } from './shelf'
import { readActivity, type ActivityLog } from './activityLog'
import { FILE_BEAD_CAP } from './openingLimits'
import { storedBeadTotal } from './storedBeadCount'

// The export file format (ADR 0048). With no backend to migrate for us (ADR 0001), a file carries its kind and format
// version and the reader refuses what it doesn't understand. This is the JSON inside `.openbeads`; the gzip is
// `projectFileCodec`'s.
const PROJECT_FILE_KIND = 'openbeads/project'
const LIBRARY_FILE_KIND = 'openbeads/library'
/** A Motif file (ticket 1309, ADR 0106): an array of Motifs, no Project; older builds refuse the kind. */
const MOTIF_FILE_KIND = 'openbeads/motif'
/** Version 3 is the first gzipped one (ADR 0009); 4 (0066) Frame's beads, 5 (0525) Palette, 6 (0528) removed defaults, 7
 * (534) Bead's copy, 8 (0538) codes, 9 (0592) Custom frame, 10 (0638) Folded, 11 (0636) settings maps, 12 (0664) layers, 13
 * (0691) Drop id, 14 (0790) pictures, 15 (1185) Frame's place, 16 (1225) Palette sections, 17 (1220) the Last edited Frame, 18 (1237) Frame's centre and quarter turn on the Table, 19 (1292) one Row progress count, 20 (1340) the reference image's crop, 21 (1438) Row progress by Drop; older builds refuse. */
const FILE_VERSION = 21
/** The first version that holds reference images' pictures (ADR 0089). */
const PICTURED_VERSION = 14

interface ProjectFile {
  kind: typeof PROJECT_FILE_KIND | typeof LIBRARY_FILE_KIND | typeof MOTIF_FILE_KIND
  version: number
  projects: (EncodedProject | EncodedFlatProject)[]
  /** Each reference image's picture (ADR 0089), base64, by the id of the Project whose settings it goes with. */
  pictures?: Record<string, string>
  /** The Shelf's Motifs (spec 1284), in a library file alone; older builds ignore it. */
  shelf?: unknown
  /** The Activity log (ticket 1321, ADR 0107), in a library file alone; older builds ignore it. */
  activity?: unknown
  /** A Motif file's Motifs (ticket 1309). */
  motifs?: unknown
}

/** Reference image pictures by Project id, each its stored bytes in base64 (ADR 0089). */
export type FilePictures = Readonly<Record<string, string>>

/** Versions 5 to 10 differ only in fields normalizeProject reads when present; each stores a layer's Brick block flat. */
const FLAT_WEAVE_VERSIONS = [5, 6, 7, 8, 9, 10]

// Every readable file version: each takes the file's encoded Projects and returns Projects for normalizeProject. Versions
// 3 and 4, from before the Frame held its beads and the Project its Palette, are refused as unknown (ticket 0391).
const READERS: Record<number, (projects: unknown[]) => StoredProject[]> = {
  ...Object.fromEntries(FLAT_WEAVE_VERSIONS.map((version) => [version, (projects: unknown[]) => (projects as EncodedFlatProject[]).map(decodeFlatProject)])),
  11: (projects) => (projects as EncodedFlatProject[]).map(decodeVersionElevenProject),
  12: (projects) => (projects as EncodedProject[]).map(decodeVersionTwelveProject),
  13: (projects) => (projects as EncodedProject[]).map(decodeProject),
  14: (projects) => (projects as EncodedProject[]).map(decodeProject),
  15: (projects) => (projects as EncodedProject[]).map(decodeProject),
  16: (projects) => (projects as EncodedProject[]).map(decodeProject),
  17: (projects) => (projects as EncodedProject[]).map(decodeProject),
  18: (projects) => (projects as EncodedProject[]).map(decodeProject),
  19: (projects) => (projects as EncodedProject[]).map(decodeProject),
  20: (projects) => (projects as EncodedProject[]).map(decodeProject),
  [FILE_VERSION]: (projects) => (projects as EncodedProject[]).map(decodeProject),
}

/** What an exported file holds once read back. */
export interface ProjectFileContents {
  projects: Project[]
  /** The pictures of their reference images, by the ids the file gave them (none before version 14). */
  pictures: FilePictures
  /** The Motifs of a library file's Shelf; none for a file without one, as every single-Project file. */
  shelf: Motif[]
  /** The beads changed per day and Project a library file carries (ADR 0107); empty for a file without one. */
  activity: ActivityLog
  /** Whether the file is a Motif file (ticket 1309): its Motifs are for the Shelf or a Project, not a library's Shelf. */
  motifFile: boolean
}

/** A file's JSON from Projects and Projects already in their stored form (the library's version 9 encodes a Project as
 * file version 17 does, ticket 0716; one the library kept from version 6 to 8 reads as file version 13's, 15's or 16's, tickets
 * 1185, 1225, 1220), joined as strings so a sealed Project is never decoded. */
function serialize(kind: ProjectFile['kind'], projects: Project[], stored: readonly string[] = [], pictures: FilePictures = {}, shelf: Shelf = [], activity: ActivityLog = {}): string {
  const encoded = [...projects.map((project) => JSON.stringify(encodeProject(project))), ...stored]
  const pictured = Object.keys(pictures).length > 0 ? `,"pictures":${JSON.stringify(pictures)}` : ''
  const shelved = shelf.length > 0 ? `,"shelf":${JSON.stringify(shelf)}` : ''
  const logged = Object.keys(activity).length > 0 ? `,"activity":${JSON.stringify(activity)}` : ''
  return `{"kind":${JSON.stringify(kind)},"version":${FILE_VERSION},"projects":[${encoded.join(',')}]${pictured}${shelved}${logged}}`
}

/** The open Project on its own, for sharing or backing it up (ticket 12), as the JSON a file wraps, with its reference
 * image's picture. */
export function serializeProject(project: Project, pictures: FilePictures = {}): string {
  return serialize(PROJECT_FILE_KIND, [project], [], pictures)
}

/** Every saved Project in one file, for moving a whole library to another device (ticket 15), as the JSON a file
 * wraps, with every reference image's picture, the Shelf and the Activity log. */
export function serializeLibrary(projects: Project[], stored: readonly string[] = [], pictures: FilePictures = {}, shelf: Shelf = [], activity: ActivityLog = {}): string {
  return serialize(LIBRARY_FILE_KIND, projects, stored, pictures, shelf, activity)
}

/** A Project file made from a Project as the library stores it, without decoding it: the Export of a Project that
 * didn't open, or a sealed one (ticket 0716). */
export function serializeStoredProject(stored: string, pictures: FilePictures = {}): string {
  return serialize(PROJECT_FILE_KIND, [], [stored], pictures)
}

/** Motifs alone in a file (ticket 1309): a selected area, a Frame, a Shelf Motif or the whole Shelf. */
export function serializeMotifs(motifs: Shelf): string {
  return `{"kind":${JSON.stringify(MOTIF_FILE_KIND)},"version":${FILE_VERSION},"motifs":${JSON.stringify(motifs)}}`
}

/** The pictures a file holds that are strings, by Project id; anything else is dropped. */
function readPictures(stored: unknown): FilePictures {
  if (typeof stored !== 'object' || stored === null) return {}
  return Object.fromEntries(Object.entries(stored).filter((entry): entry is [string, string] => typeof entry[1] === 'string'))
}

/** Project names are free text (and may be Russian), so keep the letters that survive a filename and drop the rest. */
function fileNameSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
}

/** The names, each made filename-safe and joined by `-`; a name that leaves nothing to write is left out, and
 * `openbeads` stands in when none does (ticket 0720). */
function fileStem(names: (string | undefined)[]): string {
  return names.map((name) => fileNameSlug(name ?? '')).filter(Boolean).join('-') || 'openbeads'
}

/** The project file's name, e.g. `summer-ada.openbeads`: it holds the whole Project, so no Frame's name (tickets 392,
 * 0720). */
export function projectFileName(project: Project): string {
  return projectFileNameOf(projectNameOf(project), project.makerName)
}

/** The same from a Project's name and maker alone, for one that is not decoded (ticket 0716). */
export function projectFileNameOf(name: string, makerName?: string): string {
  return `${fileStem([name, makerName])}.openbeads`
}

/** The name a picture or document of the Frame is saved under (tickets 73, 74, 0720): its name, then the maker's, e.g.
 * `rose-ada.png`, never starting with the Project's name (an unnamed Frame falls back to it); a PDF's takes an
 * underscore and a word for each Technique or print switch (ticket 1096), e.g. `rose-ada_loom_large-beads.pdf`. */
export function projectExportFileName(project: Project, extension: 'png' | 'pdf', words: readonly string[] = [], frame: FrameRef): string {
  const frameName = frameById(project, frame)?.name
  const title = fileNameSlug(frameName ?? '') ? frameName : projectNameOf(project)
  const stem = fileStem([title, project.makerName])
  return `${[stem, ...words.map(fileNameSlug).filter(Boolean)].join('_')}.${extension}`
}

/** The signs a file name can't hold on some system, and control characters. */
const UNSAFE_FILE_SIGNS = /[\\/:*?"<>|\u0000-\u001f]+/g

/** The longest name the Export panel's pencil takes (ticket 1096): above the longest made name (three names of
 * `MAX_MAKER_NAME`, every switch's word), so a made name can always be edited. */
export const MAX_EXPORT_FILE_NAME = 200

/** A name typed in the Export panel (ticket 1096), kept as typed but for the signs a file can't hold and any extension
 * it was typed with: it is the stem the PDF, the PNG and the Project file are all saved under, each adding its own
 * extension. Nothing when it leaves nothing to write, so the made name stands. */
export function typedFileStem(raw: string): string | undefined {
  const stem = raw
    .trim()
    .replace(/(\.(pdf|png|openbeads))+$/i, '')
    .replace(UNSAFE_FILE_SIGNS, '-')
    .replace(/^[-.\s]+|[-.\s]+$/g, '')
  return stem || undefined
}

export function libraryFileName(): string {
  return 'openbeads_lib.openbeads'
}

/** A Motif file's name, e.g. `daisy.openbeads` (ticket 1309). */
export function motifFileName(name: string): string {
  return `${fileStem([name])}.openbeads`
}

/** The whole Shelf's file name (ticket 1309). */
export function shelfFileName(): string {
  return 'openbeads_shelf.openbeads'
}

/** What a picked file that didn't open as a Project file turned out to be (ticket 0859). */
export type UnopenedFile = 'picture' | 'damaged' | 'not-project'

/** Why a picked file didn't open (ticket 0859): a picture belongs in Convert image, a file named as a Project file is
 * damaged, and anything else isn't one. */
export function whyNotOpened(file: { name: string; type: string }): UnopenedFile {
  if (looksLikePicture(file)) return 'picture'
  return /\.openbeads$/i.test(file.name) ? 'damaged' : 'not-project'
}

/** Whether a parsed value has the fields of a Project saved before its layers (file versions 5 to 11). */
function looksLikeProject(value: unknown): value is StoredProject {
  const project = value as Partial<FlatProject> | null
  return (
    typeof project === 'object' &&
    project !== null &&
    typeof project.id === 'string' &&
    isTechnique(project.technique) &&
    typeof project.beadId === 'string' &&
    typeof project.beads === 'object' &&
    project.beads !== null
  )
}

/** Whether a stored layer has what every layer needs (ticket 0664): a Bead id and its encoded beads. Its Technique is
 * the Canvas's to have (`inKnownTechniques`); a Frame woven in one this build does not know takes the Canvas's. */
function looksLikeEncodedLayer(value: unknown): boolean {
  const layer = value as Partial<EncodedLayer> | null
  return typeof layer === 'object' && layer !== null && typeof layer.beadId === 'string' && typeof layer.encodedBeads === 'object' && layer.encodedBeads !== null
}

function looksLikeEncodedProject(value: unknown): boolean {
  const project = value as Partial<EncodedProject & EncodedFlatProject> | null
  if (typeof project !== 'object' || project === null) return false
  if (Array.isArray(project.layers)) {
    return typeof project.id === 'string' && project.layers.length > 0 && project.layers.every(looksLikeEncodedLayer)
  }
  // The rest of the shape is a Project's; its beads are the encoded ones, so stand a placeholder in for them.
  return typeof project.encodedBeads === 'object' && project.encodedBeads !== null && looksLikeProject({ ...project, beads: {} })
}

/** Reads the Projects out of a file's JSON (one Project or a library) of a version this build knows; throws on foreign
 * JSON, an unknown version, or Projects of more beads together than `cap`: the file cap unless a test needs fewer. */
export function parseProjectsFile(text: string, cap = FILE_BEAD_CAP): ProjectFileContents {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('Not an openbeads file: it is not valid JSON')
  }

  const file = parsed as Partial<ProjectFile> | null
  if (
    typeof file !== 'object' ||
    file === null ||
    (file.kind !== PROJECT_FILE_KIND && file.kind !== LIBRARY_FILE_KIND && file.kind !== MOTIF_FILE_KIND)
  ) {
    throw new Error('Not an openbeads file')
  }

  const read = typeof file.version === 'number' ? READERS[file.version] : undefined
  if (!read) {
    throw new Error(`Unsupported openbeads file version: ${String(file.version)}`)
  }

  if (file.kind === MOTIF_FILE_KIND) {
    const motifs = readShelf(file.motifs, true)
    if (motifs.length === 0) throw new Error('This openbeads file does not contain readable Motifs')
    return { projects: [], pictures: {}, shelf: motifs, activity: {}, motifFile: true }
  }

  // A Project in a Technique this build doesn't know is skipped; a file of nothing else is one it can't read (ticket 0644).
  const known = Array.isArray(file.projects) ? inKnownTechniques(file.projects) : []
  if (!Array.isArray(file.projects) || (file.projects.length > 0 && known.length === 0) || !known.every(looksLikeEncodedProject)) {
    throw new Error('This openbeads file does not contain readable Projects')
  }
  // Before any bead is decoded (ticket 1429).
  if (known.reduce((sum: number, project) => sum + storedBeadTotal(project), 0) > cap) {
    throw new Error('This openbeads file stands for too many beads')
  }

  return {
    projects: read(known).map(normalizeProject),
    pictures: typeof file.version === 'number' && file.version >= PICTURED_VERSION ? readPictures(file.pictures) : {},
    shelf: file.kind === LIBRARY_FILE_KIND ? readShelf(file.shelf) : [],
    activity: file.kind === LIBRARY_FILE_KIND ? readActivity(file.activity) : {},
    motifFile: false,
  }
}

/** Gives each imported Project a name to show: a name of only spaces leaves nothing, so that Project comes in under
 * `unnamed`, the name a Project left unnamed takes (ticket 0988); the library then gives it its free number. Ids stay
 * as the file has them: a taken one is an Import clash the person answers (ticket 1308, ADR 0105). */
export function importProjects(incoming: Project[], unnamed: string): Project[] {
  return incoming.map((project) => (normalizeProjectName(projectNameOf(project)) ? project : withProjectName(project, unnamed)))
}
