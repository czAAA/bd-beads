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

// Everything reaching outside the page's memory, as one bundle (ADR 0020).
export interface Services {
  libraryStore: LibraryStore
  downloadFile: DownloadFile
  decodeImage: DecodeImage
  readClipboardImage: () => Promise<File | undefined>
  devicePreferences: DevicePreferences
  appUpdates: AppUpdates
  /** The host's sign-in (Cloudflare Access), not the openbeads account. */
  appSignIn: AppSignIn
  persistentStorage: PersistentStorage
  feedback: FeedbackService
  openingNote: OpeningNoteStore
  /** Read once. */
  openingAddress: () => OpeningAddress
  keptView: KeptViewStore
  pictureStore: PictureStore
  preparePicture: (file: File) => Promise<PreparedPicture>
  drawablePicture: (blob: Blob) => Promise<DrawablePicture>
  fileWriter: FileWriter
  linkedFiles: LinkedFileStore
  sinceFiles: SinceFileStore
  activityLog: ActivityLogStore
  projectLocks: ProjectLocks
  account: AccountService
  shelfStore: ShelfStore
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
