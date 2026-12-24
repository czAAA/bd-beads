import { readProjectsFile, type ReadProjectFile } from '../../services/projectFileCodec'

export type { ReadProjectFile }

/** Here so the import control, which may not reach services, can read files. */
export function readImportedFile(file: Blob, beadCap: number): Promise<ReadProjectFile> {
  return readProjectsFile(file, beadCap)
}

const PROJECT_FILE_TYPES = '.openbeads'

/** With no touch, a desktop's dialog filters by ending. iPadOS and phones grey out an ending they know no type for,
 * so there the picker offers every file (ADR 0048). */
export function projectFileAccept(device: { maxTouchPoints?: number } | undefined = globalThis.navigator): string | undefined {
  return device?.maxTouchPoints === 0 ? PROJECT_FILE_TYPES : undefined
}
