import { projectKeyedStore, type ProjectKeyedStore } from './deviceDatabase'
import type { PickedFile } from './fileWriter'

// Never in the library, the Project file or Undo (ADR 0090).

export type LinkedFileStore = ProjectKeyedStore<PickedFile>

const isHandle = (value: unknown): value is PickedFile => typeof FileSystemFileHandle !== 'undefined' && value instanceof FileSystemFileHandle

export const browserLinkedFileStore: LinkedFileStore = projectKeyedStore('linked-files', isHandle)
