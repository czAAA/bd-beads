// The File System Access API: Chromium on desktop only. Elsewhere `available` is false and every save hands the file
// over (fileDownload.ts). Never throws.

export type PickedFile = FileSystemFileHandle

/** `failed`: the browser refused to open the dialog. */
type PickOutcome = { kind: 'picked'; file: PickedFile } | { kind: 'cancelled' } | { kind: 'failed' }

export interface FileWriter {
  available: boolean
  pick(suggestedName: string): Promise<PickOutcome>
  /** Asks the browser's permission if needed, so call it in the press. */
  ready(file: PickedFile): Promise<boolean>
  /** On false the last good file is left in place. */
  write(file: PickedFile, contents: BlobPart): Promise<boolean>
}

/** The parts of the File System Access API the DOM types don't carry yet. */
interface PermissionedHandle {
  queryPermission?: (descriptor: { mode: 'readwrite' }) => Promise<PermissionState>
  requestPermission?: (descriptor: { mode: 'readwrite' }) => Promise<PermissionState>
}
type SavePicker = (options: { suggestedName: string; types: { description: string; accept: Record<string, string[]> }[] }) => Promise<FileSystemFileHandle>

const savePicker = (): SavePicker | undefined => (typeof window === 'undefined' ? undefined : (window as unknown as { showSaveFilePicker?: SavePicker }).showSaveFilePicker)

export const browserFileWriter: FileWriter = {
  available: typeof savePicker() === 'function',
  async pick(suggestedName) {
    try {
      const file = await savePicker()!({ suggestedName, types: [{ description: 'openbeads', accept: { 'application/json': ['.openbeads'] } }] })
      return { kind: 'picked', file }
    } catch (error) {
      return error instanceof DOMException && error.name === 'AbortError' ? { kind: 'cancelled' } : { kind: 'failed' }
    }
  },
  async ready(file) {
    try {
      const handle = file as FileSystemFileHandle & PermissionedHandle
      const asked = { mode: 'readwrite' } as const
      if ((await handle.queryPermission?.(asked)) !== 'granted' && (await handle.requestPermission?.(asked)) !== 'granted') return false
      // A file moved or deleted since it was linked throws NotFoundError here.
      await file.getFile()
      return true
    } catch {
      return false
    }
  },
  async write(file, contents) {
    try {
      const writable = await file.createWritable()
      await writable.write(new Blob([contents]))
      await writable.close()
      return true
    } catch {
      return false
    }
  },
}
