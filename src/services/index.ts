import type { DecodeImage } from '../domain/imageConversion'
import { downloadFile, type DownloadFile } from './fileDownload'
import { decodeImageFile } from './imageDecode'
import { readClipboardImage } from './clipboardImage'
import { browserLibraryStore, type LibraryStore } from './libraryStore'
import { browserDevicePreferences, type DevicePreferences } from './devicePreferences'
import { browserAppSignIn, browserAppUpdates, type AppSignIn, type AppUpdates } from './offlineShell'
import { browserPersistentStorage, type PersistentStorage } from './persistentStorage'
import { browserFeedback, type FeedbackService } from './feedback'
import { browserOpeningNote, type OpeningNoteStore } from './openingNote'
import { takeOpeningAddress } from './openingAddress'
import { browserKeptView, type KeptViewStore } from './keptView'
import { browserPictureStore, type PictureStore } from './pictureStore'
import { browserFileWriter, type FileWriter } from './fileWriter'
import { browserLinkedFileStore, type LinkedFileStore } from './linkedFileStore'
import { browserSinceFileStore, type SinceFileStore } from './sinceFileStore'
import { browserActivityLogStore, type ActivityLogStore } from './activityLogStore'
import { drawablePicture, preparePicture, type DrawablePicture, type PreparedPicture } from './referencePicture'
import type { OpeningAddress } from '../domain/openingAddress'
import { browserProjectLocks, type ProjectLocks } from './projectLocks'
import { browserAccount, type AccountService } from './account'
import { browserShelfStore, type ShelfStore } from './shelfStore'
import { browserDeletedStore, type DeletedStore } from './deletedStore'

// Everything reaching outside the page's memory (ADR 0020), as one bundle for the app shell; a test fakes the fields it
// cares about.
export interface Services {
  libraryStore: LibraryStore
  downloadFile: DownloadFile
  decodeImage: DecodeImage
  /** The picture on the clipboard, for Convert image's Paste (spec 0645). */
  readClipboardImage: () => Promise<File | undefined>
  devicePreferences: DevicePreferences
  appUpdates: AppUpdates
  /** The host's sign-in, which a page opened from the device never meets (ticket 1041). */
  appSignIn: AppSignIn
  persistentStorage: PersistentStorage
  /** Sending a Report from the Feedback sheet, and Copy report (ADR 0081). */
  feedback: FeedbackService
  /** The safe start's "opening Project X" note (ticket 0716). */
  openingNote: OpeningNoteStore
  /** What the address the editor opened at asks for, read once (ticket 0716). */
  openingAddress: () => OpeningAddress
  /** The view the open Project was left at, for a reload in the same tab (ticket 1108). */
  keptView: KeptViewStore
  /** Where reference images' pictures are kept, and how a picked one is made ready and a kept one read (ADR 0089). */
  pictureStore: PictureStore
  preparePicture: (file: File) => Promise<PreparedPicture>
  drawablePicture: (blob: Blob) => Promise<DrawablePicture>
  /** Writing a Project file into a picked file, and each Project's Linked file (ADR 0090). */
  fileWriter: FileWriter
  linkedFiles: LinkedFileStore
  /** Each Project's Beads since last file and last-file time (ticket 0796). */
  sinceFiles: SinceFileStore
  /** The Activity log: beads changed per day and Project (ticket 1321). */
  activityLog: ActivityLogStore
  /** Which tab has a Project open first, so the same Project in a second tab keeps the first one's beads (ticket 0834). */
  projectLocks: ProjectLocks
  /** The openbeads account: who is signed in, Sign in with Google and Sign out (ticket 0078). Not `appSignIn`. */
  account: AccountService
  /** The Shelf of Motifs kept on this device (spec 1284). */
  shelfStore: ShelfStore
  /** Recently deleted (ticket 1318). */
  deletedStore: DeletedStore
}

export const browserServices: Services = {
  libraryStore: browserLibraryStore,
  downloadFile,
  decodeImage: decodeImageFile,
  readClipboardImage,
  devicePreferences: browserDevicePreferences,
  appUpdates: browserAppUpdates,
  appSignIn: browserAppSignIn,
  persistentStorage: browserPersistentStorage,
  feedback: browserFeedback,
  openingNote: browserOpeningNote,
  openingAddress: takeOpeningAddress,
  keptView: browserKeptView,
  pictureStore: browserPictureStore,
  preparePicture,
  drawablePicture,
  fileWriter: browserFileWriter,
  linkedFiles: browserLinkedFileStore,
  sinceFiles: browserSinceFileStore,
  activityLog: browserActivityLogStore,
  projectLocks: browserProjectLocks,
  account: browserAccount,
  shelfStore: browserShelfStore,
  deletedStore: browserDeletedStore,
}
